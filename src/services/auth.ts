import type { AuthErrorLike } from '@/domain/authErrors'
import { getBackend } from './backend'

export interface SessionUser {
  id: string
  email: string
  name: string
}

export interface SignInMethods {
  emailCode: boolean
  google: boolean
}

/**
 * What the app needs from auth. The session store depends on this interface,
 * not on the SDK, so it can be tested with a fake.
 */
export interface AuthPort {
  getUser(): Promise<SessionUser | null>
  onChange(listener: (user: SessionUser | null) => void): () => void
  methods(): Promise<SignInMethods>
  sendEmailCode(email: string): Promise<AuthErrorLike | null>
  verifyEmailCode(email: string, code: string): Promise<AuthErrorLike | null>
  /** Returns the Google URL to send the browser to. */
  startGoogle(callbackURL: string): Promise<{ url: string | null; error: AuthErrorLike | null }>
  updateName(name: string): Promise<AuthErrorLike | null>
  signOut(): Promise<AuthErrorLike | null>
}

function toUser(raw: { id: string; email?: string; name?: string } | null | undefined): SessionUser | null {
  if (!raw) return null
  return { id: raw.id, email: raw.email ?? '', name: raw.name ?? '' }
}

/** AuthPort backed by the Amplify Gen 3 client (BetterAuth underneath). */
export function createAmplifyAuth(): AuthPort {
  const auth = () => getBackend().auth

  return {
    async getUser() {
      const { data } = await auth().getSession()
      return toUser(data.session?.user)
    },

    onChange(listener) {
      return auth().$store.subscribe((state) => {
        if (state.isPending) return
        listener(toUser(state.data?.user))
      })
    },

    async methods() {
      const { data } = await auth().getMethods()
      return {
        emailCode: Boolean(data?.emailOtp),
        google: Boolean(data?.social.some((p) => p.id === 'google')),
      }
    },

    async sendEmailCode(email) {
      const { error } = await auth().emailOtp.sendVerificationOtp({ email })
      return error
    },

    async verifyEmailCode(email, code) {
      const { error } = await auth().signIn.emailOtp({ email, otp: code })
      return error
    },

    async startGoogle(callbackURL) {
      const { data, error } = await auth().signIn.social({ provider: 'google', callbackURL })
      return { url: data?.url ?? null, error }
    },

    async updateName(name) {
      const { error } = await auth().updateUser({ name })
      return error
    },

    async signOut() {
      const { error } = await auth().signOut()
      return error
    },
  }
}
