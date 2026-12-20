import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory } from 'vue-router'
import { buildRouter } from '@/router'
import { routes } from '@/router/routes'
import { provideAuth } from '@/stores/session'
import { createFakeAuth } from './fakeAuth'

const signedIn = { id: 'u1', email: 'sofia@correo.com', name: 'Sofía' }

describe('router guards', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('sends signed-out people to Bienvenida and remembers where they were going', async () => {
    provideAuth(createFakeAuth().port)
    const router = buildRouter(createMemoryHistory())
    await router.push('/mascotas/luna')
    expect(router.currentRoute.value.name).toBe('welcome')
    expect(router.currentRoute.value.query.next).toBe('/mascotas/luna')
  })

  it('does not add ?next for the default page', async () => {
    provideAuth(createFakeAuth().port)
    const router = buildRouter(createMemoryHistory())
    await router.push('/')
    expect(router.currentRoute.value.fullPath).toBe('/bienvenida')
  })

  it('lets a caregiver link open without an account', async () => {
    provideAuth(createFakeAuth().port)
    const router = buildRouter(createMemoryHistory())
    await router.push('/c/abc123')
    expect(router.currentRoute.value.name).toBe('caregiver-view')
  })

  it('takes signed-in people from Bienvenida to a safe next page', async () => {
    provideAuth(createFakeAuth({ user: signedIn }).port)
    const router = buildRouter(createMemoryHistory())
    await router.push('/bienvenida?next=/tareas')
    expect(router.currentRoute.value.path).toBe('/tareas')

    await router.push('/bienvenida?next=https://malo.example')
    expect(router.currentRoute.value.path).toBe('/hoy')
  })

  it('sets the page title in Spanish', async () => {
    provideAuth(createFakeAuth({ user: signedIn }).port)
    const router = buildRouter(createMemoryHistory())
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
      '/unirse/:code',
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
