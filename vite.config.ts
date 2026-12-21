import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

/**
 * Amplify Gen 3 sets these two variables for the dev server (`aws amplifygen3 local run`)
 * and for deployed builds. Only these names are inlined into the browser bundle:
 * the URL is public and the publishable key only grants the `anon` role.
 */
const AMPLIFY_PUBLIC_ENV = ['AMPLIFY_BACKEND_URL', 'AMPLIFY_BACKEND_PUBLISHABLE_KEY'] as const

/**
 * Local only: the Mailpit inbox where `local run` delivers sign-in emails,
 * read from amplify.local.json. Empty in builds, so it never ships.
 */
function localMailUrl(): string {
  try {
    const local = JSON.parse(readFileSync(new URL('./amplify.local.json', import.meta.url), 'utf8'))
    return typeof local?.local?.mail_url === 'string' ? local.local.mail_url : ''
  } catch {
    return ''
  }
}

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  const isDevServer = command === 'serve' && mode !== 'test'
  return {
    plugins: [vue(), ...(isDevServer ? [vueDevTools()] : [])],
    define: {
      ...Object.fromEntries(
        AMPLIFY_PUBLIC_ENV.map((name) => [`import.meta.env.${name}`, JSON.stringify(process.env[name] ?? '')]),
      ),
      'import.meta.env.LOCAL_MAIL_URL': JSON.stringify(isDevServer ? localMailUrl() : ''),
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  }
})
