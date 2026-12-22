<script setup lang="ts" generic="T extends string | number | boolean | null">
import { useId } from 'vue'

/**
 * A question with a few answers shown as chips. Real radio inputs underneath,
 * so keyboards and screen readers treat it as one choice.
 */
defineProps<{
  legend: string
  options: ReadonlyArray<{ value: T; label: string }>
  hint?: string
  hideLegend?: boolean
}>()
const model = defineModel<T>({ required: true })
const name = `choice-${useId()}`
</script>

<template>
  <fieldset class="choice">
    <legend class="choice__legend" :class="{ 'visually-hidden': hideLegend }">
      {{ legend }} <span v-if="hint" class="choice__hint">{{ hint }}</span>
    </legend>
    <div class="choice__options">
      <label v-for="option in options" :key="String(option.value)" class="choice__option">
        <input v-model="model" type="radio" :name="name" :value="option.value" />
        <span>{{ option.label }}</span>
      </label>
    </div>
  </fieldset>
</template>

<style scoped>
.choice {
  margin: 0;
  padding: 0;
  border: none;
}

.choice__legend {
  margin-bottom: 8px;
  padding: 0;
  font-weight: 900;
}

.choice__hint {
  font-size: var(--text-sm);
  font-weight: 700;
  color: var(--color-ink-muted);
}

.choice__options {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.choice__option {
  position: relative;
}

.choice__option input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.choice__option span {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 46px;
  padding: 0 16px;
  border: 1.5px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-ink-soft);
  font-weight: 800;
  cursor: pointer;
}

.choice__option input:checked + span {
  border: 2px solid var(--color-primary);
  background: var(--color-primary-soft);
  color: var(--color-primary-soft-ink);
  font-weight: 900;
}

.choice__option input:focus-visible + span {
  box-shadow: var(--focus-ring);
}
</style>
