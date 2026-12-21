<script setup lang="ts">
/** "Paso 1 de 2" with one bar per step (onboarding). */
defineProps<{ current: number; total: number }>()
</script>

<template>
  <div class="steps">
    <span class="steps__label">Paso {{ current }} de {{ total }}</span>
    <span class="steps__bars" aria-hidden="true">
      <span v-for="n in total" :key="n" class="steps__bar" :class="{ 'steps__bar--done': n <= current }" />
    </span>
  </div>
</template>

<style scoped>
.steps {
  display: flex;
  align-items: center;
  gap: 10px;
}

.steps__label {
  font-size: var(--text-sm);
  font-weight: 800;
  color: var(--color-ink-muted);
}

.steps__bars {
  display: flex;
  gap: 6px;
}

.steps__bar {
  width: 36px;
  height: 8px;
  border-radius: 8px;
  background: #e5def0;
}

.steps__bar--done {
  background: var(--color-primary);
}
</style>
