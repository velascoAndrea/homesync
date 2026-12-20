<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { useToastStore } from '@/stores/toast'

const toasts = useToastStore()
const { current } = storeToRefs(toasts)
</script>

<template>
  <div class="toast-region" role="status" aria-live="polite" aria-atomic="true">
    <Transition name="toast">
      <div v-if="current" :key="current.id" class="toast" :class="`toast--${current.tone}`">
        <p class="toast__message">{{ current.message }}</p>
        <button v-if="current.undo" type="button" class="toast__undo" @click="toasts.undo()">
          Deshacer
        </button>
        <span
          v-if="current.undo"
          class="toast__timer"
          :style="{ animationDuration: `${current.durationMs}ms` }"
          aria-hidden="true"
        />
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.toast-region {
  position: fixed;
  z-index: 50;
  left: 50%;
  /* --toast-offset is set while the phone's bottom tab bar is visible. */
  bottom: calc(var(--toast-offset, 0px) + 24px + env(safe-area-inset-bottom));
  width: min(520px, calc(100vw - 32px));
  transform: translateX(-50%);
  pointer-events: none;
}

.toast {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 56px;
  padding: 8px 8px 8px 18px;
  overflow: hidden;
  border-radius: var(--radius-lg);
  background: var(--color-ink);
  color: #ffffff;
  box-shadow: var(--shadow-raised);
  pointer-events: auto;
}

.toast--error {
  background: var(--status-late-ink);
}

.toast__message {
  flex: 1;
  font-weight: 800;
  line-height: 1.35;
}

.toast__undo {
  flex: none;
  min-height: var(--touch-min);
  padding: 0 16px;
  border: none;
  border-radius: var(--radius-sm);
  background: #ffffff;
  color: var(--color-primary-soft-ink);
  font-weight: 900;
}

.toast__timer {
  position: absolute;
  left: 0;
  bottom: 0;
  height: 3px;
  width: 100%;
  background: var(--color-streak);
  transform-origin: left;
  animation: countdown linear forwards;
}

@keyframes countdown {
  from {
    transform: scaleX(1);
  }
  to {
    transform: scaleX(0);
  }
}

.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(12px);
}

</style>
