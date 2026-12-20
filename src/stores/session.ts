import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { authErrorMessage } from '@/domain/authErrors'
import type { AuthPort, SessionUser, SignInMethods } from '@/services/auth'

export type SessionStatus = 'unknown' | 'signedOut' | 'signedIn'

/** Result of an auth action: `ok` or a message ready to show in Spanish. */
export type ActionResult = { ok: true } | { ok: false; message: string }

let port: AuthPort | null = null

/** Wires the auth implementation. Called once in main.ts (and by tests). */
export function provideAuth(implementation: AuthPort) {
  port = implementation
}

function requirePort(): AuthPort {
  if (!port) throw new Error('Auth is not configured: call provideAuth() first.')
  return port
}

export const useSessionStore = defineStore('session', () => {
  const user = shallowRef<SessionUser | null>(null)
  const status = ref<SessionStatus>('unknown')
  const methods = ref<SignInMethods>({ emailCode: true, google: false })
  let initPromise: Promise<void> | null = null
  let unsubscribe: (() => void) | null = null

  const isSignedIn = computed(() => status.value === 'signedIn')

  function setUser(next: SessionUser | null) {
    user.value = next
    status.value = next ? 'signedIn' : 'signedOut'
  }

  /** Reads the session once; the router waits for it before its first guard. */
  function init(): Promise<void> {
    if (!initPromise) {
      initPromise = (async () => {
        const auth = requirePort()
        try {
          setUser(await auth.getUser())
        } catch {
          setUser(null)
        }
        try {
          unsubscribe?.()
          unsubscribe = auth.onChange(setUser)
        } catch {
          // Backend unreachable: stay signed out; sign-in will show the error.
        }
        Promise.resolve()
          .then(() => auth.methods())
          .then((m) => (methods.value = m))
          .catch(() => undefined)
      })()
    }
    return initPromise
  }

  async function sendEmailCode(email: string): Promise<ActionResult> {
    try {
      const error = await requirePort().sendEmailCode(email.trim().toLowerCase())
      return error ? { ok: false, message: authErrorMessage(error) } : { ok: true }
    } catch (e) {
      return { ok: false, message: authErrorMessage(e as Error) }
    }
  }

  async function verifyEmailCode(email: string, code: string): Promise<ActionResult> {
    try {
      const auth = requirePort()
      const error = await auth.verifyEmailCode(email.trim().toLowerCase(), code)
      if (error) return { ok: false, message: authErrorMessage(error) }
      setUser(await auth.getUser())
      return { ok: true }
    } catch (e) {
      return { ok: false, message: authErrorMessage(e as Error) }
    }
  }

  /** Sends the browser to Google; it comes back to `callbackURL` signed in. */
  async function signInWithGoogle(callbackURL: string): Promise<ActionResult> {
    try {
      const { url, error } = await requirePort().startGoogle(callbackURL)
      if (error || !url) return { ok: false, message: authErrorMessage(error) }
      window.location.assign(url)
      return { ok: true }
    } catch (e) {
      return { ok: false, message: authErrorMessage(e as Error) }
    }
  }

  async function updateName(name: string): Promise<ActionResult> {
    const error = await requirePort().updateName(name.trim())
    if (error) return { ok: false, message: authErrorMessage(error) }
    if (user.value) user.value = { ...user.value, name: name.trim() }
    return { ok: true }
  }

  async function signOut(): Promise<void> {
    await requirePort()
      .signOut()
      .catch(() => undefined)
    setUser(null)
  }

  return {
    user,
    status,
    methods,
    isSignedIn,
    init,
    sendEmailCode,
    verifyEmailCode,
    signInWithGoogle,
    updateName,
    signOut,
  }
})
