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

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => ({
  plugins: [vue(), ...(command === 'serve' && mode !== 'test' ? [vueDevTools()] : [])],
  define: Object.fromEntries(
    AMPLIFY_PUBLIC_ENV.map((name) => [`import.meta.env.${name}`, JSON.stringify(process.env[name] ?? '')]),
  ),
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
}))
