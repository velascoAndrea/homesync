import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { CareApi, CareEvent, CareSchedule, Pet } from '@/services/care'
import type { Result } from '@/services/households'
import { provideCare, useCareStore } from '@/stores/care'
import { provideHouseholds, useHouseholdStore } from '@/stores/household'
import { provideAuth, useSessionStore } from '@/stores/session'
import { createFakeAuth } from './fakeAuth'
import { casaLopez, createFakeHouseholds } from './fakeHouseholds'

const ok = <T>(data: T): Result<T> => ({ ok: true, data })

const luna: Pet = {
  id: 'p1',
  name: 'Luna',
  kind: 'dog',
  sex: 'female',
  breed: 'Labrador',
  birthDate: '2023-03-15',
  birthDateApprox: false,
  sterilized: true,
  specialCare: null,
  vetName: null,
  vetPhone: null,
  notes: null,
  color: 'orchid',
}

const antibiotic: CareSchedule = {
  id: 's1',
  petId: 'p1',
  kind: 'medicine',
  name: 'Antibiótico',
  instructions: 'Media pastilla con comida',
  slots: [{ time: '20:00', assignee: 'u2' }],
  days: null,
  startDate: '2026-12-10',
  endDate: '2026-12-24',
  notifyAll: true,
  notify: [],
  endedAt: null,
}

function fakeCare(options: { confirm?: 'done' | 'already_done' } = {}) {
  const calls: string[] = []
  const event: CareEvent = {
    id: 'e1',
    petId: 'p1',
    scheduleId: 's1',
    localDate: '2026-12-20',
    localTime: '20:00',
    dueAt: '2026-12-21T02:00:00Z',
    assignedTo: 'u2',
    status: 'pending',
    doneBy: null,
    doneAt: null,
    note: null,
  }
  const api: CareApi = {
    loadPeople: async () => ok([{ userId: 'u1', displayName: 'Sofía', color: 'lilac', active: true }]),
    loadPets: async () => ok([luna]),
    savePet: async (_h, input) => ok({ ...input, id: 'p2' }),
    deletePet: async () => ok(null),
    loadWeights: async () => ok([]),
    addWeight: async (petId, value, unit) =>
      ok({ id: 'w1', petId, value, unit, recordedBy: 'u1', recordedAt: '2026-12-20T00:00:00Z' }),
    loadSchedules: async () => ok([antibiotic]),
    saveSchedule: async (input) => ok({ ...input, id: 's2', endedAt: null }),
    endSchedule: async () => ok(null),
    ensureEvents: async () => {
      calls.push('ensure')
      return ok(1)
    },
    loadEvents: async () => {
      calls.push('loadEvents')
      return ok([event])
    },
    confirm: async () =>
      options.confirm === 'already_done'
        ? ok({ outcome: 'already_done', doneBy: 'u2', doneByName: 'Luis', doneAt: '2026-12-21T02:05:00Z' })
        : ok({ outcome: 'done', doneBy: 'u1', doneAt: '2026-12-21T02:03:00Z' }),
    undo: async () => ok(null),
  }
  return { api, calls }
}

async function setup(options: { confirm?: 'done' | 'already_done' } = {}) {
  provideAuth(createFakeAuth({ user: { id: 'u1', email: 'sofia@correo.com', name: '' } }).port)
  provideHouseholds(createFakeHouseholds(casaLopez).api)
  const fake = fakeCare(options)
  provideCare(fake.api)
  await useSessionStore().init()
  await useHouseholdStore().load()
  const care = useCareStore()
  await care.load()
  return { care, fake }
}

describe('care store', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('loads pets and schedules for the household', async () => {
    const { care } = await setup()
    expect(care.pets.map((p) => p.name)).toEqual(['Luna'])
    expect(care.activeSchedulesFor('p1').map((s) => s.name)).toEqual(['Antibiótico'])
  })

  it('generates the day’s events once, then only re-reads them', async () => {
    const { care, fake } = await setup()
    await care.refreshToday()
    await care.refreshToday()
    await care.refreshToday()
    expect(fake.calls.filter((c) => c === 'ensure')).toHaveLength(1)
    expect(fake.calls.filter((c) => c === 'loadEvents')).toHaveLength(3)
    expect(care.todayFor('p1')).toHaveLength(1)
  })

  it('shows a confirmation right away, with my name', async () => {
    const { care } = await setup()
    await care.refreshToday()
    const [event] = care.todayFor('p1')
    const result = await care.confirm(event!, 'Comió poco')
    expect(result.ok && result.data.outcome).toBe('done')
    const [updated] = care.todayFor('p1')
    expect(updated).toMatchObject({ status: 'done', doneBy: 'u1', note: 'Comió poco' })
    expect(care.personName(updated!.doneBy)).toBe('Tú')
  })

  it('when someone was first, shows who did it instead of my note', async () => {
    const { care } = await setup({ confirm: 'already_done' })
    await care.refreshToday()
    const [event] = care.todayFor('p1')
    const result = await care.confirm(event!, 'Comió poco')
    expect(result.ok && result.data.outcome).toBe('already_done')
    expect(care.todayFor('p1')[0]).toMatchObject({ status: 'done', doneBy: 'u2', note: null })
  })

  it('undo puts the dose back as pending', async () => {
    const { care } = await setup()
    await care.refreshToday()
    const [event] = care.todayFor('p1')
    await care.confirm(event!, null)
    await care.undo(event!)
    expect(care.todayFor('p1')[0]).toMatchObject({ status: 'pending', doneBy: null, doneAt: null })
  })

  it('names people who left too, and "Tú" for me', async () => {
    const { care } = await setup()
    expect(care.personName('u1')).toBe('Tú')
    expect(care.personName('u1', { you: false })).toBe('Sofía')
    expect(care.personName('unknown')).toBe('Alguien')
  })
})
