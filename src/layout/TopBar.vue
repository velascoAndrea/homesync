<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { CalendarDays, House } from 'lucide-vue-next'
import { visibleSections, type SectionId } from '@/app/sections'
import { useHouseholdStore } from '@/stores/household'
import { metaOf } from '@/router/meta'
import MemberAvatars from './MemberAvatars.vue'

/**
 * Top bar from "Componente · Barra superior": brand + house name, members
 * (link to Casa), "Mi agenda" and the section tabs. Below 720 px the tabs
 * become a bottom bar fixed to the screen (same <nav>, moved with CSS).
 */
const props = withDefaults(
  defineProps<{
    /** Sections with something pending for this person (red dot). */
    dots?: Partial<Record<SectionId, boolean>>
  }>(),
  { dots: () => ({}) },
)

const route = useRoute()
const { household, members, showBusiness } = storeToRefs(useHouseholdStore())

const tabs = computed(() => visibleSections({ showBusiness: showBusiness.value }))
const activeSection = computed(() => metaOf(route).section)
const agendaActive = computed(() => metaOf(route).section === 'agenda')
const houseName = computed(() => household.value?.name ?? '')
</script>

<template>
  <header class="topbar">
    <div class="topbar__inner">
      <div class="topbar__brand-row">
        <!-- Custom link so only the Hoy tab carries aria-current. -->
        <RouterLink v-slot="{ href, navigate }" to="/hoy" custom>
          <a :href="href" class="brand" aria-label="HomeSync, ir a Hoy" @click="navigate">
            <span class="brand__logo" aria-hidden="true"><House :size="24" :stroke-width="2.2" /></span>
            <span class="brand__text">
              <span class="brand__app">HomeSync</span>
              <span v-if="houseName" class="brand__house">{{ houseName }}</span>
            </span>
          </a>
        </RouterLink>

        <RouterLink
          v-if="members.length"
          to="/casa"
          class="members-link"
          aria-label="Ver la casa y sus integrantes"
        >
          <MemberAvatars :members="members" />
        </RouterLink>

        <RouterLink
          to="/agenda"
          class="agenda-link"
          :class="{ 'agenda-link--active': agendaActive }"
          :aria-current="agendaActive ? 'page' : undefined"
        >
          <CalendarDays :size="20" :stroke-width="2.2" aria-hidden="true" />
          <span class="agenda-link__label">Mi agenda</span>
        </RouterLink>
      </div>

      <nav class="tabs" aria-label="Secciones">
        <RouterLink
          v-for="tab in tabs"
          :key="tab.id"
          :to="tab.path"
          class="tab"
          :class="[`tab--${tab.id}`, { 'tab--active': activeSection === tab.id }]"
          :aria-current="activeSection === tab.id ? 'page' : undefined"
        >
          <component :is="tab.icon" :size="22" :stroke-width="2" aria-hidden="true" />
          <span>{{ tab.label }}</span>
          <span v-if="props.dots[tab.id]" class="tab__dot">
            <span class="visually-hidden">: hay algo pendiente para ti</span>
          </span>
        </RouterLink>
      </nav>
    </div>
  </header>
</template>

<style scoped>
.topbar {
  position: relative;
  z-index: 20;
  background: var(--color-surface);
  box-shadow: var(--shadow-header);
}

.topbar__inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 20px;
  max-width: var(--container-max);
  margin: 0 auto;
  padding: 12px var(--page-gutter);
}

.topbar__brand-row {
  display: flex;
  flex: 1 1 260px;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  min-height: var(--touch-min);
  color: var(--color-ink);
  text-decoration: none;
}

.brand__logo {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: var(--radius-md);
  background: var(--color-primary);
  color: var(--color-on-primary);
}

.brand__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.15;
}

.brand__app {
  font-size: 0.75rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: var(--color-primary);
}

.brand__house {
  overflow: hidden;
  font-size: var(--text-lg);
  font-weight: 900;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.brand__text:has(.brand__app:only-child) .brand__app {
  font-size: var(--text-lg);
  font-weight: 900;
  letter-spacing: 0;
  color: var(--color-ink);
}

.members-link {
  display: flex;
  align-items: center;
  min-height: var(--touch-min);
  margin-left: 4px;
  border-radius: var(--radius-sm);
  text-decoration: none;
}

.agenda-link {
  display: flex;
  flex: none;
  align-items: center;
  gap: 6px;
  min-height: var(--touch-min);
  margin-left: auto;
  padding: 0 12px;
  border-radius: var(--radius-md);
  background: var(--color-surface-muted);
  color: var(--color-ink-soft);
  font-size: var(--text-sm);
  font-weight: 900;
  text-decoration: none;
}

.agenda-link:hover {
  color: var(--color-ink);
}

.agenda-link--active {
  background: var(--color-primary-soft);
  color: var(--color-primary-soft-ink);
}

.tabs {
  display: flex;
  flex: 1 1 460px;
  gap: 4px;
  max-width: 680px;
  margin-left: auto;
}

.tab {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-width: 0;
  min-height: 56px;
  border-radius: var(--radius-lg);
  color: var(--color-ink-muted);
  font-size: 0.75rem;
  font-weight: 700;
  text-decoration: none;
}

.tab:hover {
  background: var(--color-surface-muted);
  color: var(--color-ink);
}

.tab--active {
  font-weight: 900;
}

.tab--hoy.tab--active {
  background: var(--section-hoy-bg);
  color: var(--section-hoy-ink);
}
.tab--mascotas.tab--active {
  background: var(--section-mascotas-bg);
  color: var(--section-mascotas-ink);
}
.tab--tareas.tab--active {
  background: var(--section-tareas-bg);
  color: var(--section-tareas-ink);
}
.tab--super.tab--active {
  background: var(--section-super-bg);
  color: var(--section-super-ink);
}
.tab--negocio.tab--active {
  background: var(--section-negocio-bg);
  color: var(--section-negocio-ink);
}

.tab__dot {
  position: absolute;
  top: 8px;
  right: 22%;
  width: 9px;
  height: 9px;
  border: 2px solid var(--color-surface);
  border-radius: 50%;
  background: var(--color-alert-dot);
}

/* Phone: tabs become a bottom bar fixed to the screen. */
@media (max-width: 719px) {
  .tabs {
    position: fixed;
    z-index: 30;
    right: 0;
    bottom: 0;
    left: 0;
    max-width: none;
    margin: 0;
    padding: 6px 8px calc(6px + env(safe-area-inset-bottom));
    background: var(--color-surface);
    box-shadow:
      0 -1px 0 var(--color-header-line),
      0 -4px 16px rgba(58, 38, 92, 0.06);
  }
}

/* Phones: the house name needs the room; "Mi agenda" keeps its accessible name, shows only the icon. */
@media (max-width: 480px) {
  .agenda-link {
    width: var(--touch-min);
    padding: 0;
    justify-content: center;
  }

  .agenda-link__label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
  }
}
</style>
