<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { UserPlus } from 'lucide-vue-next'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import { formatLongDate, greeting } from '@/domain/format'
import { useHouseholdStore } from '@/stores/household'

const { household, me, isAlone } = storeToRefs(useHouseholdStore())

const now = new Date()
const timeZone = computed(() => household.value?.timeZone)
const today = computed(() => formatLongDate(now, timeZone.value))
const title = computed(() => {
  const hello = greeting(now, timeZone.value)
  return me.value ? `${hello}, ${me.value.displayName}!` : `${hello}!`
})
</script>

<template>
  <section class="hero" aria-labelledby="today-title">
    <p class="hero__date">{{ today }}</p>
    <h1 id="today-title" class="hero__title">{{ title }}</h1>
  </section>

  <AppCard v-if="isAlone" as="section" padding="none">
    <EmptyState :icon="UserPlus" tone="primary" title="HomeSync funciona mejor en equipo">
      <template #action>
        <AppButton to="/invitar">Invitar a alguien</AppButton>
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
