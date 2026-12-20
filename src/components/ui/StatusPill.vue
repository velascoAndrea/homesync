<script setup lang="ts">
import type { SectionId } from '@/app/sections'

export type PillTone = 'done' | 'late' | 'warn' | 'info' | 'primary' | 'neutral' | SectionId

withDefaults(defineProps<{ tone?: PillTone }>(), { tone: 'neutral' })
</script>

<template>
  <span class="pill" :class="`pill--${tone}`"><slot /></span>
</template>

<style scoped>
.pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border-radius: var(--radius-pill);
  font-size: var(--text-xs);
  font-weight: 800;
  line-height: 1.3;
  white-space: nowrap;
}

.pill :deep(svg) {
  flex: none;
}

.pill--done {
  background: var(--status-done-bg);
  color: var(--status-done-ink);
}
.pill--late {
  background: var(--status-late-bg);
  color: var(--status-late-ink);
}
.pill--warn {
  background: var(--status-warn-bg);
  color: var(--status-warn-ink);
}
.pill--info {
  background: var(--status-info-bg);
  color: var(--status-info-ink);
}
.pill--primary {
  background: var(--color-primary-soft);
  color: var(--color-primary-soft-ink);
}
.pill--neutral {
  background: var(--color-surface-muted);
  color: var(--color-ink-soft);
}
.pill--hoy {
  background: var(--section-hoy-bg);
  color: var(--section-hoy-ink);
}
.pill--mascotas {
  background: var(--section-mascotas-bg);
  color: var(--section-mascotas-ink);
}
.pill--tareas {
  background: var(--section-tareas-bg);
  color: var(--section-tareas-ink);
}
.pill--super {
  background: var(--section-super-bg);
  color: var(--section-super-ink);
}
.pill--negocio {
  background: var(--section-negocio-bg);
  color: var(--section-negocio-ink);
}
</style>
