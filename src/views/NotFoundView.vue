<script setup lang="ts">
import { Compass } from 'lucide-vue-next'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
</script>

<template>
  <div class="not-found">
    <AppCard as="section" padding="none">
      <EmptyState
        :icon="Compass"
        tone="primary"
        heading-level="h1"
        title="No encontramos esta página"
        text="Puede que el enlace esté incompleto o que la página ya no exista."
      >
        <template #action>
          <AppButton to="/hoy">Ir a Hoy</AppButton>
        </template>
      </EmptyState>
    </AppCard>
  </div>
</template>

<style scoped>
.not-found {
  max-width: 640px;
  margin: 0 auto;
  padding: 40px 16px;
}
</style>
