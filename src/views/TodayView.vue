<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { storeToRefs } from 'pinia'
import { HeartHandshake, PawPrint, Sparkles, UserPlus } from 'lucide-vue-next'
import ConfirmCareDialog from '@/components/care/ConfirmCareDialog.vue'
import CareEventRow from '@/components/care/CareEventRow.vue'
import PetIcon from '@/components/care/PetIcon.vue'
import HomeSunIllustration from '@/components/illustrations/HomeSunIllustration.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import { petTint } from '@/app/petColors'
import { useLiveRefresh } from '@/composables/useLiveRefresh'
import { progressLabel, todaySummary } from '@/domain/care'
import { formatLongDate, greeting } from '@/domain/format'
import { useCareStore, type CareEvent } from '@/stores/care'
import { useHouseholdStore } from '@/stores/household'

const households = useHouseholdStore()
const care = useCareStore()
const { me, isAlone } = storeToRefs(households)
const { pets, now, status } = storeToRefs(care)

useLiveRefresh(async () => {
  await care.load()
  await care.refreshToday()
})

const timeZone = computed(() => care.timeZone)
const today = computed(() => formatLongDate(now.value, timeZone.value))
const title = computed(() => {
  const hello = greeting(now.value, timeZone.value)
  return me.value ? `${hello}, ${me.value.displayName}!` : `${hello}!`
})

const petDays = computed(() =>
  pets.value.map((pet) => {
    const events = care.todayFor(pet.id)
    return { pet, events, states: events.map((e) => care.stateOf(e)) }
  }),
)

const summary = computed(() =>
  todaySummary(
    petDays.value.map(({ pet, events, states }) => ({
      name: pet.name,
      items: events.map((e, i) => ({
        name: care.scheduleById(e.scheduleId)?.name ?? '',
        time: e.localTime,
        state: states[i]!,
      })),
    })),
  ),
)

const confirming = ref<CareEvent | null>(null)
</script>

<template>
  <section class="hero" aria-labelledby="today-title">
    <div class="hero__text">
      <p class="hero__date">{{ today }}</p>
      <h1 id="today-title" class="hero__title">{{ title }}</h1>
      <p v-if="summary" class="hero__summary">
        <Sparkles :size="20" aria-hidden="true" class="hero__summary-icon" />
        <span><strong>Tu resumen:</strong> {{ summary }}</span>
      </p>
    </div>
    <HomeSunIllustration class="hero__art" />
  </section>

  <AppCard v-if="isAlone" as="section" padding="none">
    <EmptyState :icon="UserPlus" tone="primary" title="HomeSync funciona mejor en equipo">
      <template #action>
        <AppButton to="/invitar">Invitar a alguien</AppButton>
      </template>
    </EmptyState>
  </AppCard>

  <section class="pets" aria-labelledby="pets-title">
    <div class="pets__header">
      <h2 id="pets-title">Tus mascotas hoy</h2>
      <AppButton v-if="pets.length" to="/cuidador/nuevo" variant="secondary">
        <HeartHandshake :size="20" aria-hidden="true" />Dejar a alguien a cargo
      </AppButton>
    </div>

    <p v-if="status === 'loading' && !pets.length" class="pets__loading" role="status">Cargando…</p>

    <AppCard v-else-if="!pets.length" as="div" padding="none">
      <EmptyState
        :icon="PawPrint"
        tone="mascotas"
        heading-level="h3"
        title="¿Tienen mascotas?"
        text="Agrégalas para recordar sus medicinas y saber quién ya se las dio."
      >
        <template #action>
          <AppButton to="/mascotas/nueva">Agregar mascota</AppButton>
        </template>
      </EmptyState>
    </AppCard>

    <div v-else class="pets__grid">
      <article v-for="{ pet, events, states } in petDays" :key="pet.id" class="pet-day">
        <RouterLink
          :to="`/mascotas/${pet.id}`"
          class="pet-day__header"
          :style="{ background: petTint(pet.color).bg }"
        >
          <PetIcon :kind="pet.kind" :color="pet.color" />
          <span class="pet-day__name" :style="{ color: petTint(pet.color).strong }">{{ pet.name }}</span>
          <span class="pet-day__progress" :style="{ color: petTint(pet.color).ink }">{{ progressLabel(states) }}</span>
        </RouterLink>
        <ol v-if="events.length" class="pet-day__list" :aria-label="`Lo de hoy para ${pet.name}`">
          <CareEventRow v-for="event in events" :key="event.id" :event="event" @confirm="confirming = $event" />
        </ol>
        <p v-else class="pet-day__empty">
          Nada programado hoy.
          <RouterLink :to="`/mascotas/${pet.id}/tratamiento/nuevo`">Agregar un cuidado</RouterLink>
        </p>
      </article>
    </div>
  </section>

  <ConfirmCareDialog v-model:event="confirming" />
</template>

<style scoped>
.hero {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 18px;
  padding: 24px 28px;
  border-radius: var(--radius-3xl);
  background: var(--section-hoy-bg);
}

.hero__text {
  display: flex;
  flex: 999 1 320px;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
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

.hero__summary {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 14px 16px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.7);
  color: #2b2540;
  line-height: 1.5;
}

.hero__summary-icon {
  flex: none;
  margin-top: 2px;
  color: var(--color-primary);
}

.pets {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.pets__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.pets__loading {
  color: var(--color-ink-muted);
  font-weight: 800;
}

.pets__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr));
  gap: 20px;
  align-items: start;
}

.pet-day {
  overflow: hidden;
  border-radius: var(--radius-2xl);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
}

.pet-day__header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 20px;
  text-decoration: none;
}

.pet-day__name {
  flex: 1;
  font-size: var(--text-xl);
  font-weight: 900;
}

.pet-day__progress {
  font-size: var(--text-sm);
  font-weight: 900;
}

.pet-day__list {
  margin: 0;
  padding: 8px 20px 12px;
  list-style: none;
}

.pet-day__empty {
  padding: 16px 20px 20px;
  color: var(--color-ink-muted);
}

@media (max-width: 719px) {
  .hero {
    padding: 20px;
  }

  .hero__title {
    font-size: 1.75rem;
  }

  .hero__art {
    display: none;
  }
}
</style>
