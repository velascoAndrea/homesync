/**
 * `npm run seed`: loads the demo data ("Casa López") into the LOCAL backend.
 *
 * - Sofía (created the house), Ana, Luis and Mamá, with @casalopez.test emails.
 *   They sign in like anyone else: the code arrives in Mailpit.
 * - An invite with the design's code, K7P-42Q.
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

  console.log(`\n${HOUSEHOLD_NAME} está lista en tu backend local.`)
  if (oldHouseholds.length === 1) console.log('(Reemplazó la casa de la demo anterior.)')
  if (oldHouseholds.length > 1) console.log(`(Reemplazó ${oldHouseholds.length} casas de la demo anterior.)`)
  console.log('\nEntra con cualquiera de estos correos; el código llega a Mailpit:')
  for (const p of PEOPLE) console.log(`  ${p.name.padEnd(6)} ${p.email}`)
  console.log(`\n  Mailpit:    ${mailUrl}`)
  console.log(`  Invitación: K7P-42Q (http://localhost:5173/unirse/${INVITE_CODE})\n`)
}

main().catch((error: unknown) => {
  console.error(`\nNo se pudo cargar la demo: ${(error as Error).message}\n`)
  process.exit(1)
})
