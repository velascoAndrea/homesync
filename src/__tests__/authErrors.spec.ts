import { describe, expect, it } from 'vitest'
import { authErrorMessage, isPlausibleEmail, normalizeOtp } from '@/domain/authErrors'

describe('authErrorMessage', () => {
  it('returns nothing when there is no error', () => {
    expect(authErrorMessage(null)).toBe('')
  })

  it('explains a wrong, expired or over-tried code', () => {
    expect(authErrorMessage({ code: 'INVALID_OTP', status: 400 })).toMatch(/no es correcto/)
    expect(authErrorMessage({ code: 'OTP_EXPIRED', status: 400 })).toMatch(/venció/)
    expect(authErrorMessage({ code: 'TOO_MANY_ATTEMPTS', status: 403 })).toMatch(/demasiadas veces/)
  })

  it('asks to wait when rate limited', () => {
    expect(authErrorMessage({ code: 'over_email_send_rate_limit', status: 429 })).toMatch(/Espera/)
    expect(authErrorMessage({ status: 429 })).toMatch(/Espera/)
  })

  it('detects a missing connection', () => {
    expect(authErrorMessage({ message: 'Failed to fetch' })).toMatch(/conexión/)
    expect(authErrorMessage({ status: 0 })).toMatch(/conexión/)
  })

  it('falls back to a generic message', () => {
    expect(authErrorMessage({ code: 'something_new', status: 500 })).toBe('Algo salió mal. Intenta otra vez.')
  })
})

describe('isPlausibleEmail', () => {
  it('accepts normal addresses and rejects incomplete ones', () => {
    expect(isPlausibleEmail('sofia@correo.com')).toBe(true)
    expect(isPlausibleEmail(' ana.lopez@ejemplo.com.gt ')).toBe(true)
    expect(isPlausibleEmail('sofia@correo')).toBe(false)
    expect(isPlausibleEmail('sofia correo.com')).toBe(false)
    expect(isPlausibleEmail('')).toBe(false)
  })
})

describe('normalizeOtp', () => {
  it('keeps only digits so pasted codes work', () => {
    expect(normalizeOtp('123 456')).toBe('123456')
    expect(normalizeOtp('123-456\n')).toBe('123456')
  })
})
