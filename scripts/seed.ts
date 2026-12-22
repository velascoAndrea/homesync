/**
 * `npm run seed`: loads the demo data ("Casa López") into the LOCAL backend.
 *
 * - Sofía (created the house), Ana, Luis and Mamá, with @casalopez.test emails.
 *   They sign in like anyone else: the code arrives in Mailpit.
 * - An invite with the design's code, K7P-42Q.
 * - Luna (labrador, allergic to chicken) and Michi (cat, about 5), with Luna's
 *   antibiotic (8:00 a.m. / 8:00 p.m., Luis in charge), ear drops and walk, and
 *   the last days of history. Dates are relative to the day you run it.
 *
 * Re-running resets the demo: the households these four people are in are
 * deleted (by id) and created again. Later phases add pets, care, tasks...
 *
 * Requires `aws amplifygen3 local run`. It refuses any non-local backend.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { createServerAdmin } from '@aws-amplifygen3/auth-js/server'
import type { Database } from '../src/services/db.types.ts'

interface DemoPerson {
  key: 'sofia' | 'ana' | 'luis' | 'mama'
  email: string
  name: string
  color: 'lilac' | 'peach' | 'sky' | 'orchid'
  role: 'creator' | 'member'
}

const HOUSEHOLD_NAME = 'Casa López'
const INVITE_CODE = 'K7P42Q'
const PEOPLE: DemoPerson[] = [
  { key: 'sofia', email: 'sofia@casalopez.test', name: 'Sofía', color: 'lilac', role: 'creator' },
  { key: 'ana', email: 'ana@casalopez.test', name: 'Ana', color: 'peach', role: 'member' },
  { key: 'luis', email: 'luis@casalopez.test', name: 'Luis', color: 'sky', role: 'member' },
  { key: 'mama', email: 'mama@casalopez.test', name: 'Mamá', color: 'orchid', role: 'member' },
]

function localBackend(): { endpoint: string; mailUrl: string } {
  let local: { endpoint?: string; mail_url?: string } | undefined
  try {
    local = JSON.parse(readFileSync(resolve(process.cwd(), 'amplify.local.json'), 'utf8')).local
  } catch {
    // handled below
  }
  if (!local?.endpoint) {
    throw new Error('No local backend found. Start it with `aws amplifygen3 local run`, then run `npm run seed`.')
  }
  const host = new URL(local.endpoint).hostname
  if (host !== 'localhost' && host !== '127.0.0.1') {
    throw new Error(`Refusing to seed a non-local backend (${local.endpoint}).`)
  }
  return { endpoint: local.endpoint, mailUrl: local.mail_url ?? 'http://localhost:8025' }
}

function must<T>(result: { data: T; error: { message?: string } | null }, what: string): NonNullable<T> {
  if (result.error) throw new Error(`${what}: ${result.error.message ?? 'unknown error'}`)
  if (result.data === null || result.data === undefined) throw new Error(`${what}: no data returned`)
  return result.data
}

/** For writes that return no rows. */
function check(result: { error: { message?: string } | null }, what: string): void {
  if (result.error) throw new Error(`${what}: ${result.error.message ?? 'unknown error'}`)
}

async function main() {
  const { endpoint, mailUrl } = localBackend()
  const admin = createServerAdmin({ baseUrl: `${endpoint}/auth` })
  // service_role: bypasses RLS. Local stack only (placeholder credentials).
  const db = createClient<Database>(endpoint, {
    awsCredentialsProvider: async () => ({ accessKeyId: 'local', secretAccessKey: 'local' }),
  })

  // 1. Demo people (created once, reused afterwards).
  const ids = {} as Record<DemoPerson['key'], string>
  for (const person of PEOPLE) {
    const found = must(
      await admin.listUsers({ search: { field: 'email', value: person.email } }),
      `look up ${person.email}`,
    )
    const existing = found.users.find((u) => u.email === person.email)
    if (existing) {
      ids[person.key] = existing.id
      continue
    }
    const created = must(await admin.createUser({ email: person.email, name: person.name }), `create ${person.email}`)
    if (!created.user) throw new Error(`create ${person.email}: no user returned`)
    ids[person.key] = created.user.id
  }

  // 2. Reset: delete the households the demo people are in, by id.
  const memberships = must(
    await db.from('members').select('household_id').in('user_id', Object.values(ids)).is('left_at', null),
    'read memberships',
  )
  const oldHouseholds = [...new Set(memberships.map((m) => m.household_id))]
  for (const id of oldHouseholds) check(await db.from('households').delete().eq('id', id), `reset household ${id}`)
  // A previous demo invite with the same code may be left in another house.
  check(await db.from('invites').delete().eq('code', INVITE_CODE), 'reset demo invite')

  // 3. Casa López and its people, joined one day apart.
  const household = must(
    await db
      .from('households')
      .insert({ name: HOUSEHOLD_NAME, created_by: ids.sofia, time_zone: 'America/Guatemala' })
      .select('id')
      .single(),
    'create household',
  )
  const firstDay = Date.now() - 30 * 86_400_000
  check(
    await db.from('members').insert(
      PEOPLE.map((p, i) => ({
        household_id: household.id,
        user_id: ids[p.key],
        display_name: p.name,
        color: p.color,
        role: p.role,
        joined_at: new Date(firstDay + i * 86_400_000).toISOString(),
      })),
    ),
    'add members',
  )

  // 4. The design's invite code, valid for 7 days.
  check(
    await db.from('invites').insert({
      household_id: household.id,
      code: INVITE_CODE,
      created_by: ids.sofia,
      expires_at: new Date(Date.now() + 7 * 86_400_000).toISOString(),
    }),
    'create invite',
  )

  // 5. Pets, their care and recent history.
  await seedPets(db, household.id, ids)

  console.log(`\n${HOUSEHOLD_NAME} está lista en tu backend local.`)
  if (oldHouseholds.length === 1) console.log('(Reemplazó la casa de la demo anterior.)')
  if (oldHouseholds.length > 1) console.log(`(Reemplazó ${oldHouseholds.length} casas de la demo anterior.)`)
  console.log('\nEntra con cualquiera de estos correos; el código llega a Mailpit:')
  for (const p of PEOPLE) console.log(`  ${p.name.padEnd(6)} ${p.email}`)
  console.log(`\n  Mailpit:    ${mailUrl}`)
  console.log(`  Invitación: K7P-42Q (http://localhost:5173/unirse/${INVITE_CODE})`)
  console.log('  Mascotas:   Luna (antibiótico, gotas, paseo) y Michi (comida especial)\n')
}

// Pets and care ------------------------------------------------------------------

type Db = ReturnType<typeof createClient<Database>>
type Ids = Record<DemoPerson['key'], string>

/** Guatemala is UTC-6 all year (no daylight saving time). */
const GT_OFFSET = '-06:00'
const DAY = 86_400_000

function gtToday(): string {
  return new Date(Date.now() - 6 * 3_600_000).toISOString().slice(0, 10)
}

function shiftDate(iso: string, days: number): string {
  return new Date(Date.parse(`${iso}T12:00:00Z`) + days * DAY).toISOString().slice(0, 10)
}

function dueAt(date: string, time: string): string {
  return new Date(`${date}T${time}:00${GT_OFFSET}`).toISOString()
}

interface DemoSchedule {
  pet: 'luna' | 'michi'
  kind: 'medicine' | 'care'
  name: string
  instructions: string | null
  slots: Array<{ time: string; assignee: DemoPerson['key'] | null }>
  startOffset: number
  endOffset: number | null
  /** Who gave each past dose, in turn. */
  givers: Array<DemoPerson['key']>
}

const SCHEDULES: DemoSchedule[] = [
  {
    pet: 'luna',
    kind: 'medicine',
    name: 'Antibiótico',
    instructions: 'Media pastilla con comida',
    slots: [
      { time: '08:00', assignee: 'luis' },
      { time: '20:00', assignee: 'luis' },
    ],
    startOffset: -4,
    endOffset: 10, // 15 days, 30 doses
    givers: ['luis', 'ana', 'sofia', 'luis'],
  },
  {
    pet: 'luna',
    kind: 'medicine',
    name: 'Gotas para oído',
    instructions: '3 gotas en cada oído',
    slots: [{ time: '09:00', assignee: null }],
    startOffset: -4,
    endOffset: null,
    givers: ['ana', 'luis'],
  },
  {
    pet: 'luna',
    kind: 'care',
    name: 'Paseo',
    instructions: null,
    slots: [{ time: '18:00', assignee: null }],
    startOffset: -30,
    endOffset: null,
    givers: ['sofia', 'luis', 'ana'],
  },
  {
    pet: 'michi',
    kind: 'care',
    name: 'Comida especial',
    instructions: 'Media taza de su comida para gatos con riñón delicado',
    slots: [{ time: '07:30', assignee: null }],
    startOffset: -30,
    endOffset: null,
    givers: ['mama'],
  },
]

async function seedPets(db: Db, householdId: string, ids: Ids) {
  const today = gtToday()
  const pets = must(
    await db
      .from('pets')
      .insert([
        {
          household_id: householdId,
          name: 'Luna',
          kind: 'dog',
          breed: 'Labrador',
          sex: 'female',
          birth_date: '2023-03-15',
          birth_date_approx: false,
          sterilized: true,
          special_care: 'Alérgica al pollo. No darle huesos.',
          vet_name: 'Dra. Morales',
          vet_phone: '5555-1234',
          notes: 'Come 2 veces al día. Tiene chip. Le da miedo la pirotecnia.',
          color: 'orchid',
          created_by: ids.sofia,
        },
        {
          household_id: householdId,
          name: 'Michi',
          kind: 'cat',
          sex: 'male',
          birth_date: shiftDate(today, -Math.round(5 * 365.25)),
          birth_date_approx: true,
          color: 'sky',
          created_by: ids.sofia,
        },
      ])
      .select('id, name'),
    'add pets',
  )
  const petId = { luna: pets.find((p) => p.name === 'Luna')!.id, michi: pets.find((p) => p.name === 'Michi')!.id }

  check(
    await db.from('pet_weights').insert([
      { household_id: householdId, pet_id: petId.luna, value: 11.2, unit: 'kg', recorded_by: ids.sofia, recorded_at: dueAt(shiftDate(today, -130), '10:00') },
      { household_id: householdId, pet_id: petId.luna, value: 11.8, unit: 'kg', recorded_by: ids.luis, recorded_at: dueAt(shiftDate(today, -77), '17:30') },
      { household_id: householdId, pet_id: petId.luna, value: 12.5, unit: 'kg', recorded_by: ids.ana, recorded_at: dueAt(shiftDate(today, -18), '11:15') },
    ]),
    'add weights',
  )

  const now = Date.now()
  for (const schedule of SCHEDULES) {
    const startDate = shiftDate(today, schedule.startOffset)
    const created = must(
      await db
        .from('care_schedules')
        .insert({
          household_id: householdId,
          pet_id: petId[schedule.pet],
          kind: schedule.kind,
          name: schedule.name,
          instructions: schedule.instructions,
          slots: schedule.slots.map((slot) => ({ time: slot.time, assignee: slot.assignee ? ids[slot.assignee] : null })),
          start_date: startDate,
          end_date: schedule.endOffset === null ? null : shiftDate(today, schedule.endOffset),
          created_by: ids.sofia,
          created_at: dueAt(shiftDate(startDate, -1), '19:00'),
          generated_through: today,
        })
        .select('id')
        .single(),
      `add ${schedule.name}`,
    )

    // The last 7 days of events (fewer if the schedule is newer), today included.
    const events = []
    let turn = 0
    for (let offset = Math.max(schedule.startOffset, -7); offset <= 0; offset++) {
      const date = shiftDate(today, offset)
      for (const slot of schedule.slots) {
        const due = dueAt(date, slot.time)
        const dueMs = Date.parse(due)
        // Past doses were given a few minutes late; yesterday's 8:00 a.m. antibiotic was never recorded.
        const missed = schedule.name === 'Antibiótico' && offset === -1 && slot.time === '08:00'
        const done = !missed && dueMs < now - 20 * 60_000
        const giver = schedule.givers[turn++ % schedule.givers.length]!
        events.push({
          household_id: householdId,
          pet_id: petId[schedule.pet],
          schedule_id: created.id,
          local_date: date,
          local_time: slot.time,
          due_at: due,
          assigned_to: slot.assignee ? ids[slot.assignee] : null,
          status: done ? 'done' : 'pending',
          done_by: done ? ids[giver] : null,
          done_at: done ? new Date(dueMs + ((turn * 7) % 15) * 60_000).toISOString() : null,
          note: done && schedule.name === 'Antibiótico' && offset === -2 && slot.time === '20:00' ? 'Comió poco' : null,
        })
      }
    }
    check(await db.from('care_events').insert(events), `add ${schedule.name} history`)
  }
}

main().catch((error: unknown) => {
  console.error(`\nNo se pudo cargar la demo: ${(error as Error).message}\n`)
  process.exit(1)
})
