<script setup lang="ts">
import { computed } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import { metaOf } from '@/router/meta'
import AppShell from '@/layout/AppShell.vue'
import ToastHost from '@/components/ui/ToastHost.vue'
import { House } from 'lucide-vue-next'

const route = useRoute()
/** The splash shows until the first navigation (and its session check) resolves. */
const ready = computed(() => route.matched.length > 0)
const bare = computed(() => metaOf(route).layout === 'bare')
</script>

<template>
  <template v-if="ready">
    <RouterView v-if="bare" />
    <AppShell v-else>
      <RouterView />
    </AppShell>
  </template>
  <!-- While the session is checked (a sleeping backend takes a few seconds to wake). -->
  <div v-else class="splash" role="status">
    <span class="splash__logo" aria-hidden="true"><House :size="30" :stroke-width="2.2" /></span>
    <span class="splash__text">Abriendo HomeSync…</span>
  </div>
  <ToastHost />
</template>

<style scoped>
.splash {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  min-height: 100vh;
  min-height: 100dvh;
  opacity: 0;
  animation: splash-in 0.3s ease 0.3s forwards;
}

.splash__logo {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  border-radius: var(--radius-lg);
  background: var(--color-primary);
  color: var(--color-on-primary);
  animation: splash-pulse 1.4s ease-in-out infinite;
}

.splash__text {
  font-weight: 800;
  color: var(--color-ink-muted);
}

@keyframes splash-in {
  to {
    opacity: 1;
  }
}

@keyframes splash-pulse {
  50% {
    transform: scale(0.94);
  }
}
</style>
