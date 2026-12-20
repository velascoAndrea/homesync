<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import { LoaderCircle } from 'lucide-vue-next'

type Variant = 'primary' | 'secondary' | 'soft' | 'ghost' | 'danger'
type Size = 'md' | 'lg'

const props = withDefaults(
  defineProps<{
    variant?: Variant
    size?: Size
    /** Renders a router link instead of a button. */
    to?: RouteLocationRaw
    /** Renders a plain link (for tel:, mailto: or external URLs). */
    href?: string
    type?: 'button' | 'submit'
    block?: boolean
    loading?: boolean
    disabled?: boolean
  }>(),
  { variant: 'primary', size: 'md', type: 'button', block: false, loading: false, disabled: false },
)

const tag = computed(() => (props.to ? RouterLink : props.href ? 'a' : 'button'))
const isInactive = computed(() => props.disabled || props.loading)

/** Only the attributes that belong to each element (RouterLink computes its own href). */
const elementAttrs = computed(() => {
  if (props.to) return { to: props.to, 'aria-disabled': isInactive.value ? 'true' : undefined }
  if (props.href) return { href: props.href, 'aria-disabled': isInactive.value ? 'true' : undefined }
  return { type: props.type, disabled: isInactive.value }
})
</script>

<template>
  <component
    :is="tag"
    v-bind="elementAttrs"
    :aria-busy="loading ? 'true' : undefined"
    class="btn"
    :class="[`btn--${variant}`, `btn--${size}`, { 'btn--block': block }]"
  >
    <LoaderCircle v-if="loading" class="btn__spinner" :size="20" aria-hidden="true" />
    <slot />
  </component>
</template>

<style scoped>
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 46px;
  padding: 0 18px;
  border: 1.5px solid transparent;
  border-radius: var(--radius-md);
  font-size: 0.9375rem;
  font-weight: 900;
  line-height: 1.2;
  text-align: center;
  text-decoration: none;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    transform 0.1s ease;
}

.btn:active:not(:disabled) {
  transform: scale(0.98);
}

.btn:disabled,
.btn[aria-disabled='true'] {
  opacity: 0.6;
  pointer-events: none;
}

.btn--lg {
  min-height: 54px;
  padding: 0 22px;
  border-radius: var(--radius-lg);
  font-size: var(--text-md);
}

.btn--block {
  display: flex;
  width: 100%;
}

.btn--primary {
  background: var(--color-primary);
  color: var(--color-on-primary);
}

.btn--primary:hover {
  background: var(--color-primary-hover);
  color: var(--color-on-primary);
}

.btn--secondary {
  background: var(--color-surface);
  border-color: var(--color-border);
  color: var(--color-ink);
  font-weight: 800;
}

.btn--secondary:hover {
  border-color: var(--color-primary);
  color: var(--color-ink);
}

.btn--soft {
  background: var(--color-primary-soft);
  color: var(--color-primary-soft-ink);
}

.btn--soft:hover {
  background: #ddd6ff;
  color: var(--color-primary-soft-ink);
}

.btn--ghost {
  background: transparent;
  color: var(--color-ink-soft);
  font-weight: 800;
}

.btn--ghost:hover {
  background: var(--color-surface-muted);
  color: var(--color-ink);
}

.btn--danger {
  background: var(--status-late-ink);
  color: #ffffff;
}

.btn--danger:hover {
  background: #8f1e18;
  color: #ffffff;
}

.btn__spinner {
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
