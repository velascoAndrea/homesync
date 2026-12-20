<script setup lang="ts">
import type { Component } from 'vue'
import type { PillTone } from './StatusPill.vue'

/**
 * Empty state: what the section is for and one single action (default slot
 * `action`). Matches "25 · Estados vacíos" in the design.
 */
withDefaults(
  defineProps<{
    title: string
    text?: string
    icon: Component
    tone?: PillTone
    headingLevel?: 'h1' | 'h2' | 'h3'
  }>(),
  { tone: 'primary', headingLevel: 'h2' },
)
</script>

<template>
  <div class="empty">
    <span class="empty__icon" :class="`empty__icon--${tone}`" aria-hidden="true">
      <component :is="icon" :size="34" :stroke-width="2" />
    </span>
    <component :is="headingLevel" class="empty__title">{{ title }}</component>
    <p v-if="text" class="empty__text">{{ text }}</p>
    <div v-if="$slots.action" class="empty__action">
      <slot name="action" />
    </div>
  </div>
</template>

<style scoped>
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 26px;
  text-align: center;
}

.empty__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 72px;
  height: 72px;
  border-radius: 50%;
}

.empty__title {
  font-size: var(--text-xl);
}

.empty__text {
  max-width: 36ch;
  font-size: 0.9375rem;
  color: var(--color-ink-muted);
}

.empty__action {
  margin-top: 6px;
}

.empty__icon--primary {
  background: var(--color-primary-soft);
  color: var(--color-primary);
}
.empty__icon--done {
  background: var(--status-done-bg);
  color: var(--status-done-ink);
}
.empty__icon--late {
  background: var(--status-late-bg);
  color: var(--status-late-ink);
}
.empty__icon--warn {
  background: var(--status-warn-bg);
  color: var(--status-warn-ink);
}
.empty__icon--info,
.empty__icon--tareas {
  background: var(--section-tareas-bg);
  color: var(--section-tareas-ink);
}
.empty__icon--neutral {
  background: var(--color-surface-muted);
  color: var(--color-ink-soft);
}
.empty__icon--hoy {
  background: var(--section-hoy-bg);
  color: var(--section-hoy-ink);
}
.empty__icon--mascotas {
  background: var(--section-mascotas-bg);
  color: var(--section-mascotas-ink);
}
.empty__icon--super {
  background: var(--section-super-bg);
  color: var(--section-super-ink);
}
.empty__icon--negocio {
  background: var(--section-negocio-bg);
  color: var(--section-negocio-ink);
}
</style>
