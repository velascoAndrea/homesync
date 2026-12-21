<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { House, Ticket } from 'lucide-vue-next'
import AppButton from '@/components/ui/AppButton.vue'
import FormField from '@/components/ui/FormField.vue'
import StepIndicator from '@/components/ui/StepIndicator.vue'
import { displayNameError, houseNameError } from '@/domain/invite'
import { useHouseholdStore } from '@/stores/household'
import { useSessionStore } from '@/stores/session'

const router = useRouter()
const households = useHouseholdStore()
const session = useSessionStore()

const houseName = ref('')
const displayName = ref('')
const houseError = ref('')
const nameError = ref('')
const formError = ref('')
const busy = ref(false)

async function focusHouseName() {
  await nextTick()
  document.getElementById('house-name')?.focus()
}

async function submit() {
  houseError.value = houseNameError(houseName.value)
  nameError.value = displayNameError(displayName.value)
  formError.value = ''
  if (houseError.value || nameError.value) return

  busy.value = true
  const result = await households.create(houseName.value, displayName.value)
  busy.value = false
  if (!result.ok) {
    formError.value = result.message
    return
  }
  await router.replace({ name: 'invite', query: { nuevo: '1' } })
}

async function useAnotherEmail() {
  await session.signOut()
  households.reset()
  await router.replace({ name: 'welcome' })
}
</script>

<template>
  <div class="onboarding">
    <div class="onboarding__inner">
      <div class="onboarding__top">
        <AppButton variant="ghost" @click="useAnotherEmail">Usar otro correo</AppButton>
        <StepIndicator :current="1" :total="2" />
      </div>

      <h1>¿Cómo quieres empezar?</h1>

      <div class="choices">
        <button type="button" class="choice choice--selected" aria-pressed="true" @click="focusHouseName">
          <span class="choice__icon choice__icon--hoy" aria-hidden="true"><House :size="26" /></span>
          <span class="choice__title">Crear una casa</span>
          <span class="choice__text">Soy la primera persona en usar HomeSync aquí.</span>
        </button>
        <RouterLink to="/unirse" class="choice">
          <span class="choice__icon choice__icon--tareas" aria-hidden="true"><Ticket :size="26" /></span>
          <span class="choice__title">Tengo una invitación</span>
          <span class="choice__text">Alguien de mi casa ya me mandó un enlace o un código.</span>
        </RouterLink>
      </div>

      <form class="onboarding__form" novalidate @submit.prevent="submit">
        <FormField
          id="house-name"
          v-model="houseName"
          label="¿Cómo se llama tu casa?"
          hint="Ej.: Casa López, Depa zona 10. Puedes cambiarlo después."
          autocomplete="off"
          :maxlength="60"
          required
          :error="houseError"
        />
        <FormField
          v-model="displayName"
          label="¿Cómo te llamamos?"
          hint="Así te verán los demás en la casa."
          autocomplete="given-name"
          :maxlength="40"
          required
          :error="nameError"
        />
        <p v-if="formError" class="onboarding__error" role="alert">{{ formError }}</p>
        <AppButton type="submit" size="lg" block :loading="busy">Crear mi casa</AppButton>
      </form>
    </div>
  </div>
</template>

<style scoped>
.onboarding {
  display: flex;
  justify-content: center;
  min-height: 100vh;
  min-height: 100dvh;
  padding: 40px 16px;
}

.onboarding__inner {
  display: flex;
  flex-direction: column;
  gap: 22px;
  width: 100%;
  max-width: 640px;
}

.onboarding__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.onboarding__inner h1 {
  font-size: var(--text-4xl);
}

.choices {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr));
  gap: 14px;
}

.choice {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 20px;
  border: 1.5px solid var(--color-border);
  border-radius: var(--radius-xl);
  background: var(--color-surface);
  color: var(--color-ink);
  text-align: left;
  text-decoration: none;
}

.choice:hover {
  border-color: var(--color-primary);
  color: var(--color-ink);
}

.choice--selected {
  border: 2.5px solid var(--color-primary);
  box-shadow: 0 8px 24px rgba(91, 69, 214, 0.15);
}

.choice__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: var(--radius-lg);
}

.choice__icon--hoy {
  background: var(--section-hoy-bg);
  color: var(--section-hoy-ink);
}

.choice__icon--tareas {
  background: var(--section-tareas-bg);
  color: var(--section-tareas-ink);
}

.choice__title {
  font-size: var(--text-lg);
  font-weight: 900;
}

.choice__text {
  font-size: 0.9375rem;
  font-weight: 400;
  line-height: 1.4;
  color: var(--color-ink-muted);
}

.onboarding__form {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 24px;
  border-radius: var(--radius-2xl);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
}

.onboarding__error {
  font-weight: 800;
  color: var(--status-late-ink);
}

@media (max-width: 719px) {
  .onboarding {
    padding: 20px 12px 32px;
  }

  .onboarding__inner h1 {
    font-size: 1.75rem;
  }

  .onboarding__form {
    padding: 20px;
  }
}
</style>
