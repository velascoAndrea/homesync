<script setup lang="ts">
import { computed } from 'vue'
import { Cat, Dog, PawPrint } from 'lucide-vue-next'
import { petTint } from '@/app/petColors'

/** The pet's kind as an icon on a white circle, in the pet's color. Decorative. */
const props = withDefaults(defineProps<{ kind: string; color?: string | null; size?: 48 | 56 | 72 }>(), {
  size: 48,
})

const icon = computed(() => (props.kind === 'cat' ? Cat : props.kind === 'dog' ? Dog : PawPrint))
const tint = computed(() => petTint(props.color))
</script>

<template>
  <span class="pet-icon" :style="{ width: `${size}px`, height: `${size}px`, color: tint.ink }" aria-hidden="true">
    <component :is="icon" :size="Math.round(size * 0.5)" :stroke-width="2" />
  </span>
</template>

<style scoped>
.pet-icon {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--color-surface);
}
</style>
