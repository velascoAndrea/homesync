<script setup lang="ts">
import { computed } from 'vue'
import { Check } from 'lucide-vue-next'
import AppButton from '@/components/ui/AppButton.vue'
import StatusPill from '@/components/ui/StatusPill.vue'
import { formatClock, formatTime } from '@/domain/format'
import { useCareStore, type CareEvent } from '@/stores/care'

/** One line of the day: time, what is due, and who did it or a button to record it. */
const props = withDefaults(defineProps<{ event: CareEvent; showPet?: boolean; detailed?: boolean }>(), {
  showPet: false,
  detailed: false,
})
const emit = defineEmits<{ confirm: [event: CareEvent] }>()

const care = useCareStore()

const schedule = computed(() => care.scheduleById(props.event.scheduleId))
const pet = computed(() => care.petById(props.event.petId))
const state = computed(() => care.stateOf(props.event))
const isMedicine = computed(() => schedule.value?.kind !== 'care')
const doneBy = computed(() => care.personName(props.event.doneBy))
const assignee = computed(() => (props.event.assignedTo ? care.personName(props.event.assignedTo) : ''))

const whoLine = computed(() => {
  if (state.value === 'done' && props.event.doneAt) {
    const time = formatTime(new Date(props.event.doneAt), care.timeZone)
    const who = care.personName(props.event.doneBy, { you: false })
    const me = props.event.doneBy === care.myUserId
    if (isMedicine.value) return me ? `La diste a las ${time}` : `La dio ${who} a las ${time}`
    return me ? `Lo hiciste a las ${time}` : `Lo hizo ${who} a las ${time}`
  }
  if (state.value === 'unconfirmed') return 'Sin confirmar'
  if (assignee.value) return `A cargo: ${assignee.value}`
  return ''
})

const actionLabel = computed(() => (isMedicine.value ? 'Ya la di' : 'Hecho'))
const label = computed(() => `${schedule.value?.name ?? ''}${props.showPet && pet.value ? ` de ${pet.value.name}` : ''}`)
</script>

<template>
  <li class="row" :class="`row--${state}`">
    <span class="row__time">{{ formatClock(event.localTime) }}</span>
    <span class="row__main">
      <span class="row__name">{{ label }}</span>
      <span v-if="whoLine && (detailed || state !== 'done')" class="row__who">{{ whoLine }}</span>
      <span v-if="detailed && event.note" class="row__note">«{{ event.note }}»</span>
    </span>
    <StatusPill v-if="state === 'done'" tone="done">
      <Check :size="14" :stroke-width="3" aria-hidden="true" />{{ doneBy }}
    </StatusPill>
    <AppButton
      v-else
      :variant="state === 'upcoming' ? 'soft' : 'primary'"
      :aria-label="`${actionLabel}: ${label}, ${formatClock(event.localTime)}`"
      @click="emit('confirm', event)"
    >
      {{ actionLabel }}
    </AppButton>
  </li>
</template>

<style scoped>
.row {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 56px;
  padding: 10px 0;
  border-bottom: 1px solid var(--color-divider);
}

.row:last-child {
  border-bottom: none;
}

.row__time {
  flex: none;
  width: 72px;
  font-size: var(--text-sm);
  font-weight: 800;
  color: var(--color-ink-muted);
}

.row--due .row__time,
.row--unconfirmed .row__time {
  font-weight: 900;
  color: var(--color-ink);
}

.row__main {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.row__name {
  font-weight: 800;
  overflow-wrap: anywhere;
}

.row--due .row__name,
.row--unconfirmed .row__name {
  font-weight: 900;
}

.row__who {
  font-size: var(--text-sm);
  font-weight: 700;
  color: var(--color-ink-muted);
}

.row--unconfirmed .row__who {
  color: var(--status-late-ink);
}

.row__note {
  font-size: var(--text-sm);
  color: var(--color-ink-soft);
}

.row :deep(.btn) {
  flex: none;
  min-height: var(--touch-min);
  padding: 0 14px;
}
</style>
