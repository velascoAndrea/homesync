/**
 * Integration test helpers: real users against the local Amplify Gen 3 stack.
 * Requires `aws amplifygen3 local run`. Test users get unique
 * @pruebas.homesync.test emails and are deleted in cleanup().
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createClient, type BackendClient } from '@aws-amplifygen3/backend-client-js'
import { createServerAdmin } from '@aws-amplifygen3/auth-js/server'
import type { Database } from '../../src/services/db.types'

interface LocalState {
  local: { endpoint: string; mail_url: string }
}

function readLocal(): LocalState['local'] {
  const path = resolve(process.cwd(), 'amplify.local.json')
  try {
    return (JSON.parse(readFileSync(path, 'utf8')) as LocalState).local
  } catch {
    throw new Error('amplify.local.json not found: start the stack with `aws amplifygen3 local run`.')
  }
}

const local = readLocal()
export const BACKEND_URL = local.endpoint
const MAIL_URL = local.mail_url
const PUBLISHABLE_KEY = 'hpk_v1.local'
export const TEST_EMAIL_DOMAIN = 'pruebas.homesync.test'

export type Client = BackendClient<Database>

export interface TestUser {
  client: Client
  email: string
  userId: string
}

const created: TestUser[] = []

/** Service-role client (bypasses RLS). Local stack only: signs with placeholder credentials. */
export function serviceClient(): Client {
  return createClient<Database>(BACKEND_URL, {
    awsCredentialsProvider: async () => ({ accessKeyId: 'local', secretAccessKey: 'local' }),
  }) as unknown as Client
}

/** Anonymous client: the publishable key only. */
export function anonClient(): Client {
  return createClient<Database>(BACKEND_URL, PUBLISHABLE_KEY)
}

async function waitForCode(email: string, notBefore: number): Promise<string> {
  const query = encodeURIComponent(`to:"${email}"`)
  for (let i = 0; i < 50; i++) {
    const res = await fetch(`${MAIL_URL}/api/v1/search?query=${query}`)
    const body = (await res.json()) as { messages?: Array<{ Snippet: string; Created: string }> }
    const message = (body.messages ?? []).find((m) => Date.parse(m.Created) >= notBefore - 1000)
    const code = message?.Snippet.match(/\b(\d{6})\b/)?.[1]
    if (code) return code
    await new Promise((r) => setTimeout(r, 200))
  }
  throw new Error(`No sign-in code arrived in Mailpit for ${email}`)
}

/** Signs a brand-new user in with an emailed code (the account is created on first sign-in). */
export async function signInNewUser(label: string): Promise<TestUser> {
  const slug = label.normalize('NFD').replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'user'
  const email = `${slug}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@${TEST_EMAIL_DOMAIN}`
  const client = createClient<Database>(BACKEND_URL, PUBLISHABLE_KEY)
  const sentAt = Date.now()
  const sent = await client.auth.emailOtp.sendVerificationOtp({ email })
  if (sent.error) throw sent.error
  const otp = await waitForCode(email, sentAt)
  const signedIn = await client.auth.signIn.emailOtp({ email, otp })
  if (signedIn.error) throw signedIn.error
  const { data } = await client.auth.getSession()
  if (!data.session) throw new Error(`No session for ${email}`)
  const user = { client, email, userId: data.session.user.id }
  created.push(user)
  return user
}

/** Every test user leaves its household (the last one deletes it), then is deleted. */
export async function cleanup(): Promise<void> {
  const admin = createServerAdmin({ baseUrl: `${BACKEND_URL}/auth` })
  for (const user of created) {
    await user.client.rpc('leave_household').then(
      () => undefined,
      () => undefined,
    )
  }
  for (const user of created.splice(0)) {
    const { error } = await admin.deleteUser({ userId: user.userId })
    if (error) throw new Error(`Could not delete test user ${user.email}: ${error.message}`)
  }
}

/** The HS_* code an RPC raised, if any. */
export function hsCode(error: { message?: string } | null | undefined): string | null {
  return error?.message?.match(/HS_[A-Z_]+/)?.[0] ?? null
}
