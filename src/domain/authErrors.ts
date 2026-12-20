/**
 * Turns an auth error from the backend into a short message in Spanish.
 * The backend (BetterAuth) uses upper-case codes such as INVALID_OTP; the
 * client SDK adds lower-case ones such as over_email_send_rate_limit.
 */
export interface AuthErrorLike {
  code?: string | null
  status?: number | null
  message?: string
}

export function authErrorMessage(error: AuthErrorLike | null | undefined): string {
  if (!error) return ''
  const code = (error.code ?? '').toUpperCase()
  const status = error.status ?? undefined

  if (code.includes('TOO_MANY_ATTEMPTS')) {
    return 'Probaste demasiadas veces. Pide un código nuevo.'
  }
  if (code.includes('OTP_EXPIRED') || code.includes('CODE_EXPIRED')) {
    return 'El código ya venció. Pide uno nuevo.'
  }
  if (code.includes('INVALID_OTP') || code.includes('INVALID_CODE') || code === 'INVALID_CREDENTIALS') {
    return 'Ese código no es correcto. Revísalo e intenta otra vez.'
  }
  if (code.includes('EMAIL_ADDRESS_INVALID') || code.includes('INVALID_EMAIL')) {
    return 'Revisa el correo: parece que le falta algo.'
  }
  if (code.includes('RATE_LIMIT') || code.includes('THROTTLED') || status === 429) {
    return 'Espera un momento antes de intentarlo otra vez.'
  }
  if (status === undefined || status === 0 || code.includes('FETCH')) {
    return 'No hay conexión. Revisa tu internet e intenta otra vez.'
  }
  return 'Algo salió mal. Intenta otra vez.'
}

/** Basic shape check before asking the backend to send a code. */
export function isPlausibleEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim())
}

/** Keeps only digits, so pasting "123 456" or "123-456" works. */
export function normalizeOtp(value: string): string {
  return value.replace(/\D/g, '')
}
