import '@fontsource/nunito/latin-400.css'
import '@fontsource/nunito/latin-600.css'
import '@fontsource/nunito/latin-700.css'
import '@fontsource/nunito/latin-800.css'
import '@fontsource/nunito/latin-900.css'
import './assets/styles/tokens.css'
import './assets/styles/base.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import { buildRouter } from './router'
import { createAmplifyAuth } from './services/auth'
import { createAmplifyCare } from './services/care'
import { createAmplifyHouseholds } from './services/households'
import { getBackend, isBackendConfigured } from './services/backend'
import { provideCare } from './stores/care'
import { provideHouseholds } from './stores/household'
import { provideAuth } from './stores/session'

// Create the backend client on boot: after Google sign-in the backend returns to
// this page with a one-time code that the client exchanges for the session.
if (isBackendConfigured()) getBackend()
provideAuth(createAmplifyAuth())
provideHouseholds(createAmplifyHouseholds())
provideCare(createAmplifyCare())

const app = createApp(App)
app.use(createPinia())
app.use(buildRouter())
app.mount('#app')
