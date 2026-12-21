import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory } from 'vue-router'
import { buildRouter } from '@/router'
import { routes } from '@/router/routes'
import { provideHouseholds } from '@/stores/household'
import { provideAuth } from '@/stores/session'
import { createFakeAuth } from './fakeAuth'
import { casaLopez, createFakeHouseholds } from './fakeHouseholds'

const sofia = { id: 'u1', email: 'sofia@correo.com', name: 'Sofía' }

function setup(options: { signedIn: boolean; household?: typeof casaLopez | null }) {
  provideAuth(createFakeAuth({ user: options.signedIn ? sofia : null }).port)
  provideHouseholds(createFakeHouseholds(options.household ?? null).api)
  return buildRouter(createMemoryHistory())
}

describe('router guards', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('sends signed-out people to Bienvenida and remembers where they were going', async () => {
    const router = setup({ signedIn: false })
    await router.push('/mascotas/luna')
    expect(router.currentRoute.value.name).toBe('welcome')
    expect(router.currentRoute.value.query.next).toBe('/mascotas/luna')
  })

  it('does not add ?next for the default page', async () => {
    const router = setup({ signedIn: false })
    await router.push('/')
    expect(router.currentRoute.value.fullPath).toBe('/bienvenida')
  })

  it('lets a caregiver link open without an account', async () => {
    const router = setup({ signedIn: false })
    await router.push('/c/abc123')
    expect(router.currentRoute.value.name).toBe('caregiver-view')
  })

  it('takes signed-in people from Bienvenida to a safe next page', async () => {
    const router = setup({ signedIn: true, household: casaLopez })
    await router.push('/bienvenida?next=/tareas')
    expect(router.currentRoute.value.path).toBe('/tareas')

    await router.push('/bienvenida?next=https://malo.example')
    expect(router.currentRoute.value.path).toBe('/hoy')
  })

  it('sends people without a household to create one', async () => {
    const router = setup({ signedIn: true, household: null })
    await router.push('/hoy')
    expect(router.currentRoute.value.name).toBe('create-house')
    await router.push('/casa')
    expect(router.currentRoute.value.name).toBe('create-house')
  })

  it('lets people without a household open an invite', async () => {
    const router = setup({ signedIn: true, household: null })
    await router.push('/unirse/K7P42Q')
    expect(router.currentRoute.value.name).toBe('join')
    expect(router.currentRoute.value.params.code).toBe('K7P42Q')
    await router.push('/unirse')
    expect(router.currentRoute.value.name).toBe('join')
  })

  it('does not show "crear casa" to someone who already has one', async () => {
    const router = setup({ signedIn: true, household: casaLopez })
    await router.push('/crear-casa')
    expect(router.currentRoute.value.name).toBe('today')
  })

  it('sets the page title in Spanish', async () => {
    const router = setup({ signedIn: true, household: casaLopez })
    await router.push('/super')
    expect(document.title).toBe('Súper · HomeSync')
  })
})

describe('routes', () => {
  it('include every path from the spec', () => {
    const paths = routes.map((r) => r.path)
    const spec = [
      '/bienvenida',
      '/crear-casa',
      '/invitar',
      '/unirse/:code?',
      '/hoy',
      '/mascotas',
      '/mascotas/:id',
      '/mascotas/:id/perfil',
      '/mascotas/:id/tratamiento/nuevo',
      '/mascotas/:id/resumen-veterinario',
      '/cuidador/nuevo',
      '/c/:token',
      '/tareas',
      '/super',
      '/cocina/inicio',
      '/negocio',
      '/negocio/agregar',
      '/agenda',
      '/equipo',
      '/asistente',
      '/receta/:id',
      '/casa',
    ]
    for (const path of spec) expect(paths).toContain(path)
  })

  it('only the welcome, caregiver and 404 pages are public', () => {
    const publicNames = routes.filter((r) => r.meta?.public).map((r) => r.name)
    expect(publicNames.sort()).toEqual(['caregiver-view', 'not-found', 'welcome'])
  })
})
