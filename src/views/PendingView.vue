<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { metaOf } from '@/router/meta'
import { Hammer } from 'lucide-vue-next'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import EmptyState from '@/components/ui/EmptyState.vue'

/** Stand-in for screens built in later phases, so every route already works. */
const route = useRoute()
const title = computed(() => metaOf(route).title ?? 'HomeSync')
const isBare = computed(() => metaOf(route).layout === 'bare')
</script>

<template>
  <div :class="{ 'pending--bare': isBare }">
    <AppCard as="section" padding="none">
      <EmptyState
        :icon="Hammer"
        tone="neutral"
        heading-level="h1"
        :title="title"
        text="Estamos terminando esta parte de HomeSync."
      >
        <template #action>
          <AppButton to="/hoy" variant="soft">Volver a Hoy</AppButton>
        </template>
      </EmptyState>
    </AppCard>
  </div>
</template>

<style scoped>
.pending--bare {
  max-width: 640px;
  margin: 0 auto;
  padding: 40px 16px;
}
</style>
