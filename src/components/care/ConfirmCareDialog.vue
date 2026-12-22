<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { CircleCheck, Pill } from 'lucide-vue-next'
import AppButton from '@/components/ui/AppButton.vue'
import AppDialog from '@/components/ui/AppDialog.vue'
import { alreadyDoneText } from '@/domain/care'
import { formatClock, formatTime } from '@/domain/format'
import { useCareStore, type CareEvent } from '@/stores/care'
import { useToastStore } from '@/stores/toast'

/**
 * "¿Ya le diste la medicina a Luna?" (design 10). One tap confirms; the server
 * decides who was first. If someone already did it, says who and when.
 */
const event = defineModel<CareEvent | null>('event', { default: null })

const care = useCareStore()
const toasts = useToastStore()

const QUICK_NOTES = ['Comió bien', 'Comió poco']

const mode = ref<'confirm' | 'already'>('confirm')
const alreadyText = ref('')
const note = ref('')
const quickNote = ref<string | null>(null)
const writing = ref(false)
const busy = ref(false)
const error = ref('')

const open = computed({
  get: () => event.value !== null,
  set: (value) => {
    if (!value) event.value = null
  },
})

watch(event, (value) => {
  if (!value) return
  mode.value = 'confirm'
  note.value = ''
  quickNote.value = null
  writing.value = false
  error.value = ''
})

const schedule = computed(() => (event.value ? care.scheduleById(event.value.scheduleId) : null))
const pet = computed(() => (event.value ? care.petById(event.value.petId) : null))
const isMedicine = computed(() => schedule.value?.kind !== 'care')

const title = computed(() => {
  if (mode.value === 'already') return alreadyText.value
  const petName = pet.value?.name ?? ''
  return isMedicine.value
    ? `¿Ya le diste la medicina a ${petName}?`
    : `¿Ya está «${schedule.value?.name ?? ''}» de ${petName}?`
})

function toggleQuick(text: string) {
  quickNote.value = quickNote.value === text ? null : text
}

const finalNote = computed(() => [quickNote.value, writing.value ? note.value.trim() : ''].filter(Boolean).join('. ') || null)

async function confirm() {
  const current = event.value
  if (!current) return
  busy.value = true
  error.value = ''
  const result = await care.confirm(current, finalNote.value)
  busy.value = false
  if (!result.ok) {
    error.value = result.message
    return
  }
  const outcome = result.data
  if (outcome.outcome === 'already_done') {
    alreadyText.value = alreadyDoneText({
      kind: isMedicine.value ? 'medicine' : 'care',
      doneByName: outcome.doneByName,
      doneAt: outcome.doneAt,
      isMe: outcome.doneBy === care.myUserId,
      timeZone: care.timeZone,
    })
    mode.value = 'already'
    return
  }
  event.value = null
  const time = formatTime(new Date(outcome.doneAt), care.timeZone)
  toasts.show({
    message: isMedicine.value ? `Registrado: la diste a las ${time}` : `Registrado: lo hiciste a las ${time}`,
    undo: async () => {
      const undone = await care.undo(current)
      if (!undone.ok) toasts.show({ message: undone.message, tone: 'error' })
    },
  })
}
</script>

<template>
  <AppDialog v-model:open="open" :title="title">
    <template v-if="mode === 'confirm' && event">
      <div class="dose">
        <span class="dose__what">
          <Pill v-if="isMedicine" :size="18" aria-hidden="true" />
          {{ schedule?.name }} · {{ formatClock(event.localTime) }}
        </span>
        <template v-if="schedule?.instructions">
          <span class="dose__label">Instrucciones que anotó la casa</span>
          <span class="dose__instructions">«{{ schedule.instructions }}»</span>
        </template>
      </div>

      <fieldset class="notes">
        <legend class="notes__legend">
          ¿Algo que los demás deban saber? <span class="notes__optional">(opcional)</span>
        </legend>
        <div class="notes__chips">
          <button
            v-for="text in QUICK_NOTES"
            :key="text"
            type="button"
            class="chip"
            :aria-pressed="quickNote === text"
            @click="toggleQuick(text)"
          >
            {{ text }}
          </button>
          <button type="button" class="chip" :aria-pressed="writing" @click="writing = !writing">Escribir nota</button>
        </div>
        <label v-if="writing" class="notes__field">
          <span class="visually-hidden">Nota</span>
          <textarea v-model="note" rows="2" maxlength="180" placeholder="Ej.: se la di con su comida" />
        </label>
      </fieldset>

      <p class="dose__help">
        Quedará registrado con tu nombre y la hora. Los demás lo verán al momento para que no la den otra vez.
      </p>
      <p v-if="error" class="dose__error" role="alert">{{ error }}</p>
    </template>

    <template v-else-if="mode === 'already'">
      <p class="already">
        <CircleCheck :size="22" aria-hidden="true" />
        {{ isMedicine ? 'No hace falta darla otra vez.' : 'No hace falta hacerlo otra vez.' }}
      </p>
    </template>

    <template #actions>
      <template v-if="mode === 'confirm'">
        <AppButton variant="ghost" @click="open = false">Cancelar</AppButton>
        <AppButton :loading="busy" @click="confirm">
          <CircleCheck :size="20" aria-hidden="true" />
          {{ isMedicine ? 'Sí, ya se la di' : 'Sí, ya está' }}
        </AppButton>
      </template>
      <AppButton v-else @click="open = false">Entendido</AppButton>
    </template>
  </AppDialog>
</template>

<style scoped>
.dose {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 14px 16px;
  border-radius: var(--radius-lg);
  background: var(--color-surface-muted);
}

.dose__what {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 900;
}

.dose__label {
  margin-top: 6px;
  font-size: var(--text-sm);
  font-weight: 700;
  color: var(--color-ink-muted);
}

.dose__instructions {
  font-weight: 800;
}

.notes {
  margin: 0;
  padding: 0;
  border: none;
}

.notes__legend {
  margin-bottom: 8px;
  padding: 0;
  font-weight: 800;
}

.notes__optional {
  font-weight: 400;
  color: var(--color-ink-muted);
}

.notes__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.chip {
  min-height: var(--touch-min);
  padding: 0 14px;
  border: 1.5px solid var(--color-border);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  color: var(--color-ink-soft);
  font-weight: 700;
}

.chip[aria-pressed='true'] {
  border-color: var(--color-primary);
  background: var(--color-primary-soft);
  color: var(--color-primary-soft-ink);
  font-weight: 900;
}

.notes__field textarea {
  width: 100%;
  margin-top: 10px;
  padding: 12px 14px;
  border: 1.5px solid var(--color-border-input);
  border-radius: var(--radius-lg);
  resize: vertical;
}

.dose__help {
  font-size: var(--text-sm);
  color: var(--color-ink-muted);
}

.dose__error {
  font-weight: 800;
  color: var(--status-late-ink);
}

.already {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--status-done-ink);
  font-weight: 800;
}
</style>
