import { createClient, type BackendClient } from '@aws-amplifygen3/backend-client-js'
import type { Database } from './db.types'

export type Backend = BackendClient<Database>

/**
 * The one Amplify Gen 3 client for the browser: auth + data API.
 *
 * `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` are injected by
 * `aws amplifygen3 local run` (dev) and by Amplify (deployed builds); vite.config.ts
 * inlines exactly these two names. The publishable key is safe in frontend code:
 * it only grants the `anon` role, and every table is protected by row-level security.
 *
 * It must be created when the app boots (on every page, including the root):
 * in token mode the backend returns from Google sign-in to the root page with a
 * one-time code that this client exchanges for the session.
 */
let client: Backend | null = null

export function isBackendConfigured(): boolean {
  return Boolean(import.meta.env.AMPLIFY_BACKEND_URL && import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY)
}

export function getBackend(): Backend {
  if (client) return client
  const url = import.meta.env.AMPLIFY_BACKEND_URL
  const key = import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
  if (!url || !key) {
    throw new Error(
      'Missing AMPLIFY_BACKEND_URL / AMPLIFY_BACKEND_PUBLISHABLE_KEY. Run the app with `aws amplifygen3 local run`.',
    )
  }
  client = createClient<Database>(url, key, {
    // Sign-in emails and auth error messages in Spanish.
    auth: { locale: 'es' },
  })
  return client
}
