<script setup lang="ts">
/**
 * Button that only shows an icon. `label` is required so the button always
 * has an accessible name (aria-label) and a tooltip.
 */
withDefaults(
  defineProps<{
    label: string
    variant?: 'plain' | 'soft' | 'primary'
    type?: 'button' | 'submit'
    disabled?: boolean
  }>(),
  { variant: 'plain', type: 'button', disabled: false },
)
</script>

<template>
  <button
    :type="type"
    :aria-label="label"
    :title="label"
    :disabled="disabled"
    class="icon-btn"
    :class="`icon-btn--${variant}`"
  >
    <slot />
  </button>
</template>

<style scoped>
.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: var(--touch-min);
  height: var(--touch-min);
  padding: 0;
  border: none;
  border-radius: var(--radius-sm);
  transition: background-color 0.15s ease;
}

.icon-btn:disabled {
  opacity: 0.5;
}

.icon-btn--plain {
  background: transparent;
  color: var(--color-ink-soft);
}

.icon-btn--plain:hover {
  background: var(--color-surface-muted);
}

.icon-btn--soft {
  background: var(--color-surface);
  color: var(--color-primary);
}

.icon-btn--soft:hover {
  background: var(--color-primary-soft);
}

.icon-btn--primary {
  background: var(--color-primary);
  color: var(--color-on-primary);
}

.icon-btn--primary:hover {
  background: var(--color-primary-hover);
}
</style>
