<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { House } from 'lucide-vue-next'
import AppButton from '@/components/ui/AppButton.vue'
import FormField from '@/components/ui/FormField.vue'
import HouseIllustration from '@/components/illustrations/HouseIllustration.vue'
import { isPlausibleEmail, normalizeOtp } from '@/domain/authErrors'
import { safeNextPath } from '@/domain/navigation'
import { useSessionStore } from '@/stores/session'

const RESEND_COOLDOWN_S = 30

const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const { methods } = storeToRefs(session)

const step = ref<'email' | 'code'>('email')
const email = ref('')
const code = ref('')
const error = ref('')
const busy = ref(false)
const cooldown = ref(0)
const codeHeading = ref<HTMLElement | null>(null)
let cooldownTimer: ReturnType<typeof setInterval> | undefined

const nextPath = computed(() => safeNextPath(route.query.next))
/** Opened from an invite link: say why they need to sign in first. */
const fromInvite = computed(() => nextPath.value.startsWith('/unirse'))
/** Local dev only (empty in builds): where `local run` delivers the sign-in emails. */
const localMailUrl = import.meta.env.LOCAL_MAIL_URL

function startCooldown() {
  cooldown.value = RESEND_COOLDOWN_S
  clearInterval(cooldownTimer)
  cooldownTimer = setInterval(() => {
    cooldown.value -= 1
    if (cooldown.value <= 0) clearInterval(cooldownTimer)
  }, 1000)
}

onBeforeUnmount(() => clearInterval(cooldownTimer))

async function sendCode() {
  error.value = ''
  if (!isPlausibleEmail(email.value)) {
    error.value = 'Escribe tu correo completo, por ejemplo: tu@correo.com'
    return
  }
  busy.value = true
  const result = await session.sendEmailCode(email.value)
  busy.value = false
  if (!result.ok) {
    error.value = result.message
    return
  }
  step.value = 'code'
  code.value = ''
  startCooldown()
  await nextTick()
  codeHeading.value?.focus()
}

async function verify() {
  error.value = ''
  const otp = normalizeOtp(code.value)
  if (otp.length < 6) {
    error.value = 'El código tiene 6 números.'
    return
  }
  busy.value = true
  const result = await session.verifyEmailCode(email.value, otp)
  busy.value = false
  if (!result.ok) {
    error.value = result.message
    return
  }
  await router.replace(nextPath.value)
}

async function resend() {
  if (cooldown.value > 0) return
  await sendCode()
}

function useAnotherEmail() {
  step.value = 'email'
  error.value = ''
  code.value = ''
}

async function google() {
  error.value = ''
  busy.value = true
  const result = await session.signInWithGoogle(`${window.location.origin}${nextPath.value}`)
  if (!result.ok) {
    busy.value = false
    error.value = result.message
  }
}
</script>

<template>
  <div class="welcome">
    <div class="welcome__card">
      <div class="welcome__hero">
        <div class="welcome__brand">
          <span class="welcome__logo" aria-hidden="true"><House :size="24" :stroke-width="2.2" /></span>
          <span class="welcome__app">HomeSync</span>
        </div>
        <HouseIllustration />
        <p class="welcome__tagline">Todo lo de la casa, en un solo lugar para todos.</p>
      </div>

      <main class="welcome__panel">
        <template v-if="step === 'email'">
          <h1>¡Hola! Entremos a tu casa</h1>
          <p v-if="fromInvite" class="welcome__lead">
            Te invitaron a una casa. Entra con tu correo para unirte.
          </p>
          <p v-else class="welcome__lead">Súper, tareas y medicinas de tus mascotas, sin perder nada en el chat.</p>

          <template v-if="methods.google">
            <AppButton variant="secondary" size="lg" block :disabled="busy" @click="google">
              Seguir con Google
            </AppButton>
            <div class="welcome__divider" role="separator">o con tu correo</div>
          </template>

          <form class="welcome__form" novalidate @submit.prevent="sendCode">
            <FormField
              v-model="email"
              label="Correo electrónico"
              type="email"
              autocomplete="email"
              inputmode="email"
              placeholder="tu@correo.com"
              required
              :error="error"
            />
            <AppButton type="submit" size="lg" block :loading="busy">Mandarme un código para entrar</AppButton>
            <p class="welcome__note">Sin contraseñas: te llega un código de 6 números a tu correo.</p>
          </form>
        </template>

        <template v-else>
          <h1 ref="codeHeading" tabindex="-1">Revisa tu correo</h1>
          <p class="welcome__lead">
            Te mandamos un código de 6 números a <strong>{{ email }}</strong>. Vence en 5 minutos.
          </p>
          <p v-if="localMailUrl" class="welcome__dev-note">
            Estás probando en tu computadora: el correo no sale a internet. Ábrelo en
            <a :href="localMailUrl" target="_blank" rel="noopener">Mailpit, el buzón local</a>.
          </p>
          <form class="welcome__form" novalidate @submit.prevent="verify">
            <FormField
              v-model="code"
              label="Código"
              autocomplete="one-time-code"
              inputmode="numeric"
              :maxlength="12"
              required
              :error="error"
            />
            <AppButton type="submit" size="lg" block :loading="busy">Entrar</AppButton>
          </form>
          <div class="welcome__secondary">
            <AppButton variant="ghost" :disabled="cooldown > 0 || busy" @click="resend">
              {{ cooldown > 0 ? `Mandar otro código (en ${cooldown} s)` : 'Mandar otro código' }}
            </AppButton>
            <AppButton variant="ghost" :disabled="busy" @click="useAnotherEmail">Usar otro correo</AppButton>
          </div>
        </template>
      </main>
    </div>
  </div>
</template>

<style scoped>
.welcome {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  min-height: 100dvh;
  padding: 32px 16px;
}

.welcome__card {
  display: flex;
  flex-wrap: wrap;
  width: 100%;
  max-width: 1040px;
  overflow: hidden;
  border-radius: var(--radius-hero);
  background: var(--color-surface);
  box-shadow: var(--shadow-raised);
}

.welcome__hero {
  display: flex;
  flex: 1 1 360px;
  flex-direction: column;
  justify-content: space-between;
  gap: 24px;
  padding: 40px;
  background: var(--section-hoy-bg);
}

.welcome__brand {
  display: flex;
  align-items: center;
  gap: 10px;
}

.welcome__logo {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: var(--radius-md);
  background: var(--color-primary);
  color: var(--color-on-primary);
}

.welcome__app {
  font-size: 1.375rem;
  font-weight: 900;
  color: var(--section-hoy-strong);
}

.welcome__tagline {
  font-size: 1.25rem;
  font-weight: 800;
  line-height: 1.4;
  color: #4a3800;
}

.welcome__panel {
  display: flex;
  flex: 1 1 360px;
  flex-direction: column;
  justify-content: center;
  gap: 16px;
  padding: 48px 40px;
}

.welcome__panel h1:focus {
  outline: none;
}

.welcome__lead {
  margin-bottom: 8px;
  color: var(--color-ink-muted);
}

.welcome__divider {
  display: flex;
  align-items: center;
  gap: 12px;
  color: var(--color-ink-muted);
  font-size: var(--text-sm);
  font-weight: 700;
}

.welcome__divider::before,
.welcome__divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: #ece6f2;
}

.welcome__form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.welcome__note {
  font-size: var(--text-xs);
  color: var(--color-ink-muted);
  text-align: center;
}

.welcome__dev-note {
  padding: 12px 14px;
  border-radius: var(--radius-lg);
  background: var(--status-warn-bg);
  color: var(--status-warn-ink);
  font-size: var(--text-sm);
}

.welcome__dev-note a {
  color: inherit;
}

.welcome__secondary {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 4px;
}

@media (max-width: 719px) {
  .welcome {
    align-items: flex-start;
    padding: 16px 12px;
  }

  .welcome__hero {
    padding: 24px;
    gap: 16px;
  }

  .welcome__hero :deep(.house-illustration) {
    max-width: 240px;
  }

  .welcome__panel {
    padding: 28px 22px 32px;
  }
}
</style>
