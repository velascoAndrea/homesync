<script setup lang="ts">
import { computed } from 'vue'
import { memberColor } from '@/app/memberColors'
import { initial } from '@/domain/format'
import type { MemberSummary } from '@/stores/household'

const props = withDefaults(defineProps<{ members: MemberSummary[]; max?: number }>(), { max: 4 })

const shown = computed(() => props.members.slice(0, props.max))
const extra = computed(() => Math.max(0, props.members.length - props.max))
</script>

<template>
  <span class="avatars" aria-hidden="true">
    <span
      v-for="m in shown"
      :key="m.id"
      class="avatar"
      :style="{ background: memberColor(m.color).bg, color: memberColor(m.color).ink }"
      >{{ initial(m.displayName) }}</span
    >
    <span v-if="extra" class="avatar avatar--extra">+{{ extra }}</span>
  </span>
</template>

<style scoped>
.avatars {
  display: flex;
  align-items: center;
}

.avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 2px solid var(--color-surface);
  border-radius: 50%;
  font-size: var(--text-xs);
  font-weight: 800;
}

.avatar + .avatar {
  margin-left: -9px;
}

.avatar--extra {
  background: var(--color-surface-muted);
  color: var(--color-ink-soft);
}
</style>
