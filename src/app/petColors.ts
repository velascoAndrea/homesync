import type { MemberColor } from './memberColors'

/**
 * Pet header colors (the design: Luna on pink, Michi on light blue). Each pet
 * stores a palette key; bg is the header, ink its text and icon, strong its name.
 */
export const PET_TINTS: Record<MemberColor, { bg: string; ink: string; strong: string }> = {
  orchid: { bg: '#F8E1F3', ink: '#8A2672', strong: '#5E1A4E' },
  sky: { bg: '#DCEBFF', ink: '#1E4E8C', strong: '#163A69' },
  mint: { bg: '#DDF3E6', ink: '#135C37', strong: '#0D4027' },
  sun: { bg: '#FFF0C2', ink: '#7A5200', strong: '#2B2100' },
  peach: { bg: '#FFE3D4', ink: '#9A3412', strong: '#6B230B' },
  lilac: { bg: '#ECE8FF', ink: '#2E2080', strong: '#231F33' },
}

export function petTint(color: string | null | undefined) {
  return PET_TINTS[(color ?? 'orchid') as MemberColor] ?? PET_TINTS.orchid
}
