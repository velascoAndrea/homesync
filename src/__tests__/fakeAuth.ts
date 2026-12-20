import type { AuthErrorLike } from '@/domain/authErrors'
import type { AuthPort, SessionUser } from '@/services/auth'

/** In-memory AuthPort for tests: one valid code, a signed-in user after verify. */
export function createFakeAuth(options: { user?: SessionUser | null; google?: boolean } = {}) {
  let current: SessionUser | null = options.user ?? null
  const listeners = new Set<(u: SessionUser | null) => void>()
  const sent: string[] = []
  const validCode = '123456'

  const emit = () => listeners.forEach((l) => l(current))

  const port: AuthPort = {
    async getUser() {
      return current
    },
    onChange(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    async methods() {
      return { emailCode: true, google: Boolean(options.google) }
    },
    async sendEmailCode(email) {
      sent.push(email)
      return null
    },
    async verifyEmailCode(email, code): Promise<AuthErrorLike | null> {
      if (code !== validCode) return { code: 'INVALID_OTP', status: 400 }
      current = { id: 'user-1', email, name: '' }
      emit()
      return null
    },
    async startGoogle() {
      return { url: 'https://accounts.google.com/o/oauth2/auth?fake=1', error: null }
    },
    async updateName(name) {
      if (current) current = { ...current, name }
      return null
    },
    async signOut() {
      current = null
      emit()
      return null
    },
  }

  return { port, sent, validCode, setUser: (u: SessionUser | null) => ((current = u), emit()) }
}
