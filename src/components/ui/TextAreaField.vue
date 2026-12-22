<script setup lang="ts">
import { computed, useId } from 'vue'

/** A labelled multi-line text field, like FormField. */
const props = withDefaults(
  defineProps<{ label: string; hint?: string; error?: string; rows?: number; maxlength?: number; optional?: boolean }>(),
  { rows: 3, optional: false },
)
const model = defineModel<string>({ default: '' })

const id = `area-${useId()}`
const describedBy = computed(
  () => [props.error ? `${id}-error` : null, props.hint ? `${id}-hint` : null].filter(Boolean).join(' ') || undefined,
)
</script>

<template>
  <div class="area">
    <label :for="id" class="area__label">
      {{ label }} <span v-if="optional" class="area__optional">(opcional)</span>
    </label>
    <textarea
      :id="id"
      v-model="model"
      class="area__input"
      :rows="rows"
      :maxlength="maxlength"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="describedBy"
    />
    <p v-if="error" :id="`${id}-error`" class="area__error" role="alert">{{ error }}</p>
    <p v-if="hint" :id="`${id}-hint`" class="area__hint">{{ hint }}</p>
  </div>
</template>

<style scoped>
.area {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.area__label {
  font-weight: 900;
}

.area__optional {
  font-weight: 400;
  color: var(--color-ink-muted);
}

.area__input {
  width: 100%;
  padding: 12px 16px;
  border: 1.5px solid var(--color-border-input);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  font-size: 1.0625rem;
  line-height: 1.5;
  resize: vertical;
}

.area__input:focus-visible {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px var(--color-primary-soft);
}

.area__hint {
  font-size: var(--text-sm);
  color: var(--color-ink-muted);
}

.area__error {
  font-size: var(--text-sm);
  font-weight: 800;
  color: var(--status-late-ink);
}
</style>
