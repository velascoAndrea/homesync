import { describe, expect, it } from 'vitest'
import {
  displayNameError,
  formatInviteCode,
  houseNameError,
  INVITE_ALPHABET,
  inviteLink,
  inviteShareText,
  isValidInviteCode,
  normalizeInviteCode,
  spokenInviteCode,
} from '@/domain/invite'
import { dataErrorMessage, hsCode } from '@/domain/dataErrors'

describe('invite codes', () => {
  it('normalizes whatever people type or paste', () => {
    expect(normalizeInviteCode(' k7p-42q ')).toBe('K7P42Q')
    expect(normalizeInviteCode('K7P 42Q\n')).toBe('K7P42Q')
  })

  it('accepts only the 31-symbol alphabet without look-alikes', () => {
    expect(INVITE_ALPHABET).toHaveLength(31)
    expect(INVITE_ALPHABET).not.toMatch(/[0O1IL]/)
    expect(isValidInviteCode('k7p-42q')).toBe(true)
    expect(isValidInviteCode('K7P-42O')).toBe(false) // O is not used
    expect(isValidInviteCode('K7P-42')).toBe(false)
  })

  it('formats as two groups of three', () => {
    expect(formatInviteCode('k7p42q')).toBe('K7P-42Q')
    expect(formatInviteCode('K7P')).toBe('K7P')
  })

  it('is read one character at a time by screen readers', () => {
    expect(spokenInviteCode('K7P-42Q')).toBe('K 7 P 4 2 Q')
  })

  it('builds the link and the message to share', () => {
    const link = inviteLink('https://homesync.example/', 'k7p-42q')
    expect(link).toBe('https://homesync.example/unirse/K7P42Q')
    expect(inviteShareText({ inviter: 'Sofía', household: 'Casa López', link, code: 'K7P42Q' })).toBe(
      'Sofía te invita a Casa López en HomeSync. Entra aquí: https://homesync.example/unirse/K7P42Q (código K7P-42Q)',
    )
  })
})

describe('name validation', () => {
  it('requires a house name up to 60 letters', () => {
    expect(houseNameError('  ')).toBe('Escribe el nombre de la casa.')
    expect(houseNameError('Casa López')).toBe('')
    expect(houseNameError('x'.repeat(61))).toMatch(/60/)
  })

  it('requires a display name up to 40 letters', () => {
    expect(displayNameError('')).toBe('Escribe cómo te llamamos.')
    expect(displayNameError(' Mamá ')).toBe('')
    expect(displayNameError('x'.repeat(41))).toMatch(/40/)
  })
})

describe('data errors', () => {
  it('maps database function errors to Spanish', () => {
    const error = { code: 'P0001', message: 'HS_INVITE_EXPIRED', status: 400 }
    expect(hsCode(error)).toBe('HS_INVITE_EXPIRED')
    expect(dataErrorMessage(error)).toBe('Esta invitación ya venció. Pídele a quien te invitó un enlace nuevo.')
    expect(dataErrorMessage({ message: 'HS_INVITE_NOT_FOUND' })).toBe(
      'Ese código no existe. Revisa que esté bien escrito.',
    )
  })

  it('explains offline and unknown errors', () => {
    expect(dataErrorMessage({ message: 'TypeError: Failed to fetch', status: 0 })).toMatch(/conexión/)
    expect(dataErrorMessage({ code: '57014', status: 500 })).toBe('Algo salió mal. Inténtalo de nuevo en un momento.')
    expect(dataErrorMessage(null)).toBe('')
  })
})
