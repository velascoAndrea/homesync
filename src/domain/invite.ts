/**
 * Invite codes: 6 characters from an alphabet without look-alikes (no 0/O, 1/I/L),
 * the same alphabet the database checks. Shown as "K7P-42Q".
 */
export const INVITE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const INVITE_LENGTH = 6
const VALID = new RegExp(`^[${INVITE_ALPHABET}]{${INVITE_LENGTH}}$`)

/** Uppercase and drop spaces, dashes and anything else typed around the code. */
export function normalizeInviteCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

export function isValidInviteCode(input: string): boolean {
  return VALID.test(normalizeInviteCode(input))
}

/** "K7P42Q" → "K7P-42Q" */
export function formatInviteCode(code: string): string {
  const c = normalizeInviteCode(code)
  return c.length === INVITE_LENGTH ? `${c.slice(0, 3)}-${c.slice(3)}` : c
}

/** "K7P42Q" → "K 7 P 4 2 Q", so a screen reader reads it one character at a time. */
export function spokenInviteCode(code: string): string {
  return normalizeInviteCode(code).split('').join(' ')
}

export function inviteLink(origin: string, code: string): string {
  return `${origin.replace(/\/$/, '')}/unirse/${normalizeInviteCode(code)}`
}

export function inviteShareText(options: { inviter: string; household: string; link: string; code: string }): string {
  return (
    `${options.inviter} te invita a ${options.household} en HomeSync. ` +
    `Entra aquí: ${options.link} (código ${formatInviteCode(options.code)})`
  )
}

export const HOUSE_NAME_MAX = 60
export const DISPLAY_NAME_MAX = 40

/** Error message for a house name, or '' when it is fine. */
export function houseNameError(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) return 'Escribe el nombre de la casa.'
  if (trimmed.length > HOUSE_NAME_MAX) return `Usa ${HOUSE_NAME_MAX} letras o menos.`
  return ''
}

/** Error message for a person's name in the house, or '' when it is fine. */
export function displayNameError(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) return 'Escribe cómo te llamamos.'
  if (trimmed.length > DISPLAY_NAME_MAX) return `Usa ${DISPLAY_NAME_MAX} letras o menos.`
  return ''
}
