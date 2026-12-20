import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { MemberColor } from '@/app/memberColors'

export interface HouseholdSummary {
  id: string
  name: string
}

export interface MemberSummary {
  id: string
  userId: string
  displayName: string
  color: MemberColor
  role: 'creator' | 'member'
}

/**
 * The signed-in person's household (v1: one per person). Loaded from the data
 * API in Phase 2; until then it stays empty and the top bar shows only the brand.
 */
export const useHouseholdStore = defineStore('household', () => {
  const household = ref<HouseholdSummary | null>(null)
  const members = ref<MemberSummary[]>([])
  /** True when the house has a business and this person takes part in it. */
  const showBusiness = ref(false)

  const hasHousehold = computed(() => household.value !== null)

  function reset() {
    household.value = null
    members.value = []
    showBusiness.value = false
  }

  return { household, members, showBusiness, hasHousehold, reset }
})
