<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { House } from 'lucide-vue-next'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import { formatLongDate, greeting } from '@/domain/format'
import { useHouseholdStore } from '@/stores/household'
import { useSessionStore } from '@/stores/session'

const { household, members } = storeToRefs(useHouseholdStore())
const { user } = storeToRefs(useSessionStore())

const now = new Date()
const today = formatLongDate(now)

/** The name this person uses in the house (Phase 2); never the email. */
const displayName = computed(() => {
  const me = members.value.find((m) => m.userId === user.value?.id)
  return me?.displayName ?? ''
})
const title = computed(() => (displayName.value ? `${greeting(now)}, ${displayName.value}!` : `${greeting(now)}!`))
</script>

<template>
  <section class="hero" aria-labelledby="today-title">
    <p class="hero__date">{{ today }}</p>
    <h1 id="today-title" class="hero__title">{{ title }}</h1>
  </section>

  <AppCard v-if="!household" as="section" padding="none">
    <EmptyState
      :icon="House"
      tone="hoy"
      title="Empieza con tu casa"
      text="Crea la casa para invitar a tu familia, o entra con la invitación que te mandaron."
    >
      <template #action>
        <AppButton to="/crear-casa" size="lg">Crear o unirme a una casa</AppButton>
      </template>
    </EmptyState>
  </AppCard>
</template>

<style scoped>
.hero {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 24px 28px;
  border-radius: var(--radius-3xl);
  background: var(--section-hoy-bg);
}

.hero__date {
  font-size: 0.9375rem;
  font-weight: 800;
  color: var(--section-hoy-ink);
}

.hero__title {
  font-size: var(--text-4xl);
  line-height: 1.1;
  color: var(--section-hoy-strong);
}

@media (max-width: 719px) {
  .hero {
    padding: 20px;
  }

  .hero__title {
    font-size: 1.75rem;
  }
}
</style>
