import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'

/** Integration tests against the local Amplify Gen 3 stack (`aws amplifygen3 local run`). */
export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'node',
    include: ['tests/integration/**/*.spec.ts'],
    testTimeout: 60_000,
    hookTimeout: 60_000,
    fileParallelism: false,
  },
})
