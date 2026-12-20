/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Backend URL from Amplify Gen 3 (inlined by vite.config.ts). */
  readonly AMPLIFY_BACKEND_URL: string
  /** Publishable key from Amplify Gen 3: grants only the `anon` role. */
  readonly AMPLIFY_BACKEND_PUBLISHABLE_KEY: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
