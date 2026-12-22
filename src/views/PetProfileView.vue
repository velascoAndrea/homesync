<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { ChevronLeft, Phone, SearchX, TriangleAlert } from 'lucide-vue-next'
import PetIcon from '@/components/care/PetIcon.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppDialog from '@/components/ui/AppDialog.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import FormField from '@/components/ui/FormField.vue'
import { petTint } from '@/app/petColors'
import { formatDayMonth, localISODate } from '@/domain/format'
import { ageLabel, birthLabel, kindLabel, parseWeight, telHref, weightLabel } from '@/domain/pets'
import { useCareStore } from '@/stores/care'
import { useToastStore } from '@/stores/toast'

const route = useRoute()
const care = useCareStore()
const toasts = useToastStore()
const { today, status } = storeToRefs(care)

care.load()

const pet = computed(() => care.petById(String(route.params.id)))
const tint = computed(() => petTint(pet.value?.color))
const female = computed(() => pet.value?.sex === 'female')

const rows = computed(() => {
  const p = pet.value
  if (!p) return []
  const none = 'Sin anotar'
  return [
    { label: 'Tipo', value: kindLabel(p.kind, p.sex === 'female' ? null : p.sex) },
    { label: 'Raza', value: p.breed || none },
    { label: 'Sexo', value: p.sex === 'female' ? 'Hembra' : p.sex === 'male' ? 'Macho' : none },
    {
      label: 'Edad',
      value: ageLabel(p.birthDate, p.birthDateApprox, today.value) ?? none,
      extra: birthLabel(p.birthDate, p.birthDateApprox),
    },
    {
      label: female.value ? 'Esterilizada' : 'Esterilizado',
      value: p.sterilized === true ? 'Sí' : p.sterilized === false ? 'No' : none,
    },
  ]
})

const weights = computed(() => (pet.value ? care.weightsFor(pet.value.id) : []))
const latest = computed(() => weights.value[0] ?? null)
const callHref = computed(() => (pet.value?.vetPhone ? telHref(pet.value.vetPhone) : null))

function weightMeta(recordedAt: string, recordedBy: string) {
  return `${formatDayMonth(localISODate(new Date(recordedAt), care.timeZone))} · lo anotó ${care.personName(recordedBy)}`
}

// Update weight ---------------------------------------------------------------------
const UNITS = ['kg', 'lb'] as const
const weightOpen = ref(false)
const weightValue = ref('')
const weightUnit = ref<'kg' | 'lb'>('kg')
const weightError = ref('')
const savingWeight = ref(false)

function openWeight() {
  weightValue.value = ''
  weightUnit.value = latest.value?.unit ?? 'kg'
  weightError.value = ''
  weightOpen.value = true
}

async function saveWeight() {
  const value = parseWeight(weightValue.value)
  if (value === null || !pet.value) {
    weightError.value = 'Escribe solo el número, por ejemplo 12.5.'
    return
  }
  savingWeight.value = true
  const result = await care.addWeight(pet.value.id, value, weightUnit.value)
  savingWeight.value = false
  if (!result.ok) {
    weightError.value = result.message
    return
  }
  weightOpen.value = false
  toasts.show({ message: `Anotamos ${weightLabel(value, weightUnit.value)}.` })
}
</script>

<template>
  <p v-if="!pet && status !== 'ready'" class="muted" role="status">Cargando…</p>

  <AppCard v-else-if="!pet" as="section" padding="none">
    <EmptyState :icon="SearchX" tone="neutral" heading-level="h1" title="No encontramos esta mascota">
      <template #action><AppButton to="/mascotas">Ver mascotas</AppButton></template>
    </EmptyState>
  </AppCard>

  <template v-else>
    <div class="top">
      <RouterLink :to="`/mascotas/${pet.id}`" class="back"><ChevronLeft :size="20" aria-hidden="true" />{{ pet.name }}</RouterLink>
      <AppButton :to="`/mascotas/${pet.id}/editar`" variant="soft">Editar perfil</AppButton>
    </div>

    <div class="profile">
      <AppCard as="section" padding="none" class="identity" aria-labelledby="pet-name">
        <div class="identity__hero" :style="{ background: tint.bg }">
          <span class="identity__photo"><PetIcon :kind="pet.kind" :color="pet.color" :size="72" /></span>
          <h1 id="pet-name" :style="{ color: tint.strong }">{{ pet.name }}</h1>
        </div>
        <dl class="facts">
          <div v-for="row in rows" :key="row.label" class="facts__row">
            <dt>{{ row.label }}</dt>
            <dd>
              {{ row.value }}
              <span v-if="row.extra" class="facts__extra">{{ row.extra }}</span>
            </dd>
          </div>
        </dl>
      </AppCard>

      <div class="cards">
        <AppCard as="section" padding="md" class="card weight" aria-labelledby="weight-title">
          <h2 id="weight-title" class="card__title">Peso</h2>
          <template v-if="latest">
            <p class="weight__value">
              <span class="weight__number">{{ weightLabel(latest.value, latest.unit).split(' ')[0] }}</span>
              <span class="weight__unit">{{ latest.unit }}</span>
            </p>
            <span class="muted weight__meta">{{ weightMeta(latest.recordedAt, latest.recordedBy) }}</span>
            <ul v-if="weights.length > 1" class="weight__history">
              <li v-for="w in weights.slice(1, 4)" :key="w.id">
                <span class="muted">{{ formatDayMonth(localISODate(new Date(w.recordedAt), care.timeZone)) }}</span>
                <span class="weight__past">{{ weightLabel(w.value, w.unit) }} · {{ care.personName(w.recordedBy) }}</span>
              </li>
            </ul>
          </template>
          <p v-else class="muted">Todavía no hay peso anotado.</p>
          <AppButton @click="openWeight">{{ latest ? 'Actualizar peso' : 'Anotar peso' }}</AppButton>
        </AppCard>

        <section v-if="pet.specialCare" class="card special" aria-labelledby="special-title">
          <h2 id="special-title" class="special__title"><TriangleAlert :size="20" aria-hidden="true" />Cuidados especiales</h2>
          <p class="special__text">{{ pet.specialCare }}</p>
        </section>

        <AppCard as="section" padding="md" class="card" aria-labelledby="vet-title">
          <h2 id="vet-title" class="card__title">Veterinario</h2>
          <template v-if="pet.vetName || pet.vetPhone">
            <span v-if="pet.vetName" class="vet__name">{{ pet.vetName }}</span>
            <span v-if="pet.vetPhone" class="muted vet__phone">{{ pet.vetPhone }}</span>
            <a v-if="callHref" :href="callHref" class="vet__call">
              <Phone :size="20" aria-hidden="true" />Llamar<span class="visually-hidden"> a {{ pet.vetName || 'el veterinario' }}</span>
            </a>
          </template>
          <p v-else class="muted">Sin anotar. <RouterLink :to="`/mascotas/${pet.id}/editar`">Agregar veterinario</RouterLink></p>
        </AppCard>

        <AppCard v-if="pet.notes" as="section" padding="md" class="card" aria-labelledby="notes-title">
          <h2 id="notes-title" class="card__title">Notas</h2>
          <p class="notes">{{ pet.notes }}</p>
        </AppCard>
      </div>
    </div>

    <p class="disclaimer">
      Estos datos son para tenerlos a mano en el veterinario o cuando alguien más cuide a {{ pet.name }}.
      <strong>HomeSync no los usa para calcular medicinas.</strong>
    </p>

    <AppDialog v-model:open="weightOpen" :title="`Peso de ${pet.name}`">
      <form id="weight-form" class="weight-form" novalidate @submit.prevent="saveWeight">
        <FormField v-model="weightValue" label="Peso" inputmode="decimal" autocomplete="off" required :error="weightError" />
        <fieldset class="unit">
          <legend class="visually-hidden">Unidad</legend>
          <label v-for="u in UNITS" :key="u" class="unit__option">
            <input v-model="weightUnit" type="radio" name="unit" :value="u" />
            <span>{{ u }}</span>
          </label>
        </fieldset>
      </form>
      <template #actions>
        <AppButton variant="ghost" @click="weightOpen = false">Cancelar</AppButton>
        <AppButton type="submit" form="weight-form" :loading="savingWeight">Guardar</AppButton>
      </template>
    </AppDialog>
  </template>
</template>

<style scoped>
.top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.back {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: var(--touch-min);
  color: var(--color-ink-soft);
  text-decoration: none;
}

.profile {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 20px;
}

.identity {
  flex: 1 1 360px;
  min-width: 0;
  border-radius: 26px;
}

.identity__hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 28px 24px 22px;
}

.identity__photo {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 132px;
  height: 132px;
  border-radius: 50%;
  background: var(--color-surface);
  box-shadow: 0 6px 18px rgba(138, 38, 114, 0.18);
}

.identity__hero h1 {
  font-size: var(--text-3xl);
}

.facts {
  margin: 0;
  padding: 8px 24px 16px;
}

.facts__row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid var(--color-divider);
}

.facts__row:last-child {
  border-bottom: none;
}

.facts dt {
  font-weight: 700;
  color: var(--color-ink-muted);
}

.facts dd {
  display: flex;
  flex-direction: column;
  margin: 0;
  font-weight: 800;
  text-align: right;
}

.facts__extra {
  font-size: var(--text-sm);
  font-weight: 700;
  color: var(--color-ink-muted);
}

.cards {
  display: grid;
  flex: 999 1 420px;
  grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr));
  align-items: start;
  gap: 20px;
  min-width: 0;
}

.card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  border-radius: var(--radius-xl);
}

.card__title {
  font-size: var(--text-md);
  color: var(--color-ink-muted);
}

.weight__value {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.weight__number {
  font-size: 2.5rem;
  font-weight: 900;
  line-height: 1;
}

.weight__unit {
  font-size: var(--text-lg);
  font-weight: 800;
  color: var(--color-ink-muted);
}

.weight__meta {
  font-size: var(--text-sm);
  font-weight: 700;
}

.weight__history {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 10px 0 0;
  border-top: 1px solid var(--color-divider);
  font-size: var(--text-sm);
  list-style: none;
}

.weight__history li {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}

.weight__past {
  font-weight: 800;
}

.special {
  padding: 20px;
  background: var(--status-warn-bg);
}

.special__title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--text-md);
  color: var(--status-warn-ink);
}

.special__text {
  font-size: 1.0625rem;
  font-weight: 700;
  color: #3d2600;
  white-space: pre-line;
}

.vet__name {
  font-size: var(--text-lg);
  font-weight: 900;
}

.vet__phone {
  font-weight: 700;
}

.vet__call {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 46px;
  border-radius: var(--radius-md);
  background: var(--status-done-bg);
  color: var(--status-done-ink);
  font-weight: 900;
  text-decoration: none;
}

.notes {
  white-space: pre-line;
}

.disclaimer {
  padding: 14px 16px;
  border-radius: var(--radius-lg);
  background: var(--color-surface-muted);
  color: var(--color-ink-soft);
  font-size: 0.9375rem;
}

.weight-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.unit {
  display: flex;
  gap: 8px;
  margin: 0;
  padding: 0;
  border: none;
}

.unit__option {
  position: relative;
}

.unit__option input {
  position: absolute;
  opacity: 0;
}

.unit__option span {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 64px;
  min-height: var(--touch-min);
  border: 1.5px solid var(--color-border);
  border-radius: var(--radius-pill);
  font-weight: 800;
}

.unit__option input:checked + span {
  border-color: var(--color-primary);
  background: var(--color-primary-soft);
  color: var(--color-primary-soft-ink);
}

.unit__option input:focus-visible + span {
  box-shadow: var(--focus-ring);
}
</style>
