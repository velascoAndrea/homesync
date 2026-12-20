/**
 * Avatar colors for household members. A member stores the key; the UI maps it
 * to a background and a text color with at least 4.5:1 contrast.
 */
export const MEMBER_COLORS = {
  peach: { bg: '#FFD9C7', ink: '#8A2E0C' },
  sky: { bg: '#CFE3FF', ink: '#1E4E8C' },
  orchid: { bg: '#F3D7EE', ink: '#7E1F69' },
  mint: { bg: '#DDF3E6', ink: '#135C37' },
  sun: { bg: '#FFF0C2', ink: '#7A5200' },
  lilac: { bg: '#ECE8FF', ink: '#2E2080' },
} as const

export type MemberColor = keyof typeof MEMBER_COLORS

export const MEMBER_COLOR_KEYS = Object.keys(MEMBER_COLORS) as MemberColor[]

/** Next color for a new member: the least used one, in palette order. */
export function nextMemberColor(used: readonly string[]): MemberColor {
  let best: MemberColor = MEMBER_COLOR_KEYS[0] ?? 'peach'
  let bestCount = Infinity
  for (const key of MEMBER_COLOR_KEYS) {
    const count = used.filter((c) => c === key).length
    if (count < bestCount) {
      best = key
      bestCount = count
    }
  }
  return best
}

export function memberColor(key: string | null | undefined) {
  return MEMBER_COLORS[(key ?? 'lilac') as MemberColor] ?? MEMBER_COLORS.lilac
}
