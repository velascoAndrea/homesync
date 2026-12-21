import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import type {
  HouseholdApi,
  HouseholdSummary,
  Invite,
  InvitePreview,
  MemberSummary,
  Result,
} from '@/services/households'
import { useSessionStore } from './session'

export type { HouseholdSummary, MemberSummary } from '@/services/households'

let api: HouseholdApi | null = null

/** Wires the household API. Called once in main.ts (and by tests). */
export function provideHouseholds(implementation: HouseholdApi) {
  api = implementation
}

function requireApi(): HouseholdApi {
  if (!api) throw new Error('Households are not configured: call provideHouseholds() first.')
  return api
}

/** The signed-in person's household (v1: one per person) and its active members. */
export const useHouseholdStore = defineStore('household', () => {
  const session = useSessionStore()

  const household = shallowRef<HouseholdSummary | null>(null)
  const members = shallowRef<MemberSummary[]>([])
  const status = ref<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const loadedFor = ref<string | null>(null)
  /** True when the house has a business and this person takes part in it (Phase 7). */
  const showBusiness = ref(false)
  /**
   * Set when this person stops being part of the household: they left, the house
   * was deleted, or someone removed them (seen on a later load). The shell shows
   * a message and takes them to /crear-casa, then clears it.
   */
  const lastExit = shallowRef<{ householdName: string; reason: 'left' | 'deleted' | 'removed' } | null>(null)
  let pendingExit: 'left' | 'deleted' | null = null

  const hasHousehold = computed(() => household.value !== null)
  const me = computed(() => members.value.find((m) => m.userId === session.user?.id) ?? null)
  const isCreator = computed(() => me.value?.role === 'creator')
  const isAlone = computed(() => members.value.length <= 1)

  function reset() {
    household.value = null
    members.value = []
    status.value = 'idle'
    loadedFor.value = null
    showBusiness.value = false
    lastExit.value = null
    pendingExit = null
  }

  /** Loads the household once per user; `force` reloads it. */
  async function load(force = false): Promise<void> {
    const userId = session.user?.id
    if (!userId) {
      reset()
      return
    }
    if (!force && loadedFor.value === userId && status.value === 'ready') return
    if (loadedFor.value !== userId) {
      household.value = null
      members.value = []
    }
    const previous = household.value
    status.value = 'loading'
    const result = await requireApi().loadMine(userId)
    if (!result.ok) {
      status.value = 'error'
      return
    }
    if (previous && !result.data) {
      lastExit.value = { householdName: previous.name, reason: pendingExit ?? 'removed' }
    }
    pendingExit = null
    household.value = result.data?.household ?? null
    members.value = result.data?.members ?? []
    loadedFor.value = userId
    status.value = 'ready'
  }

  async function then<T>(result: Result<T>, reload: boolean): Promise<Result<T>> {
    if (result.ok && reload) await load(true)
    return result
  }

  async function create(name: string, displayName: string) {
    return then(await requireApi().create(name, displayName), true)
  }

  async function join(code: string, displayName: string) {
    return then(await requireApi().join(code, displayName), true)
  }

  async function leave() {
    const result = await requireApi().leave()
    if (result.ok) pendingExit = result.data
    return then(result, true)
  }

  function clearExit() {
    lastExit.value = null
  }

  async function removeMember(memberId: string) {
    return then(await requireApi().removeMember(memberId), true)
  }

  function invite(): Promise<Result<Invite>> {
    return requireApi().invite()
  }

  function preview(code: string): Promise<Result<InvitePreview>> {
    return requireApi().preview(code)
  }

  async function rename(name: string): Promise<Result<null>> {
    const current = household.value
    if (!current) return { ok: false, message: 'Todavía no eres parte de una casa.' }
    const result = await requireApi().rename(current.id, name)
    if (result.ok) household.value = { ...current, name: name.trim() }
    return result
  }

  async function updateMyName(displayName: string): Promise<Result<null>> {
    const mine = me.value
    if (!mine) return { ok: false, message: 'Todavía no eres parte de una casa.' }
    const result = await requireApi().updateMyName(mine.id, displayName)
    if (result.ok) {
      members.value = members.value.map((m) => (m.id === mine.id ? { ...m, displayName: displayName.trim() } : m))
    }
    return result
  }

  return {
    household,
    members,
    status,
    showBusiness,
    lastExit,
    clearExit,
    hasHousehold,
    me,
    isCreator,
    isAlone,
    reset,
    load,
    create,
    join,
    leave,
    removeMember,
    invite,
    preview,
    rename,
    updateMyName,
  }
})
