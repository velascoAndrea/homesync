<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { ChevronLeft, ClipboardList, Pill, Plus, SearchX } from 'lucide-vue-next'
import CareEventRow from '@/components/care/CareEventRow.vue'
import ConfirmCareDialog from '@/components/care/ConfirmCareDialog.vue'
import PetIcon from '@/components/care/PetIcon.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppDialog from '@/components/ui/AppDialog.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import { petTint } from '@/app/petColors'
import { useLiveRefresh } from '@/composables/useLiveRefresh'
import { scheduleLine } from '@/domain/care'
import { addDays, formatClock, formatTime, formatWeekdayDay } from '@/domain/format'
import { petSubtitle, weightLabel } from '@/domain/pets'
import { useCareStore, type CareEvent, type CareSchedule } from '@/stores/care'
import { useToastStore } from '@/stores/toast'

const route = useRoute()
const care = useCareStore()
const toasts = useToastStore()
const { today, status } = storeToRefs(care)

const petId = computed(() => String(route.params.id))
const pet = computed(() => care.petById(petId.value))
const weight = computed(() => (pet.value ? care.latestWeight(pet.value.id) : null))
const subtitle = computed(() => {
  if (!pet.value) return ''
  const parts = [petSubtitle(pet.value, today.value)]
  if (weight.value) parts.push(weightLabel(weight.value.value, weight.value.unit))
  return parts.join(' · ')
})
const tint = computed(() => petTint(pet.value?.color))
const schedules = computed(() => (pet.value ? care.activeSchedulesFor(pet.value.id) : []))
const eventsFor = (schedule: CareSchedule) => care.todayFor(petId.value).filter((e) => e.scheduleId === schedule.id)

useLiveRefresh(async () => {
  await care.load()
  await care.refreshToday()
})

// History: past days, newest first ------------------------------------------------
const HISTORY_SHORT = 2
const history = ref<CareEvent[]>([])
const showAll = ref(false)

async function loadHistory() {
  if (!pet.value) return
  const result = await care.loadHistory(pet.value.id, 14)
  if (result.ok) history.value = result.data.filter((e) => e.localDate < today.value)
}
// History is past days only: reload when the pet loads or the day changes, not on every poll.
watch(() => [pet.value?.id, today.value], loadHistory, { immediate: true })

const historyDays = computed(() => {
  const days = new Map<string, CareEvent[]>()
  for (const event of history.value) days.set(event.localDate, [...(days.get(event.localDate) ?? []), event])
  const all = [...days.entries()]
  return showAll.value ? all : all.slice(0, HISTORY_SHORT)
})
const hasMoreHistory = computed(() => new Set(history.value.map((e) => e.localDate)).size > HISTORY_SHORT)

function dayHeading(day: string) {
  return day === addDays(today.value, -1) ? 'Ayer' : formatWeekdayDay(day)
}

function historyWho(event: CareEvent) {
  if (event.status !== 'done' || !event.doneAt) return 'Sin confirmar'
  return `${care.personName(event.doneBy)}, ${formatTime(new Date(event.doneAt), care.timeZone).replace(/ [ap]\.m\.$/, '')}`
}

// Confirm and end ------------------------------------------------------------------
const confirming = ref<CareEvent | null>(null)
const ending = ref<CareSchedule | null>(null)
const endOpen = ref(false)
const endBusy = ref(false)

function askEnd(schedule: CareSchedule) {
  ending.value = schedule
  endOpen.value = true
}

async function confirmEnd() {
  const schedule = ending.value
  if (!schedule) return
  endBusy.value = true
  const result = await care.endSchedule(schedule.id)
  endBusy.value = false
  endOpen.value = false
  toasts.show(
    result.ok ? { message: `Terminaste «${schedule.name}». El historial se guarda.` } : { message: result.message, tone: 'error' },
  )
}
</script>

<template>
  <RouterLink to="/mascotas" class="back"><ChevronLeft :size="20" aria-hidden="true" />Mascotas</RouterLink>

  <p v-if="!pet && status !== 'ready'" class="muted" role="status">Cargando…</p>

  <AppCard v-else-if="!pet" as="section" padding="none">
    <EmptyState :icon="SearchX" tone="neutral" heading-level="h1" title="No encontramos esta mascota">
      <template #action><AppButton to="/mascotas">Ver mascotas</AppButton></template>
    </EmptyState>
  </AppCard>

  <template v-else>
    <section class="pet-hero" :style="{ background: tint.bg }" aria-labelledby="pet-title">
      <PetIcon :kind="pet.kind" :color="pet.color" :size="72" />
      <div class="pet-hero__text">
        <h1 id="pet-title" :style="{ color: tint.strong }">{{ pet.name }}</h1>
        <span :style="{ color: tint.ink }">{{ subtitle }}</span>
      </div>
      <div class="pet-hero__actions">
        <AppButton :to="`/mascotas/${pet.id}/resumen-veterinario`" variant="secondary">
          Resumen para el veterinario
        </AppButton>
        <AppButton :to="`/mascotas/${pet.id}/perfil`" variant="secondary">Ver perfil</AppButton>
      </div>
    </section>

    <div class="pet-columns">
      <section class="care" aria-labelledby="care-title">
        <div class="care__header">
          <h2 id="care-title">Tratamientos y cuidados</h2>
          <AppButton :to="`/mascotas/${pet.id}/tratamiento/nuevo`" variant="soft">
            <Plus :size="20" aria-hidden="true" />Agregar
          </AppButton>
        </div>

        <AppCard v-if="!schedules.length" as="div" padding="none">
          <EmptyState :icon="Pill" tone="mascotas" heading-level="h3" :title="`${pet.name} no tiene medicinas activas`">
            <template #action>
              <AppButton :to="`/mascotas/${pet.id}/tratamiento/nuevo`">Agregar medicina</AppButton>
            </template>
          </EmptyState>
        </AppCard>

        <AppCard v-for="schedule in schedules" :key="schedule.id" as="article" padding="lg" class="treatment">
          <div class="treatment__title">
            <h3>{{ schedule.name }}</h3>
            <span class="muted">{{ scheduleLine(schedule) }}</span>
          </div>
          <div v-if="schedule.instructions" class="treatment__instructions">
            <span class="treatment__label">Instrucciones que anotó la casa</span>
            <span class="treatment__text">«{{ schedule.instructions }}»</span>
          </div>
          <ol v-if="eventsFor(schedule).length" class="treatment__events" :aria-label="`${schedule.name} hoy`">
            <CareEventRow
              v-for="event in eventsFor(schedule)"
              :key="event.id"
              :event="event"
              detailed
              @confirm="confirming = $event"
            />
          </ol>
          <p v-else class="muted">Hoy no toca ({{ schedule.slots.map((s) => formatClock(s.time)).join(', ') }}).</p>
          <div class="treatment__actions">
            <AppButton :to="`/mascotas/${pet.id}/tratamiento/${schedule.id}`" variant="ghost">Editar</AppButton>
            <AppButton variant="ghost" class="treatment__end" @click="askEnd(schedule)">Terminar tratamiento</AppButton>
          </div>
        </AppCard>
      </section>

      <AppCard as="aside" padding="lg" class="history" aria-labelledby="history-title">
        <h2 id="history-title" class="history__title">
          <ClipboardList :size="22" aria-hidden="true" />Historial
        </h2>
        <p v-if="!historyDays.length" class="muted">Todavía no hay días anteriores.</p>
        <section v-for="[day, events] in historyDays" :key="day" class="history__day">
          <h3 class="history__heading">{{ dayHeading(day) }}</h3>
          <ul class="history__list">
            <li v-for="event in events" :key="event.id" class="history__item">
              <span>{{ care.scheduleById(event.scheduleId)?.name }} {{ formatClock(event.localTime) }}</span>
              <span :class="event.status === 'done' ? 'history__who' : 'history__missing'">{{ historyWho(event) }}</span>
            </li>
          </ul>
        </section>
        <AppButton v-if="hasMoreHistory" variant="ghost" @click="showAll = !showAll">
          {{ showAll ? 'Ver menos' : 'Ver los últimos 14 días' }}
        </AppButton>
        <p class="history__note">«Sin confirmar» significa que nadie lo registró, no necesariamente que no se dio.</p>
      </AppCard>
    </div>
  </template>

  <ConfirmCareDialog v-model:event="confirming" />

  <AppDialog
    v-model:open="endOpen"
    :title="`¿Terminar «${ending?.name ?? ''}» de ${pet?.name ?? ''}?`"
    description="Ya no habrá recordatorios. El historial se guarda."
  >
    <template #actions>
      <AppButton variant="ghost" @click="endOpen = false">Cancelar</AppButton>
      <AppButton variant="danger" :loading="endBusy" @click="confirmEnd">Terminar</AppButton>
    </template>
  </AppDialog>
</template>

<style scoped>
.back {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  align-self: flex-start;
  min-height: var(--touch-min);
  color: var(--color-ink-soft);
  text-decoration: none;
}

.pet-hero {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  padding: 22px 24px;
  border-radius: var(--radius-3xl);
}

.pet-hero__text {
  display: flex;
  flex: 1 1 220px;
  flex-direction: column;
  gap: 2px;
  font-weight: 700;
}

.pet-hero__text h1 {
  font-size: var(--text-4xl);
}

.pet-hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.pet-columns {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 20px;
}

.care {
  display: flex;
  flex: 2 1 420px;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.care__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.treatment {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.treatment__title {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.treatment__title h3 {
  font-size: var(--text-xl);
}

.treatment__instructions {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 12px 14px;
  border-radius: var(--radius-lg);
  background: var(--color-surface-muted);
}

.treatment__label {
  font-size: var(--text-sm);
  font-weight: 700;
  color: var(--color-ink-muted);
}

.treatment__text {
  font-weight: 800;
}

.treatment__events {
  margin: 0;
  padding: 0;
  list-style: none;
}

.treatment__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-left: -12px;
}

.treatment__end {
  color: var(--status-late-ink);
}

.history {
  display: flex;
  flex: 1 1 280px;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.history__title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--text-xl);
}

.history__heading {
  margin-bottom: 4px;
  font-size: var(--text-xs);
  font-weight: 900;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--color-ink-muted);
}

.history__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.history__item {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 0;
  font-size: 0.9375rem;
  font-weight: 700;
}

.history__who {
  color: var(--status-done-ink);
  font-weight: 800;
  white-space: nowrap;
}

.history__missing {
  color: var(--status-late-ink);
  font-weight: 800;
  white-space: nowrap;
}

.history__note {
  font-size: var(--text-sm);
  color: var(--color-ink-muted);
}

@media (max-width: 719px) {
  .pet-hero__text h1 {
    font-size: 1.75rem;
  }
}
</style>
