<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { LogOut } from 'lucide-vue-next'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import { useHouseholdStore } from '@/stores/household'
import { useSessionStore } from '@/stores/session'

const router = useRouter()
const session = useSessionStore()
const household = useHouseholdStore()
const { user } = storeToRefs(session)
const signingOut = ref(false)

async function signOut() {
  signingOut.value = true
  await session.signOut()
  household.reset()
  await router.replace({ name: 'welcome' })
}
</script>

<template>
  <h1>Casa</h1>

  <AppCard as="section" padding="lg" class="account" aria-labelledby="account-title">
    <h2 id="account-title" class="account__title">Tu cuenta</h2>
    <p class="muted">
      Entraste con <strong class="account__email">{{ user?.email }}</strong>
    </p>
    <AppButton variant="secondary" :loading="signingOut" @click="signOut">
      <LogOut :size="20" aria-hidden="true" />
      Cerrar sesión
    </AppButton>
  </AppCard>
</template>

<style scoped>
.account {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
}

.account__title {
  font-size: var(--text-lg);
}

.account__email {
  color: var(--color-ink);
  word-break: break-all;
}
</style>
