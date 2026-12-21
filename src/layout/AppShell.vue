<script setup lang="ts">
import { onBeforeUnmount, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useHouseholdStore } from '@/stores/household'
import { useToastStore } from '@/stores/toast'
import TopBar from './TopBar.vue'

const router = useRouter()
const households = useHouseholdStore()
const toasts = useToastStore()

// Left, deleted or removed by someone else: say so and go start or join a house.
const EXIT_MESSAGES = {
  left: (name: string) => `Saliste de ${name}.`,
  deleted: (name: string) => `Borramos ${name} y toda su información.`,
  removed: (name: string) => `Ya no eres parte de ${name}.`,
}
watch(
  () => households.lastExit,
  async (exit) => {
    if (!exit) return
    households.clearExit()
    toasts.show({ message: EXIT_MESSAGES[exit.reason](exit.householdName) })
    await router.replace({ name: 'create-house' })
  },
)

// Back to the app (another tab, the phone unlocked): refresh who is in the house.
function onVisibilityChange() {
  if (document.visibilityState === 'visible') households.load(true)
}
onMounted(() => document.addEventListener('visibilitychange', onVisibilityChange))
onBeforeUnmount(() => document.removeEventListener('visibilitychange', onVisibilityChange))
</script>

<template>
  <div class="shell">
    <a href="#contenido" class="skip-link">Saltar al contenido</a>
    <TopBar />
    <main id="contenido" class="shell__main container" tabindex="-1">
      <slot />
    </main>
  </div>
</template>

<style scoped>
.shell__main {
  display: flex;
  flex-direction: column;
  gap: 22px;
  padding-top: 28px;
  padding-bottom: 56px;
}

.shell__main:focus {
  outline: none;
}

.skip-link {
  position: absolute;
  z-index: 100;
  top: 8px;
  left: 8px;
  padding: 10px 16px;
  border-radius: var(--radius-sm);
  background: var(--color-primary);
  color: var(--color-on-primary);
  transform: translateY(-150%);
}

.skip-link:focus {
  transform: none;
}

@media (max-width: 719px) {
  .shell__main {
    padding-top: 20px;
    padding-bottom: calc(var(--bottom-nav-height) + 40px + env(safe-area-inset-bottom));
  }
}
</style>

<style>
/* While the shell (and its phone bottom bar) is on screen, lift toasts above it. */
@media (max-width: 719px) {
  :root:has(.shell) {
    --toast-offset: var(--bottom-nav-height);
  }
}
</style>
