import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { provideAuth, useSessionStore } from '@/stores/session'
import { createFakeAuth } from './fakeAuth'

describe('session store', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('starts signed out when there is no session', async () => {
    provideAuth(createFakeAuth().port)
    const session = useSessionStore()
    expect(session.status).toBe('unknown')
    await session.init()
    expect(session.status).toBe('signedOut')
  })

  it('restores an existing session', async () => {
    provideAuth(createFakeAuth({ user: { id: 'u1', email: 'sofia@correo.com', name: 'Sofía' } }).port)
    const session = useSessionStore()
    await session.init()
    expect(session.isSignedIn).toBe(true)
    expect(session.user?.email).toBe('sofia@correo.com')
  })

  it('signs in with the emailed code and normalizes the address', async () => {
    const fake = createFakeAuth()
    provideAuth(fake.port)
    const session = useSessionStore()
    await session.init()

    expect(await session.sendEmailCode('  Sofia@Correo.com ')).toEqual({ ok: true })
    expect(fake.sent).toEqual(['sofia@correo.com'])

    expect(await session.verifyEmailCode('Sofia@Correo.com', fake.validCode)).toEqual({ ok: true })
    expect(session.isSignedIn).toBe(true)
    expect(session.user?.email).toBe('sofia@correo.com')
  })

  it('explains a wrong code in Spanish and stays signed out', async () => {
    provideAuth(createFakeAuth().port)
    const session = useSessionStore()
    await session.init()
    const result = await session.verifyEmailCode('sofia@correo.com', '000000')
    expect(result).toEqual({ ok: false, message: 'Ese código no es correcto. Revísalo e intenta otra vez.' })
    expect(session.isSignedIn).toBe(false)
  })

  it('follows sign-out from another tab', async () => {
    const fake = createFakeAuth({ user: { id: 'u1', email: 'ana@correo.com', name: 'Ana' } })
    provideAuth(fake.port)
    const session = useSessionStore()
    await session.init()
    fake.setUser(null)
    expect(session.status).toBe('signedOut')
  })

  it('signs out', async () => {
    provideAuth(createFakeAuth({ user: { id: 'u1', email: 'ana@correo.com', name: 'Ana' } }).port)
    const session = useSessionStore()
    await session.init()
    await session.signOut()
    expect(session.isSignedIn).toBe(false)
  })

  it('never fails to start when the backend cannot be reached', async () => {
    const fake = createFakeAuth()
    provideAuth({
      ...fake.port,
      getUser: () => Promise.reject(new Error('offline')),
      onChange: () => {
        throw new Error('offline')
      },
      methods: () => Promise.reject(new Error('offline')),
    })
    const session = useSessionStore()
    await expect(session.init()).resolves.toBeUndefined()
    expect(session.status).toBe('signedOut')
  })
})
