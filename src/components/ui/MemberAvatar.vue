<script setup lang="ts">
import { computed } from 'vue'
import { memberColor } from '@/app/memberColors'
import { initial as initialOf } from '@/domain/format'

/** A member's initial on their color. Decorative: the name is always written next to it. */
const props = withDefaults(
  defineProps<{
    name?: string
    initial?: string
    color?: string | null
    size?: 32 | 44 | 58 | 60
    ring?: string
  }>(),
  { size: 44 },
)

const letter = computed(() => props.initial ?? initialOf(props.name ?? ''))
const palette = computed(() => memberColor(props.color))
</script>

<template>
  <span
    class="avatar"
    :class="`avatar--${size}`"
    :style="{ background: palette.bg, color: palette.ink, borderColor: ring }"
    aria-hidden="true"
    >{{ letter }}</span
  >
</template>

<style scoped>
.avatar {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  border: 2px solid transparent;
  border-radius: 50%;
  font-weight: 900;
  line-height: 1;
}

.avatar--32 {
  width: 32px;
  height: 32px;
  font-size: var(--text-xs);
  font-weight: 800;
}

.avatar--44 {
  width: 44px;
  height: 44px;
  font-size: 1.0625rem;
}

.avatar--58,
.avatar--60 {
  width: 60px;
  height: 60px;
  border-width: 3px;
  font-size: 1.375rem;
}
</style>
