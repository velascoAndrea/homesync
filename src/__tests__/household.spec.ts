import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { provideHouseholds, useHouseholdStore } from '@/stores/household'
import { provideAuth, useSessionStore } from '@/stores/session'
import { createFakeAuth } from './fakeAuth'
import { casaLopez, createFakeHouseholds } from './fakeHouseholds'

async function signedInAs(user: { id: string; email: string; name: string }, household = casaLopez as typeof casaLopez | null) {
  provideAuth(createFakeAuth({ user }).port)
  const fake = createFakeHouseholds(household)
  provideHouseholds(fake.api)
  await useSessionStore().init()
  return fake
}

describe('household store', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('loads the household once per person', async () => {
    const fake = await signedInAs({ id: 'u1', email: 'sofia@correo.com', name: '' })
    const store = useHouseholdStore()
    await store.load()
    await store.load()
    expect(fake.calls.filter((c) => c === 'loadMine')).toHaveLength(1)
    expect(store.household?.name).toBe('Casa López')
  })

  it('knows who I am and whether I created the house', async () => {
    await signedInAs({ id: 'u2', email: 'ana@correo.com', name: '' })
    const store = useHouseholdStore()
    await store.load()
    expect(store.me?.displayName).toBe('Ana')
    expect(store.isCreator).toBe(false)
    expect(store.isAlone).toBe(false)
  })

  it('creating a house reloads it with me as creator, alone', async () => {
    await signedInAs({ id: 'user-1', email: 'nueva@correo.com', name: '' }, null)
    const store = useHouseholdStore()
    await store.load()
    expect(store.hasHousehold).toBe(false)

    const result = await store.create('Casa Nueva', 'Rosa')
    expect(result.ok).toBe(true)
    expect(store.household?.name).toBe('Casa Nueva')
    expect(store.isCreator).toBe(true)
    expect(store.isAlone).toBe(true)
  })

  it('renaming updates the name right away', async () => {
    await signedInAs({ id: 'u1', email: 'sofia@correo.com', name: '' })
    const store = useHouseholdStore()
    await store.load()
    await store.rename('  Casa López Pérez ')
    expect(store.household?.name).toBe('Casa López Pérez')
  })

  it('after the last person leaves there is no household', async () => {
    await signedInAs({ id: 'u1', email: 'sofia@correo.com', name: '' })
    const store = useHouseholdStore()
    await store.load()
    const result = await store.leave()
    expect(result).toEqual({ ok: true, data: 'deleted' })
    expect(store.hasHousehold).toBe(false)
  })

  it('records why the household is gone: left, deleted or removed by someone else', async () => {
    const fake = await signedInAs({ id: 'u2', email: 'ana@correo.com', name: '' })
    const store = useHouseholdStore()
    await store.load()

    // Someone removed Ana: the next load finds no household.
    fake.set(null)
    await store.load(true)
    expect(store.lastExit).toEqual({ householdName: 'Casa López', reason: 'removed' })
    store.clearExit()
    expect(store.lastExit).toBeNull()
  })

  it('leaving as the last person is reported as deleted', async () => {
    await signedInAs({ id: 'u1', email: 'sofia@correo.com', name: '' })
    const store = useHouseholdStore()
    await store.load()
    await store.leave()
    expect(store.lastExit).toEqual({ householdName: 'Casa López', reason: 'deleted' })
  })
})
