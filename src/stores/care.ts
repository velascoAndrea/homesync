import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { eventState, type EventState } from '@/domain/care'
import { addDays, DEFAULT_TIME_ZONE, localISODate } from '@/domain/format'
import type {
  CareApi,
  CareEvent,
  CareSchedule,
  ConfirmResult,
  Person,
  Pet,
  PetInput,
  PetWeight,
  ScheduleInput,
} from '@/services/care'
import type { Result } from '@/services/households'
import { useHouseholdStore } from './household'
import { useSessionStore } from './session'

export type { CareEvent, CareSchedule, Person, Pet, PetWeight } from '@/services/care'

let api: CareApi | null = null

/** Wires the care API. Called once in main.ts (and by tests). */
export function provideCare(implementation: CareApi) {
  api = implementation
}

function requireApi(): CareApi {
  if (!api) throw new Error('Care is not configured: call provideCare() first.')
  return api
}

/** Pets, their care schedules and the day's events for the signed-in household. */
export const useCareStore = defineStore('care', () => {
  const households = useHouseholdStore()
  const session = useSessionStore()

  const pets = shallowRef<Pet[]>([])
  const schedules = shallowRef<CareSchedule[]>([])
  const weights = shallowRef<PetWeight[]>([])
  const people = shallowRef<Person[]>([])
  const todayEvents = shallowRef<CareEvent[]>([])
  const status = ref<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const error = ref('')
  const loadedFor = ref<string | null>(null)
  let ensuredOn: string | null = null
  /** Bumped on each refresh so views can re-evaluate time-based states. */
  const now = shallowRef(new Date())

  const timeZone = computed(() => households.household?.timeZone ?? DEFAULT_TIME_ZONE)
  const today = computed(() => localISODate(now.value, timeZone.value))
  const myUserId = computed(() => session.user?.id ?? null)

  function reset() {
    pets.value = []
    schedules.value = []
    weights.value = []
    people.value = []
    todayEvents.value = []
    status.value = 'idle'
    error.value = ''
    loadedFor.value = null
    ensuredOn = null
  }

  /** Pets, schedules, weights and people, once per household (`force` reloads). */
  async function load(force = false): Promise<void> {
    const householdId = households.household?.id
    if (!householdId) {
      reset()
      return
    }
    if (!force && loadedFor.value === householdId && status.value === 'ready') return
    if (loadedFor.value !== householdId) reset()
    status.value = 'loading'
    const care = requireApi()
    const [p, s, w, m] = await Promise.all([care.loadPets(), care.loadSchedules(), care.loadWeights(), care.loadPeople()])
    if (!p.ok || !s.ok || !w.ok || !m.ok) {
      status.value = 'error'
      error.value = [p, s, w, m].find((r): r is Extract<typeof r, { ok: false }> => !r.ok)?.message ?? ''
      return
    }
    pets.value = p.data
    schedules.value = s.data
    weights.value = w.data
    people.value = m.data
    loadedFor.value = householdId
    status.value = 'ready'
    error.value = ''
  }

  /** Today's events: generated once per day, then just re-read (polling). */
  async function refreshToday(): Promise<void> {
    now.value = new Date()
    const day = today.value
    const care = requireApi()
    if (ensuredOn !== day) {
      const ensured = await care.ensureEvents()
      if (ensured.ok) ensuredOn = day
    }
    const result = await care.loadEvents({ from: day, to: day })
    if (result.ok) todayEvents.value = result.data
  }

  /** The last `days` days of a pet's events, newest first (history). */
  async function loadHistory(petId: string, days = 14): Promise<Result<CareEvent[]>> {
    const result = await requireApi().loadEvents({ from: addDays(today.value, -days), to: today.value, petId })
    if (!result.ok) return result
    return { ok: true, data: [...result.data].reverse() }
  }

  // Lookups -------------------------------------------------------------------

  const petById = (id: string) => pets.value.find((p) => p.id === id) ?? null
  const scheduleById = (id: string) => schedules.value.find((s) => s.id === id) ?? null
  /** Active schedules of a pet: medicines first, then other care, each in the order they were added. */
  const activeSchedulesFor = (petId: string) =>
    schedules.value
      .filter((s) => s.petId === petId && !s.endedAt)
      .sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'medicine' ? -1 : 1))
  const weightsFor = (petId: string) => weights.value.filter((w) => w.petId === petId)
  const latestWeight = (petId: string) => weightsFor(petId)[0] ?? null
  const todayFor = (petId: string) =>
    todayEvents.value.filter((e) => e.petId === petId).sort((a, b) => a.dueAt.localeCompare(b.dueAt))
  const stateOf = (event: CareEvent): EventState => eventState(event, now.value)

  /** "Tú" for me, the person's name otherwise (also for people who left). */
  function personName(userId: string | null | undefined, options: { you?: boolean } = { you: true }): string {
    if (!userId) return ''
    if (options.you !== false && userId === myUserId.value) return 'Tú'
    return people.value.find((p) => p.userId === userId)?.displayName ?? 'Alguien'
  }

  const activePeople = computed(() => people.value.filter((p) => p.active))

  // Changes -------------------------------------------------------------------

  function patchEvent(id: string, patch: Partial<CareEvent>) {
    todayEvents.value = todayEvents.value.map((e) => (e.id === id ? { ...e, ...patch } : e))
  }

  async function confirm(event: CareEvent, note: string | null): Promise<Result<ConfirmResult>> {
    const result = await requireApi().confirm(event.id, note)
    if (result.ok) {
      const r = result.data
      patchEvent(event.id, {
        status: 'done',
        doneBy: r.doneBy,
        doneAt: r.doneAt,
        note: r.outcome === 'done' ? note : event.note,
      })
    }
    return result
  }

  async function undo(event: CareEvent): Promise<Result<null>> {
    const result = await requireApi().undo(event.id)
    if (result.ok) patchEvent(event.id, { status: 'pending', doneBy: null, doneAt: null, note: null })
    return result
  }

  async function savePet(input: PetInput, id?: string): Promise<Result<Pet>> {
    const householdId = households.household?.id
    if (!householdId) return { ok: false, message: 'Todavía no eres parte de una casa.' }
    const result = await requireApi().savePet(householdId, input, id)
    if (result.ok) {
      pets.value = id ? pets.value.map((p) => (p.id === id ? result.data : p)) : [...pets.value, result.data]
    }
    return result
  }

  async function deletePet(id: string): Promise<Result<null>> {
    const result = await requireApi().deletePet(id)
    if (result.ok) {
      pets.value = pets.value.filter((p) => p.id !== id)
      schedules.value = schedules.value.filter((s) => s.petId !== id)
      weights.value = weights.value.filter((w) => w.petId !== id)
      todayEvents.value = todayEvents.value.filter((e) => e.petId !== id)
    }
    return result
  }

  async function addWeight(petId: string, value: number, unit: 'kg' | 'lb'): Promise<Result<PetWeight>> {
    const result = await requireApi().addWeight(petId, value, unit)
    if (result.ok) weights.value = [result.data, ...weights.value]
    return result
  }

  async function saveSchedule(input: ScheduleInput, id?: string): Promise<Result<CareSchedule>> {
    const result = await requireApi().saveSchedule(input, id)
    if (result.ok) {
      schedules.value = id
        ? schedules.value.map((s) => (s.id === id ? result.data : s))
        : [...schedules.value, result.data]
      ensuredOn = null // generate the new schedule's events
      await refreshToday()
    }
    return result
  }

  async function endSchedule(id: string): Promise<Result<null>> {
    const result = await requireApi().endSchedule(id)
    if (result.ok) {
      const endedAt = new Date().toISOString()
      schedules.value = schedules.value.map((s) => (s.id === id ? { ...s, endedAt } : s))
      await refreshToday()
    }
    return result
  }

  return {
    pets,
    schedules,
    weights,
    people,
    activePeople,
    todayEvents,
    status,
    error,
    now,
    timeZone,
    today,
    myUserId,
    reset,
    load,
    refreshToday,
    loadHistory,
    petById,
    scheduleById,
    activeSchedulesFor,
    weightsFor,
    latestWeight,
    todayFor,
    stateOf,
    personName,
    confirm,
    undo,
    savePet,
    deletePet,
    addWeight,
    saveSchedule,
    endSchedule,
  }
})
