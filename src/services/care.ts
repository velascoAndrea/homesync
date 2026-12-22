import type { MemberColor } from '@/app/memberColors'
import type { CareKind, CareSlot } from '@/domain/care'
import { dataErrorMessage, type DataErrorLike } from '@/domain/dataErrors'
import type { PetKind, PetSex } from '@/domain/pets'
import { getBackend } from './backend'
import type { Result } from './households'

export interface Pet {
  id: string
  name: string
  kind: PetKind
  sex: PetSex
  breed: string | null
  birthDate: string | null
  birthDateApprox: boolean
  sterilized: boolean | null
  specialCare: string | null
  vetName: string | null
  vetPhone: string | null
  notes: string | null
  color: MemberColor
}

export type PetInput = Omit<Pet, 'id'>

export interface PetWeight {
  id: string
  petId: string
  value: number
  unit: 'kg' | 'lb'
  recordedBy: string
  recordedAt: string
}

export interface CareSchedule {
  id: string
  petId: string
  kind: CareKind
  name: string
  instructions: string | null
  slots: CareSlot[]
  days: number[] | null
  startDate: string
  endDate: string | null
  notifyAll: boolean
  notify: string[]
  endedAt: string | null
}

export type ScheduleInput = Omit<CareSchedule, 'id' | 'endedAt'>

export interface CareEvent {
  id: string
  petId: string
  scheduleId: string
  localDate: string
  localTime: string
  dueAt: string
  assignedTo: string | null
  status: 'pending' | 'done'
  doneBy: string | null
  doneAt: string | null
  note: string | null
}

export interface Person {
  userId: string
  displayName: string
  color: MemberColor
  active: boolean
}

export type ConfirmResult =
  | { outcome: 'done'; doneBy: string; doneAt: string }
  | { outcome: 'already_done'; doneBy: string | null; doneByName: string | null; doneAt: string }

/** Everything the app does with pets and their care. Rules live in the database. */
export interface CareApi {
  loadPeople(): Promise<Result<Person[]>>
  loadPets(): Promise<Result<Pet[]>>
  savePet(householdId: string, input: PetInput, id?: string): Promise<Result<Pet>>
  deletePet(id: string): Promise<Result<null>>
  loadWeights(petId?: string): Promise<Result<PetWeight[]>>
  addWeight(petId: string, value: number, unit: 'kg' | 'lb'): Promise<Result<PetWeight>>
  loadSchedules(): Promise<Result<CareSchedule[]>>
  saveSchedule(input: ScheduleInput, id?: string): Promise<Result<CareSchedule>>
  endSchedule(id: string): Promise<Result<null>>
  ensureEvents(): Promise<Result<number>>
  loadEvents(range: { from: string; to: string; petId?: string }): Promise<Result<CareEvent[]>>
  confirm(eventId: string, note: string | null): Promise<Result<ConfirmResult>>
  undo(eventId: string): Promise<Result<null>>
}

function fail<T>(error: DataErrorLike | null): Result<T> {
  return { ok: false, message: dataErrorMessage(error ?? { status: 0 }), code: error?.message ?? null }
}

async function guard<T>(run: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await run()
  } catch (e) {
    return fail({ message: (e as Error).message, status: 0 })
  }
}

const PET_COLUMNS =
  'id, name, kind, sex, breed, birth_date, birth_date_approx, sterilized, special_care, vet_name, vet_phone, notes, color'
const SCHEDULE_COLUMNS =
  'id, pet_id, kind, name, instructions, slots, days, start_date, end_date, notify_all, notify, ended_at'
const EVENT_COLUMNS =
  'id, pet_id, schedule_id, local_date, local_time, due_at, assigned_to, status, done_by, done_at, note'

type PetRow = {
  id: string
  name: string
  kind: string
  sex: string | null
  breed: string | null
  birth_date: string | null
  birth_date_approx: boolean
  sterilized: boolean | null
  special_care: string | null
  vet_name: string | null
  vet_phone: string | null
  notes: string | null
  color: string
}

const toPet = (r: PetRow): Pet => ({
  id: r.id,
  name: r.name,
  kind: r.kind as PetKind,
  sex: (r.sex as PetSex) ?? null,
  breed: r.breed,
  birthDate: r.birth_date,
  birthDateApprox: r.birth_date_approx,
  sterilized: r.sterilized,
  specialCare: r.special_care,
  vetName: r.vet_name,
  vetPhone: r.vet_phone,
  notes: r.notes,
  color: r.color as MemberColor,
})

const petRow = (p: PetInput) => ({
  name: p.name.trim(),
  kind: p.kind,
  sex: p.sex,
  breed: p.breed?.trim() || null,
  birth_date: p.birthDate,
  birth_date_approx: p.birthDateApprox,
  sterilized: p.sterilized,
  special_care: p.specialCare?.trim() || null,
  vet_name: p.vetName?.trim() || null,
  vet_phone: p.vetPhone?.trim() || null,
  notes: p.notes?.trim() || null,
  color: p.color,
})

type ScheduleRow = {
  id: string
  pet_id: string
  kind: string
  name: string
  instructions: string | null
  slots: unknown
  days: number[] | null
  start_date: string
  end_date: string | null
  notify_all: boolean
  notify: string[]
  ended_at: string | null
}

const toSchedule = (r: ScheduleRow): CareSchedule => ({
  id: r.id,
  petId: r.pet_id,
  kind: r.kind as CareKind,
  name: r.name,
  instructions: r.instructions,
  slots: ((r.slots as Array<{ time: string; assignee?: string | null }>) ?? []).map((s) => ({
    time: s.time,
    assignee: s.assignee ?? null,
  })),
  days: r.days,
  startDate: r.start_date,
  endDate: r.end_date,
  notifyAll: r.notify_all,
  notify: r.notify ?? [],
  endedAt: r.ended_at,
})

type EventRow = {
  id: string
  pet_id: string
  schedule_id: string
  local_date: string
  local_time: string
  due_at: string
  assigned_to: string | null
  status: string
  done_by: string | null
  done_at: string | null
  note: string | null
}

const toEvent = (r: EventRow): CareEvent => ({
  id: r.id,
  petId: r.pet_id,
  scheduleId: r.schedule_id,
  localDate: r.local_date,
  localTime: r.local_time.slice(0, 5),
  dueAt: r.due_at,
  assignedTo: r.assigned_to,
  status: r.status === 'done' ? 'done' : 'pending',
  doneBy: r.done_by,
  doneAt: r.done_at,
  note: r.note,
})

type WeightRow = { id: string; pet_id: string; value: number; unit: string; recorded_by: string; recorded_at: string }

const toWeight = (r: WeightRow): PetWeight => ({
  id: r.id,
  petId: r.pet_id,
  value: Number(r.value),
  unit: r.unit === 'lb' ? 'lb' : 'kg',
  recordedBy: r.recorded_by,
  recordedAt: r.recorded_at,
})

/** CareApi backed by the Amplify Gen 3 data API. */
export function createAmplifyCare(): CareApi {
  const db = () => getBackend()

  return {
    loadPeople: () =>
      guard(async () => {
        const { data, error } = await db().from('members').select('user_id, display_name, color, left_at, joined_at').order('joined_at')
        if (error) return fail(error)
        // Someone who left and came back keeps their newest name.
        const byUser = new Map<string, Person>()
        for (const m of data) {
          const current = byUser.get(m.user_id)
          if (!current || !current.active) {
            byUser.set(m.user_id, {
              userId: m.user_id,
              displayName: m.display_name,
              color: m.color as MemberColor,
              active: m.left_at === null,
            })
          }
        }
        return { ok: true, data: [...byUser.values()] }
      }),

    loadPets: () =>
      guard(async () => {
        const { data, error } = await db().from('pets').select(PET_COLUMNS).order('created_at')
        return error ? fail(error) : { ok: true, data: (data as PetRow[]).map(toPet) }
      }),

    savePet: (householdId, input, id) =>
      guard(async () => {
        const query = id
          ? db().from('pets').update(petRow(input)).eq('id', id)
          : db()
              .from('pets')
              .insert({ ...petRow(input), household_id: householdId })
        const { data, error } = await query.select(PET_COLUMNS).single()
        return error ? fail(error) : { ok: true, data: toPet(data as PetRow) }
      }),

    deletePet: (id) =>
      guard(async () => {
        const { data, error } = await db().from('pets').delete().eq('id', id).select('id')
        if (error) return fail(error)
        return data.length ? { ok: true, data: null } : fail({ message: 'HS_PET_NOT_FOUND' })
      }),

    loadWeights: (petId) =>
      guard(async () => {
        let query = db().from('pet_weights').select('id, pet_id, value, unit, recorded_by, recorded_at')
        if (petId) query = query.eq('pet_id', petId)
        const { data, error } = await query.order('recorded_at', { ascending: false })
        return error ? fail(error) : { ok: true, data: (data as WeightRow[]).map(toWeight) }
      }),

    addWeight: (petId, value, unit) =>
      guard(async () => {
        const { data, error } = await db()
          .from('pet_weights')
          .insert({ pet_id: petId, value, unit } as never)
          .select('id, pet_id, value, unit, recorded_by, recorded_at')
          .single()
        return error ? fail(error) : { ok: true, data: toWeight(data as WeightRow) }
      }),

    loadSchedules: () =>
      guard(async () => {
        const { data, error } = await db().from('care_schedules').select(SCHEDULE_COLUMNS).order('created_at')
        return error ? fail(error) : { ok: true, data: (data as ScheduleRow[]).map(toSchedule) }
      }),

    saveSchedule: (input, id) =>
      guard(async () => {
        const fields = {
          name: input.name.trim(),
          instructions: input.instructions?.trim() || null,
          slots: input.slots.map((s) => ({ time: s.time, assignee: s.assignee })),
          days: input.days,
          end_date: input.endDate,
          notify_all: input.notifyAll,
          notify: input.notifyAll ? [] : input.notify,
        }
        const query = id
          ? db().from('care_schedules').update(fields).eq('id', id)
          : db()
              .from('care_schedules')
              .insert({ ...fields, pet_id: input.petId, kind: input.kind, start_date: input.startDate } as never)
        const { data, error } = await query.select(SCHEDULE_COLUMNS).single()
        return error ? fail(error) : { ok: true, data: toSchedule(data as ScheduleRow) }
      }),

    endSchedule: (id) =>
      guard(async () => {
        const { error } = await db().rpc('end_care_schedule', { p_schedule_id: id })
        return error ? fail(error) : { ok: true, data: null }
      }),

    ensureEvents: () =>
      guard(async () => {
        const { data, error } = await db().rpc('ensure_care_events')
        return error ? fail(error) : { ok: true, data: data ?? 0 }
      }),

    loadEvents: ({ from, to, petId }) =>
      guard(async () => {
        let query = db().from('care_events').select(EVENT_COLUMNS).gte('local_date', from).lte('local_date', to)
        if (petId) query = query.eq('pet_id', petId)
        const { data, error } = await query.order('due_at')
        return error ? fail(error) : { ok: true, data: (data as EventRow[]).map(toEvent) }
      }),

    confirm: (eventId, note) =>
      guard(async () => {
        const { data, error } = await db().rpc('confirm_care_event', { p_event_id: eventId, p_note: note ?? undefined })
        const row = data?.[0]
        if (error || !row) return fail(error)
        return {
          ok: true,
          data:
            row.result === 'done'
              ? { outcome: 'done', doneBy: row.done_by, doneAt: row.done_at }
              : { outcome: 'already_done', doneBy: row.done_by ?? null, doneByName: row.done_by_name ?? null, doneAt: row.done_at },
        }
      }),

    undo: (eventId) =>
      guard(async () => {
        const { error } = await db().rpc('undo_care_event', { p_event_id: eventId })
        return error ? fail(error) : { ok: true, data: null }
      }),
  }
}
