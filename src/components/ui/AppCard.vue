<script setup lang="ts">
withDefaults(
  defineProps<{
    as?: 'section' | 'article' | 'aside' | 'div' | 'li' | 'form'
    padding?: 'none' | 'sm' | 'md' | 'lg'
  }>(),
  { as: 'section', padding: 'md' },
)
</script>

<template>
  <component :is="as" class="card" :class="`card--pad-${padding}`">
    <slot />
  </component>
</template>

<style scoped>
.card {
  background: var(--color-surface);
  border-radius: var(--radius-2xl);
  box-shadow: var(--shadow-card);
}

.card--pad-none {
  padding: 0;
  overflow: hidden;
}

.card--pad-sm {
  padding: 14px 16px;
}

.card--pad-md {
  padding: 18px 20px;
}

.card--pad-lg {
  padding: 24px;
}
</style>
