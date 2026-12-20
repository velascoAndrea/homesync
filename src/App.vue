<script setup lang="ts">
import { computed } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import { metaOf } from '@/router/meta'
import AppShell from '@/layout/AppShell.vue'
import ToastHost from '@/components/ui/ToastHost.vue'

const route = useRoute()
/** Nothing is drawn until the first navigation (and its session check) resolves. */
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
  <ToastHost />
</template>
