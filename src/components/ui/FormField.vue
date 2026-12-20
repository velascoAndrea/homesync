<script setup lang="ts">
import { computed, useId } from 'vue'

const props = withDefaults(
  defineProps<{
    label: string
    hint?: string
    error?: string
    type?: string
    placeholder?: string
    autocomplete?: string
    inputmode?: 'text' | 'email' | 'numeric' | 'decimal' | 'tel' | 'search' | 'url'
    required?: boolean
    maxlength?: number
    id?: string
  }>(),
  { type: 'text', required: false },
)

const model = defineModel<string>({ default: '' })

const autoId = useId()
const inputId = computed(() => props.id ?? `field-${autoId}`)
const hintId = computed(() => `${inputId.value}-hint`)
const errorId = computed(() => `${inputId.value}-error`)
const describedBy = computed(() =>
  [props.error ? errorId.value : null, props.hint ? hintId.value : null].filter(Boolean).join(' ') ||
  undefined,
)
</script>

<template>
  <div class="field">
    <label :for="inputId" class="field__label">{{ label }}</label>
    <input
      :id="inputId"
      v-model="model"
      class="field__input"
      :class="{ 'field__input--error': !!error }"
      :type="type"
      :placeholder="placeholder"
      :autocomplete="autocomplete"
      :inputmode="inputmode"
      :required="required"
      :maxlength="maxlength"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="describedBy"
    />
    <p v-if="error" :id="errorId" class="field__error" role="alert">{{ error }}</p>
    <p v-if="hint" :id="hintId" class="field__hint">{{ hint }}</p>
  </div>
</template>

<style scoped>
.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.field__label {
  font-size: var(--text-md);
  font-weight: 900;
}

.field__input {
  min-height: 54px;
  width: 100%;
  padding: 0 16px;
  border: 1.5px solid var(--color-border-input);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  font-size: 1.0625rem;
  transition: border-color 0.15s ease;
}

.field__input::placeholder {
  color: var(--color-ink-muted);
  opacity: 1;
}

.field__input:focus-visible {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px var(--color-primary-soft);
}

.field__input--error {
  border-color: var(--status-late-ink);
}

.field__hint {
  font-size: var(--text-sm);
  color: var(--color-ink-muted);
}

.field__error {
  font-size: var(--text-sm);
  font-weight: 800;
  color: var(--status-late-ink);
}
</style>
