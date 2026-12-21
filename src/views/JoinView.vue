<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import AppButton from '@/components/ui/AppButton.vue'
import FormField from '@/components/ui/FormField.vue'
import MemberAvatar from '@/components/ui/MemberAvatar.vue'
import { displayNameError, formatInviteCode, isValidInviteCode, normalizeInviteCode } from '@/domain/invite'
import type { InvitePreview } from '@/services/households'
import { useHouseholdStore } from '@/stores/household'
import { useToastStore } from '@/stores/toast'

const route = useRoute()
const router = useRouter()
const households = useHouseholdStore()
const toasts = useToastStore()
const { hasHousehold } = storeToRefs(households)

const routeCode = computed(() => normalizeInviteCode(String(route.params.code ?? '')))

const preview = ref<InvitePreview | null>(null)
const loading = ref(false)
const loadError = ref('')

const displayName = ref('')
const nameError = ref('')
const joinError = ref('')
const joining = ref(false)

const typedCode = ref('')
const codeError = ref('')

async function loadPreview(code: string) {
  preview.value = null
  loadError.value = ''
  joinError.value = ''
  codeError.value = ''
  if (!code) return
  typedCode.value = formatInviteCode(code)
  if (!isValidInviteCode(code)) {
    codeError.value = 'Ese código no existe. Revisa que esté bien escrito.'
    return
  }
  loading.value = true
  const result = await households.preview(code)
  loading.value = false
  if (!result.ok) {
    loadError.value = result.message
    return
  }
  preview.value = result.data
  if (result.data.status === 'not_found') codeError.value = 'Ese código no existe. Revisa que esté bien escrito.'
}

watch(routeCode, loadPreview, { immediate: true })

const status = computed(() => preview.value?.status)
const showInviteCard = computed(
  () => loading.value || !!loadError.value || status.value === 'ok' || status.value === 'already_member' || status.value === 'other_household',
)

async function joinHouse() {
  nameError.value = displayNameError(displayName.value)
  joinError.value = ''
  if (nameError.value || !preview.value) return
  joining.value = true
  const result = await households.join(routeCode.value, displayName.value)
  joining.value = false
  if (!result.ok) {
    joinError.value = result.message
    return
  }
  toasts.show({ message: `Ya eres parte de ${preview.value.householdName}.` })
  await router.replace({ name: 'today' })
}

async function searchCode() {
  const code = normalizeInviteCode(typedCode.value)
  if (!isValidInviteCode(code)) {
    codeError.value = 'El código tiene 6 letras y números, por ejemplo K7P-42Q.'
    return
  }
  if (code === routeCode.value) await loadPreview(code)
  else await router.push({ name: 'join', params: { code } })
}
</script>

<template>
  <div class="join">
    <div class="join__inner" :class="{ 'join__inner--single': !showInviteCard }">
      <section v-if="showInviteCard" class="join__card" aria-live="polite">
        <p v-if="loading" class="join__muted" role="status">Buscando la invitación…</p>

        <template v-else-if="loadError">
          <h1 class="join__title">No pudimos abrir la invitación</h1>
          <p class="join__muted">{{ loadError }}</p>
          <AppButton variant="soft" @click="loadPreview(routeCode)">Intentar de nuevo</AppButton>
        </template>

        <template v-else-if="preview && status === 'ok'">
          <span class="join__eyebrow">TE INVITARON</span>
          <div class="join__avatars" aria-hidden="true">
            <MemberAvatar
              v-for="(m, i) in preview.memberInitials.slice(0, 4)"
              :key="i"
              :initial="m.initial"
              :color="m.color"
              :size="60"
              ring="var(--color-surface)"
            />
          </div>
          <h1 class="join__title">
            <span class="join__inviter">{{ preview.inviterName }}</span> te invitó a <br />{{ preview.householdName }}
          </h1>
          <p class="join__muted join__lead">
            Ahí verán juntos la lista del súper, las tareas y el cuidado de sus mascotas.
          </p>
          <form class="join__form" novalidate @submit.prevent="joinHouse">
            <FormField
              v-model="displayName"
              label="¿Cómo te llamamos?"
              hint="Así te verán los demás en la casa."
              autocomplete="given-name"
              :maxlength="40"
              required
              :error="nameError"
            />
            <p v-if="joinError" class="join__error" role="alert">{{ joinError }}</p>
            <AppButton type="submit" size="lg" block :loading="joining">Unirme a {{ preview.householdName }}</AppButton>
          </form>
        </template>

        <template v-else-if="preview && status === 'already_member'">
          <h1 class="join__title">Ya eres parte de {{ preview.householdName }}</h1>
          <p class="join__muted">Esta invitación es para tu propia casa.</p>
          <AppButton to="/hoy" size="lg" block>Ir a mi casa</AppButton>
        </template>

        <template v-else-if="preview && status === 'other_household'">
          <span class="join__eyebrow join__eyebrow--warn">YA ESTÁS EN OTRA CASA</span>
          <h1 class="join__title">Ya estás en {{ preview.currentHouseholdName }}</h1>
          <p class="join__muted">
            Para unirte a {{ preview.householdName }}, primero sal de tu casa actual desde Casa.
          </p>
          <AppButton to="/hoy" size="lg" block>Ir a mi casa</AppButton>
        </template>
      </section>

      <section class="join__side">
        <form class="join__code-card" novalidate @submit.prevent="searchCode">
          <component :is="showInviteCard ? 'h2' : 'h1'" class="join__code-title">¿Te mandaron un código?</component>
          <div class="join__code-field">
            <FormField
              v-model="typedCode"
              label="Escribe el código de 6 letras y números"
              autocomplete="off"
              :maxlength="9"
              :error="codeError"
            />
          </div>
          <AppButton type="submit" variant="soft" size="lg" block :loading="loading">Buscar la casa</AppButton>
        </form>

        <div v-if="status === 'expired'" class="join__expired" role="status">
          <h2>Esta invitación ya venció</h2>
          <p>Pídele a quien te invitó un enlace nuevo. Los enlaces sirven durante 7 días.</p>
        </div>

        <p v-if="!hasHousehold" class="join__create">
          ¿Nadie te ha invitado todavía? <RouterLink to="/crear-casa">Crea tu casa</RouterLink>
        </p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.join {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  min-height: 100dvh;
  padding: 40px 16px;
}

.join__inner {
  display: flex;
  flex-wrap: wrap;
  align-items: stretch;
  gap: 24px;
  width: 100%;
  max-width: 980px;
}

.join__inner--single {
  max-width: 480px;
}

.join__card {
  display: flex;
  flex: 1 1 380px;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  padding: 32px;
  border-radius: var(--radius-3xl);
  background: var(--color-surface);
  box-shadow: 0 1px 2px rgba(58, 38, 92, 0.06), 0 12px 36px rgba(58, 38, 92, 0.09);
  text-align: center;
}

.join__eyebrow {
  font-size: var(--text-xs);
  font-weight: 900;
  letter-spacing: 0.06em;
  color: var(--color-primary);
}

.join__eyebrow--warn {
  color: var(--status-warn-ink);
}

.join__avatars {
  display: flex;
}

.join__avatars > * + * {
  margin-left: -12px;
}

.join__title {
  font-size: 1.875rem;
  line-height: 1.2;
}

.join__inviter {
  color: var(--color-primary);
}

.join__muted {
  color: var(--color-ink-muted);
}

.join__lead {
  max-width: 340px;
}

.join__form {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  margin-top: 6px;
  text-align: left;
}

.join__error {
  font-weight: 800;
  color: var(--status-late-ink);
}

.join__side {
  display: flex;
  flex: 1 1 320px;
  flex-direction: column;
  gap: 16px;
}

.join__code-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 24px;
  border-radius: var(--radius-2xl);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
}

.join__code-title {
  font-size: var(--text-lg);
}

.join__code-field :deep(label) {
  font-size: 0.9375rem;
  font-weight: 800;
  color: var(--color-ink-muted);
}

.join__code-field :deep(input) {
  font-size: 1.25rem;
  font-weight: 900;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.join__expired {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 22px 24px;
  border-radius: var(--radius-2xl);
  background: var(--status-warn-bg);
  color: var(--status-warn-ink);
}

.join__expired h2 {
  font-size: var(--text-lg);
}

.join__create {
  text-align: center;
  color: var(--color-ink-muted);
}

@media (max-width: 719px) {
  .join {
    align-items: flex-start;
    padding: 16px 12px 32px;
  }

  .join__card {
    padding: 24px 20px;
  }

  .join__title {
    font-size: 1.625rem;
  }
}
</style>
