import { createRouter, createWebHistory, type Router, type RouterHistory } from 'vue-router'
import { safeNextPath } from '@/domain/navigation'
import { useHouseholdStore } from '@/stores/household'
import { useSessionStore } from '@/stores/session'
import { metaOf } from './meta'
import { routes } from './routes'

/** Builds the router with its guards. Tests pass a memory history. */
export function buildRouter(history: RouterHistory = createWebHistory(import.meta.env.BASE_URL)): Router {
  const router = createRouter({
    history,
    routes,
    scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
  })

  router.beforeEach(async (to) => {
    const session = useSessionStore()
    await session.init()

    if (to.name === 'welcome' && session.isSignedIn) {
      return safeNextPath(to.query.next)
    }
    const meta = metaOf(to)
    if (!meta.public && !session.isSignedIn) {
      const next = to.fullPath === '/hoy' ? undefined : to.fullPath
      return { name: 'welcome', query: next ? { next } : {} }
    }
    if (meta.public || !session.isSignedIn) return true

    const households = useHouseholdStore()
    try {
      await households.load()
    } catch {
      // Never let a failed load block navigation.
    }
    // If the household could not be loaded (offline), let the page show its own state.
    if (households.status !== 'ready') return true

    const rule = meta.household ?? 'required'
    if (rule === 'required' && !households.hasHousehold) return { name: 'create-house' }
    if (rule === 'none' && households.hasHousehold) return { name: 'today' }
    return true
  })

  router.afterEach((to) => {
    const { title } = metaOf(to)
    document.title = title ? `${title} · HomeSync` : 'HomeSync'
  })

  return router
}
