<script setup lang="ts">
import { computed } from 'vue'
import MemberAvatar from '@/components/ui/MemberAvatar.vue'
import type { MemberSummary } from '@/stores/household'

const props = withDefaults(defineProps<{ members: MemberSummary[]; max?: number }>(), { max: 4 })

const shown = computed(() => props.members.slice(0, props.max))
const extra = computed(() => Math.max(0, props.members.length - props.max))
</script>

<template>
  <span class="avatars" aria-hidden="true">
    <MemberAvatar
      v-for="m in shown"
      :key="m.id"
      :name="m.displayName"
      :color="m.color"
      :size="32"
      ring="var(--color-surface)"
    />
    <span v-if="extra" class="avatars__extra">+{{ extra }}</span>
  </span>
</template>

<style scoped>
.avatars {
  display: flex;
  align-items: center;
}

.avatars > * + * {
  margin-left: -9px;
}

.avatars__extra {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 2px solid var(--color-surface);
  border-radius: 50%;
  background: var(--color-surface-muted);
  color: var(--color-ink-soft);
  font-size: var(--text-xs);
  font-weight: 800;
}
</style>
