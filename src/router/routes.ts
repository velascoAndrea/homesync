import type { RouteRecordRaw } from 'vue-router'
import { defineMeta } from './meta'

const Pending = () => import('@/views/PendingView.vue')

/**
 * Every route from the product spec. Screens that later phases build still
 * point to PendingView, so navigation works end to end from Phase 1.
 */
export const routes: RouteRecordRaw[] = [
  { path: '/', redirect: '/hoy' },

  // Account and household
  {
    path: '/bienvenida',
    name: 'welcome',
    component: () => import('@/views/WelcomeView.vue'),
    meta: defineMeta({ title: 'Bienvenida', public: true, layout: 'bare' }),
  },
  {
    path: '/crear-casa',
    name: 'create-house',
    component: () => import('@/views/CreateHouseView.vue'),
    meta: defineMeta({ title: 'Crear la casa', layout: 'bare', household: 'none' }),
  },
  {
    path: '/invitar',
    name: 'invite',
    component: () => import('@/views/InviteView.vue'),
    meta: defineMeta({ title: 'Invitar', layout: 'bare' }),
  },
  {
    // The code is optional: /unirse alone asks for it.
    path: '/unirse/:code?',
    name: 'join',
    component: () => import('@/views/JoinView.vue'),
    meta: defineMeta({ title: 'Unirse a una casa', layout: 'bare', household: 'any' }),
  },
  {
    path: '/casa',
    name: 'house',
    component: () => import('@/views/HouseView.vue'),
    meta: defineMeta({ title: 'Casa', section: 'casa' }),
  },

  // Today
  {
    path: '/hoy',
    name: 'today',
    component: () => import('@/views/TodayView.vue'),
    meta: defineMeta({ title: 'Hoy', section: 'hoy' }),
  },

  // Pets
  {
    path: '/mascotas',
    name: 'pets',
    component: () => import('@/views/PetsView.vue'),
    meta: defineMeta({ title: 'Mascotas', section: 'mascotas' }),
  },
  {
    path: '/mascotas/nueva',
    name: 'pet-new',
    component: () => import('@/views/PetFormView.vue'),
    meta: defineMeta({ title: 'Agregar mascota', section: 'mascotas' }),
  },
  {
    path: '/mascotas/:id',
    name: 'pet',
    component: () => import('@/views/PetView.vue'),
    meta: defineMeta({ title: 'Mascota', section: 'mascotas' }),
  },
  {
    path: '/mascotas/:id/perfil',
    name: 'pet-profile',
    component: () => import('@/views/PetProfileView.vue'),
    meta: defineMeta({ title: 'Perfil de la mascota', section: 'mascotas' }),
  },
  {
    path: '/mascotas/:id/editar',
    name: 'pet-edit',
    component: () => import('@/views/PetFormView.vue'),
    meta: defineMeta({ title: 'Editar mascota', section: 'mascotas' }),
  },
  {
    path: '/mascotas/:id/tratamiento/nuevo',
    name: 'pet-new-treatment',
    component: () => import('@/views/TreatmentFormView.vue'),
    meta: defineMeta({ title: 'Nuevo tratamiento', section: 'mascotas' }),
  },
  {
    path: '/mascotas/:id/tratamiento/:scheduleId',
    name: 'pet-edit-treatment',
    component: () => import('@/views/TreatmentFormView.vue'),
    meta: defineMeta({ title: 'Editar tratamiento', section: 'mascotas' }),
  },
  {
    path: '/mascotas/:id/resumen-veterinario',
    name: 'pet-vet-summary',
    component: Pending,
    meta: defineMeta({ title: 'Resumen para el veterinario', section: 'mascotas' }),
  },

  // Temporary caregiver
  {
    path: '/cuidador/nuevo',
    name: 'caregiver-new',
    component: Pending,
    meta: defineMeta({ title: 'Dejar a alguien a cargo', section: 'hoy' }),
  },
  {
    path: '/c/:token',
    name: 'caregiver-view',
    component: Pending,
    meta: defineMeta({ title: 'Cuidado temporal', public: true, layout: 'bare' }),
  },

  // Tasks, shopping, kitchen, business
  { path: '/tareas', name: 'tasks', component: Pending, meta: defineMeta({ title: 'Tareas', section: 'tareas' }) },
  { path: '/super', name: 'shopping', component: Pending, meta: defineMeta({ title: 'Súper', section: 'super' }) },
  {
    path: '/cocina/inicio',
    name: 'kitchen-setup',
    component: Pending,
    meta: defineMeta({ title: 'Cocina de la casa', section: 'super' }),
  },
  { path: '/negocio', name: 'business', component: Pending, meta: defineMeta({ title: 'Negocio', section: 'negocio' }) },
  {
    path: '/negocio/agregar',
    name: 'business-add',
    component: Pending,
    meta: defineMeta({ title: 'Agregar emprendimiento', section: 'casa' }),
  },

  // Personal, team and assistant
  { path: '/agenda', name: 'agenda', component: Pending, meta: defineMeta({ title: 'Mi agenda', section: 'agenda' }) },
  { path: '/equipo', name: 'team', component: Pending, meta: defineMeta({ title: 'Equipo', section: 'hoy' }) },
  { path: '/asistente', name: 'assistant', component: Pending, meta: defineMeta({ title: 'Asistente', section: 'hoy' }) },
  { path: '/receta/:id', name: 'recipe', component: Pending, meta: defineMeta({ title: 'Receta', section: 'super' }) },

  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/views/NotFoundView.vue'),
    meta: defineMeta({ title: 'No encontramos esta página', public: true, layout: 'bare' }),
  },
]
