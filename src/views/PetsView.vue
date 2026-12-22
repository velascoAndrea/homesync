<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { HeartHandshake, PawPrint, Plus } from 'lucide-vue-next'
import PetIcon from '@/components/care/PetIcon.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppDialog from '@/components/ui/AppDialog.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import StatusPill, { type PillTone } from '@/components/ui/StatusPill.vue'
import { petTint } from '@/app/petColors'
import { useLiveRefresh } from '@/composables/useLiveRefresh'
import { formatClock } from '@/domain/format'
import { petSubtitle, weightLabel } from '@/domain/pets'
import { useCareStore, type CareSchedule, type Pet } from '@/stores/care'

const router = useRouter()
const care = useCareStore()
const { pets, status, today } = storeToRefs(care)

useLiveRefresh(async () => {
  await care.load()
  await care.refreshToday()
})

function isIncomplete(pet: Pet) {
  return !pet.birthDate || !pet.vetName
}

/** "Próxima 8:00 p.m.", "Listas por hoy", "Hoy no toca" for one schedule. */
function scheduleToday(schedule: CareSchedule): { text: string; tone: PillTone } {
  const events = care.todayFor(schedule.petId).filter((e) => e.scheduleId === schedule.id)
  if (!events.length) return { text: 'Hoy no toca', tone: 'neutral' }
  const next = events.find((e) => e.status !== 'done')
  if (!next) return { text: schedule.kind === 'medicine' ? 'Listas por hoy' : 'Listo por hoy', tone: 'done' }
  const state = care.stateOf(next)
  return {
    text: state === 'unconfirmed' ? `Sin confirmar ${formatClock(next.localTime)}` : `Próxima ${formatClock(next.localTime)}`,
    tone: state === 'upcoming' ? 'warn' : 'late',
  }
}

const cards = computed(() =>
  pets.value.map((pet) => {
    const weight = care.latestWeight(pet.id)
    return {
      pet,
      subtitle: petSubtitle(pet, today.value),
      detail: weight ? weightLabel(weight.value, weight.unit) : isIncomplete(pet) ? 'Perfil sin completar' : '',
      schedules: care.activeSchedulesFor(pet.id).map((s) => ({ schedule: s, today: scheduleToday(s) })),
      incomplete: isIncomplete(pet),
    }
  }),
)

// "Agregar tratamiento": with several pets, ask for which one.
const choosing = ref(false)
function addTreatment() {
  const only = pets.value.length === 1 ? pets.value[0] : null
  if (only) router.push(`/mascotas/${only.id}/tratamiento/nuevo`)
  else choosing.value = true
}
function chooseFor(pet: Pet) {
  choosing.value = false
  router.push(`/mascotas/${pet.id}/tratamiento/nuevo`)
}
</script>

<template>
  <div class="pets__header">
    <div class="pets__title">
      <h1>Mascotas</h1>
      <p class="muted">Sus datos y sus medicinas, a la vista de toda la casa.</p>
    </div>
    <div v-if="pets.length" class="pets__actions">
      <AppButton to="/cuidador/nuevo" variant="secondary">
        <HeartHandshake :size="20" aria-hidden="true" />Dejar a alguien a cargo
      </AppButton>
      <AppButton @click="addTreatment"><Plus :size="20" aria-hidden="true" />Agregar tratamiento</AppButton>
    </div>
  </div>

  <p v-if="status === 'loading' && !pets.length" class="muted" role="status">Cargando…</p>

  <AppCard v-else-if="!pets.length" as="section" padding="none">
    <EmptyState
      :icon="PawPrint"
      tone="mascotas"
      title="¿Tienen mascotas?"
      text="Agrégalas para recordar sus medicinas y saber quién ya se las dio."
    >
      <template #action>
        <AppButton to="/mascotas/nueva">Agregar mascota</AppButton>
      </template>
    </EmptyState>
  </AppCard>

  <ul v-else class="pets__grid">
    <li v-for="card in cards" :key="card.pet.id">
      <RouterLink :to="`/mascotas/${card.pet.id}`" class="pet-card">
        <span class="pet-card__header" :style="{ background: petTint(card.pet.color).bg }">
          <PetIcon :kind="card.pet.kind" :color="card.pet.color" :size="72" />
          <span class="pet-card__text">
            <span class="pet-card__name" :style="{ color: petTint(card.pet.color).strong }">{{ card.pet.name }}</span>
            <span :style="{ color: petTint(card.pet.color).ink }">{{ card.subtitle }}</span>
            <span v-if="card.detail" :style="{ color: petTint(card.pet.color).ink }">{{ card.detail }}</span>
          </span>
        </span>
        <span class="pet-card__body">
          <span v-for="{ schedule, today: t } in card.schedules" :key="schedule.id" class="pet-card__line">
            <span class="pet-card__schedule">{{ schedule.name }}</span>
            <StatusPill :tone="t.tone">{{ t.text }}</StatusPill>
          </span>
          <span v-if="!card.schedules.length" class="muted pet-card__none">Sin medicinas activas</span>
          <span v-if="card.incomplete" class="pet-card__complete">Completar perfil ›</span>
        </span>
      </RouterLink>
    </li>
    <li>
      <RouterLink to="/mascotas/nueva" class="pet-add">
        <span class="pet-add__icon" aria-hidden="true"><Plus :size="26" /></span>
        <span class="pet-add__title">Agregar mascota</span>
        <span class="muted">Solo necesitas su nombre y qué es</span>
      </RouterLink>
    </li>
  </ul>

  <AppDialog v-model:open="choosing" title="¿Para quién es el tratamiento?">
    <ul class="choose">
      <li v-for="pet in pets" :key="pet.id">
        <button type="button" class="choose__pet" @click="chooseFor(pet)">
          <PetIcon :kind="pet.kind" :color="pet.color" />
          <span>{{ pet.name }}</span>
        </button>
      </li>
    </ul>
  </AppDialog>
</template>

<style scoped>
.pets__header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
}

.pets__title {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.pets__title h1 {
  font-size: var(--text-4xl);
  line-height: 1.1;
}

.pets__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.pets__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr));
  gap: 20px;
  align-items: start;
  margin: 0;
  padding: 0;
  list-style: none;
}

.pet-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 26px;
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
  color: var(--color-ink);
  text-decoration: none;
}

.pet-card:hover {
  color: var(--color-ink);
  box-shadow: var(--shadow-raised);
}

.pet-card__header {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 22px;
}

.pet-card__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 0.9375rem;
  font-weight: 700;
}

.pet-card__name {
  font-size: var(--text-2xl);
  font-weight: 900;
}

.pet-card__body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px 22px 20px;
}

.pet-card__line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.pet-card__schedule {
  font-weight: 800;
}

.pet-card__none {
  font-weight: 700;
}

.pet-card__complete {
  font-size: 0.9375rem;
  font-weight: 800;
  color: var(--color-primary);
}

.pet-add {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 200px;
  padding: 20px;
  border: 2.5px dashed var(--color-border-input);
  border-radius: 26px;
  color: var(--color-ink-soft);
  text-align: center;
  text-decoration: none;
}

.pet-add:hover {
  border-color: var(--color-primary);
  color: var(--color-ink);
}

.pet-add__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: var(--color-primary-soft);
  color: var(--color-primary);
}

.pet-add__title {
  font-size: 1.0625rem;
  font-weight: 900;
}

.choose {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.choose__pet {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 60px;
  padding: 6px 12px;
  border: 1.5px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface-muted);
  font-size: var(--text-lg);
  font-weight: 900;
  text-align: left;
}

.choose__pet:hover {
  border-color: var(--color-primary);
}

@media (max-width: 719px) {
  .pets__title h1 {
    font-size: 1.75rem;
  }
}
</style>
