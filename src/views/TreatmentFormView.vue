<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { ChevronLeft, Info, Plus, X } from 'lucide-vue-next'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import ChoiceChips from '@/components/ui/ChoiceChips.vue'
import FormField from '@/components/ui/FormField.vue'
import IconButton from '@/components/ui/IconButton.vue'
import TextAreaField from '@/components/ui/TextAreaField.vue'
import { scheduleErrors, scheduleSummary, type CareKind, type CareSlot } from '@/domain/care'
import { formatClock } from '@/domain/format'
import { useCareStore, type CareSchedule } from '@/stores/care'
import { useToastStore } from '@/stores/toast'

const route = useRoute()
const router = useRouter()
const care = useCareStore()
const toasts = useToastStore()
const { today, activePeople } = storeToRefs(care)

care.load()

const petId = computed(() => String(route.params.id))
const pet = computed(() => care.petById(petId.value))
const scheduleId = computed(() => (route.name === 'pet-edit-treatment' ? String(route.params.scheduleId) : null))
const editing = computed(() => (scheduleId.value ? care.scheduleById(scheduleId.value) : null))

const kind = ref<CareKind>('medicine')
const name = ref('')
const instructions = ref('')
const slots = ref<CareSlot[]>([{ time: '08:00', assignee: null }])
const daysMode = ref<'all' | 'some'>('all')
const days = ref<number[]>([1, 2, 3, 4, 5])
const untilMode = ref<'none' | 'date'>('none')
const endDate = ref('')
const notifyMode = ref<'all' | 'some'>('all')
const notify = ref<string[]>([])

const errors = ref<ReturnType<typeof scheduleErrors>>({})
const formError = ref('')
const saving = ref(false)

function fill(s: CareSchedule) {
  kind.value = s.kind
  name.value = s.name
  instructions.value = s.instructions ?? ''
  slots.value = s.slots.map((slot) => ({ ...slot }))
  daysMode.value = s.days ? 'some' : 'all'
  days.value = s.days ? [...s.days] : [1, 2, 3, 4, 5]
  untilMode.value = s.endDate ? 'date' : 'none'
  endDate.value = s.endDate ?? ''
  notifyMode.value = s.notifyAll ? 'all' : 'some'
  notify.value = [...s.notify]
}
watch(editing, (s) => s && fill(s), { immediate: true })

const KINDS = [
  { value: 'medicine' as CareKind, label: 'Medicina' },
  { value: 'care' as CareKind, label: 'Otro cuidado (paseo, comida…)' },
]
const DAYS_MODES = [
  { value: 'all' as const, label: 'Todos los días' },
  { value: 'some' as const, label: 'Algunos días' },
]
const UNTIL_MODES = [
  { value: 'none' as const, label: 'Sin fecha de fin' },
  { value: 'date' as const, label: 'Hasta una fecha' },
]
const NOTIFY_MODES = [
  { value: 'all' as const, label: 'A todos' },
  { value: 'some' as const, label: 'Elegir personas' },
]
// Monday first, as people read the week.
const WEEK = [
  { value: 1, short: 'L', label: 'lunes' },
  { value: 2, short: 'M', label: 'martes' },
  { value: 3, short: 'M', label: 'miércoles' },
  { value: 4, short: 'J', label: 'jueves' },
  { value: 5, short: 'V', label: 'viernes' },
  { value: 6, short: 'S', label: 'sábado' },
  { value: 0, short: 'D', label: 'domingo' },
]

function addSlot() {
  const used = new Set(slots.value.map((s) => s.time))
  const candidates = ['20:00', '12:00', '18:00', '07:00', '14:00', '22:00']
  slots.value = [...slots.value, { time: candidates.find((t) => !used.has(t)) ?? '09:00', assignee: null }]
}

function removeSlot(index: number) {
  slots.value = slots.value.filter((_, i) => i !== index)
}

const startDate = computed(() => editing.value?.startDate ?? today.value)
const input = computed(() => ({
  petId: petId.value,
  kind: kind.value,
  name: name.value,
  instructions: instructions.value,
  slots: [...slots.value].sort((a, b) => a.time.localeCompare(b.time)),
  days: daysMode.value === 'all' ? null : [...days.value].sort(),
  startDate: startDate.value,
  endDate: untilMode.value === 'date' && endDate.value ? endDate.value : null,
  notifyAll: notifyMode.value === 'all',
  notify: notifyMode.value === 'all' ? [] : notify.value,
}))

const summary = computed(() => {
  if (!input.value.slots.length || (input.value.days && !input.value.days.length)) return ''
  if (untilMode.value === 'date' && !endDate.value) return ''
  return scheduleSummary({
    ...input.value,
    notifyNames: activePeople.value.filter((p) => notify.value.includes(p.userId)).map((p) => care.personName(p.userId)),
  })
})

const isMedicine = computed(() => kind.value === 'medicine')

async function save() {
  errors.value = scheduleErrors(input.value)
  if (untilMode.value === 'date' && !endDate.value) errors.value = { ...errors.value, endDate: 'Elige la fecha de fin.' }
  formError.value = ''
  if (Object.keys(errors.value).length) return

  saving.value = true
  const result = await care.saveSchedule(input.value, scheduleId.value ?? undefined)
  saving.value = false
  if (!result.ok) {
    formError.value = result.message
    return
  }
  toasts.show({ message: scheduleId.value ? 'Guardamos los cambios.' : `Listo: «${result.data.name}» para ${pet.value?.name}.` })
  await router.replace(`/mascotas/${petId.value}`)
}
</script>

<template>
  <RouterLink :to="`/mascotas/${petId}`" class="back"><ChevronLeft :size="20" aria-hidden="true" />Cancelar</RouterLink>

  <div class="form-page">
    <div class="form-page__title">
      <span class="eyebrow">Para {{ pet?.name }}</span>
      <h1>{{ editing ? `Editar «${editing.name}»` : 'Nuevo tratamiento o cuidado' }}</h1>
      <ChoiceChips v-if="!editing" v-model="kind" legend="Tipo" hide-legend :options="KINDS" />
    </div>

    <AppCard as="form" padding="lg" class="treatment-form" novalidate @submit.prevent="save">
      <FormField
        v-model="name"
        :label="isMedicine ? 'Nombre de la medicina' : '¿Qué cuidado es?'"
        :placeholder="isMedicine ? '' : 'Ej.: Paseo, comida especial'"
        :maxlength="60"
        autocomplete="off"
        required
        :error="errors.name"
      />

      <TextAreaField
        v-model="instructions"
        label="Instrucciones"
        optional
        :rows="2"
        :maxlength="300"
        :hint="isMedicine ? 'Escríbelas tal como te las indicó tu veterinario.' : 'Ej.: media taza de su comida especial.'"
      />

      <fieldset class="slots">
        <legend class="slots__legend">
          ¿A qué hora?
          <span v-if="isMedicine" class="slots__hint">Tal como lo indicó el veterinario</span>
        </legend>
        <ul class="slots__list">
          <li v-for="(slot, i) in slots" :key="i" class="slot">
            <label class="slot__time">
              <span class="visually-hidden">Hora {{ i + 1 }}</span>
              <input v-model="slot.time" type="time" step="300" required />
            </label>
            <label class="slot__who">
              <span class="slot__who-label">¿Quién se encarga?</span>
              <select v-model="slot.assignee">
                <option :value="null">Cualquiera</option>
                <option v-for="p in activePeople" :key="p.userId" :value="p.userId">{{ care.personName(p.userId) }}</option>
              </select>
            </label>
            <IconButton
              v-if="slots.length > 1"
              :label="`Quitar ${slot.time ? formatClock(slot.time) : 'esta hora'}`"
              @click="removeSlot(i)"
            >
              <X :size="20" />
            </IconButton>
          </li>
        </ul>
        <p v-if="errors.slots" class="field-error" role="alert">{{ errors.slots }}</p>
        <AppButton v-if="slots.length < 8" variant="soft" class="slots__add" @click="addSlot">
          <Plus :size="18" aria-hidden="true" />Otra hora
        </AppButton>
      </fieldset>

      <div class="treatment-form__row">
        <div class="treatment-form__group">
          <ChoiceChips v-model="daysMode" legend="¿Qué días?" :options="DAYS_MODES" />
          <fieldset v-if="daysMode === 'some'" class="week">
            <legend class="visually-hidden">Días de la semana</legend>
            <label v-for="d in WEEK" :key="d.value" class="week__day">
              <input v-model="days" type="checkbox" :value="d.value" />
              <span><span aria-hidden="true">{{ d.short }}</span><span class="visually-hidden">{{ d.label }}</span></span>
            </label>
          </fieldset>
          <p v-if="errors.days" class="field-error" role="alert">{{ errors.days }}</p>
        </div>

        <div class="treatment-form__group">
          <ChoiceChips v-model="untilMode" legend="¿Hasta cuándo?" :options="UNTIL_MODES" />
          <FormField v-if="untilMode === 'date'" v-model="endDate" label="Último día" type="date" :error="errors.endDate" />
        </div>
      </div>

      <div class="treatment-form__group">
        <ChoiceChips v-model="notifyMode" legend="¿A quién avisamos?" :options="NOTIFY_MODES" />
        <fieldset v-if="notifyMode === 'some'" class="people">
          <legend class="visually-hidden">Personas</legend>
          <label v-for="p in activePeople" :key="p.userId" class="people__person">
            <input v-model="notify" type="checkbox" :value="p.userId" />
            <span>{{ care.personName(p.userId) }}</span>
          </label>
        </fieldset>
      </div>

      <p v-if="isMedicine" class="safety">
        <Info :size="20" aria-hidden="true" />
        HomeSync solo te recuerda lo que tú escribes. No recomienda medicinas ni dosis. Ante cualquier duda, consulta a
        tu veterinario.
      </p>

      <p v-if="summary" class="summary" aria-live="polite"><strong>Así quedará:</strong> {{ summary }}</p>
      <p v-if="editing" class="muted">Los cambios de horas y días aplican desde mañana.</p>
      <p v-if="formError" class="field-error" role="alert">{{ formError }}</p>

      <AppButton type="submit" size="lg" block :loading="saving">
        {{ isMedicine ? 'Guardar tratamiento' : 'Guardar cuidado' }}
      </AppButton>
    </AppCard>
  </div>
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

.form-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
  max-width: 760px;
}

.form-page__title {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.form-page__title h1 {
  font-size: var(--text-3xl);
}

.eyebrow {
  font-size: var(--text-sm);
  font-weight: 900;
  color: var(--section-mascotas-ink);
}

.treatment-form {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.treatment-form__row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr));
  gap: 22px;
}

.treatment-form__group {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.slots {
  margin: 0;
  padding: 0;
  border: none;
}

.slots__legend {
  margin-bottom: 10px;
  padding: 0;
  font-weight: 900;
}

.slots__hint {
  display: block;
  font-size: var(--text-sm);
  font-weight: 700;
  color: var(--color-ink-muted);
}

.slots__list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0 0 10px;
  padding: 0;
  list-style: none;
}

.slot {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 10px;
  padding: 10px 12px;
  border-radius: var(--radius-lg);
  background: var(--color-surface-muted);
}

.slot input,
.slot select {
  min-height: 46px;
  padding: 0 12px;
  border: 1.5px solid var(--color-border-input);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  font-weight: 800;
}

.slot__who {
  display: flex;
  flex: 1 1 180px;
  flex-direction: column;
  gap: 4px;
}

.slot__who-label {
  font-size: var(--text-xs);
  font-weight: 800;
  color: var(--color-ink-muted);
}

.slots__add {
  align-self: flex-start;
}

.week,
.people {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  border: none;
}

.week__day,
.people__person {
  position: relative;
}

.week__day input,
.people__person input {
  position: absolute;
  opacity: 0;
}

.week__day > span,
.people__person > span {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: var(--touch-min);
  min-height: var(--touch-min);
  padding: 0 12px;
  border: 1.5px solid var(--color-border);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  font-weight: 800;
  cursor: pointer;
}

.week__day input:checked + span,
.people__person input:checked + span {
  border: 2px solid var(--color-primary);
  background: var(--color-primary-soft);
  color: var(--color-primary-soft-ink);
  font-weight: 900;
}

.week__day input:focus-visible + span,
.people__person input:focus-visible + span {
  box-shadow: var(--focus-ring);
}

.safety {
  display: flex;
  gap: 10px;
  padding: 14px 16px;
  border-radius: var(--radius-lg);
  background: var(--status-warn-bg);
  color: var(--status-warn-ink);
  font-size: 0.9375rem;
  font-weight: 700;
}

.safety svg {
  flex: none;
  margin-top: 2px;
}

.summary {
  padding: 14px 16px;
  border-radius: var(--radius-lg);
  background: var(--status-info-bg);
  color: var(--status-info-ink);
}

.field-error {
  font-size: var(--text-sm);
  font-weight: 800;
  color: var(--status-late-ink);
}

@media (max-width: 719px) {
  .form-page__title h1 {
    font-size: 1.75rem;
  }
}
</style>
