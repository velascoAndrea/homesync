import type { HouseholdApi, MemberSummary, MyHousehold, Result } from '@/services/households'

const ok = <T>(data: T): Result<T> => ({ ok: true, data })

/** In-memory HouseholdApi for unit tests (the real rules are covered by tests/integration). */
export function createFakeHouseholds(initial: MyHousehold | null = null) {
  let current: MyHousehold | null = initial
  const calls: string[] = []

  const api: HouseholdApi = {
    async loadMine() {
      calls.push('loadMine')
      return ok(current)
    },
    async create(name, displayName) {
      calls.push('create')
      current = {
        household: { id: 'h1', name, createdBy: 'user-1', timeZone: 'America/Guatemala' },
        members: [
          {
            id: 'm1',
            userId: 'user-1',
            displayName,
            color: 'lilac',
            role: 'creator',
            joinedAt: '2026-12-20T00:00:00Z',
          },
        ],
      }
      return ok('h1')
    },
    async invite() {
      return ok({ code: 'K7P42Q', expiresAt: '2026-12-27T00:00:00Z' })
    },
    async preview() {
      return ok({
        status: 'ok',
        householdName: 'Casa López',
        inviterName: 'Sofía',
        memberInitials: [{ initial: 'S', color: 'lilac' }],
        currentHouseholdName: null,
      })
    },
    async join() {
      return ok('h1')
    },
    async leave() {
      current = null
      return ok('deleted' as const)
    },
    async removeMember(id) {
      if (current) current = { ...current, members: current.members.filter((m: MemberSummary) => m.id !== id) }
      return ok(null)
    },
    async rename(_id, name) {
      if (current) current = { ...current, household: { ...current.household, name } }
      return ok(null)
    },
    async updateMyName() {
      return ok(null)
    },
  }

  return { api, calls, set: (h: MyHousehold | null) => (current = h) }
}

export const casaLopez: MyHousehold = {
  household: { id: 'h1', name: 'Casa López', createdBy: 'u1', timeZone: 'America/Guatemala' },
  members: [
    { id: 'm1', userId: 'u1', displayName: 'Sofía', color: 'lilac', role: 'creator', joinedAt: '2026-12-01T00:00:00Z' },
    { id: 'm2', userId: 'u2', displayName: 'Ana', color: 'peach', role: 'member', joinedAt: '2026-12-02T00:00:00Z' },
  ],
}
