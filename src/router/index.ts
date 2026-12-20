import { createRouter, createWebHistory, type Router, type RouterHistory } from 'vue-router'
import { safeNextPath } from '@/domain/navigation'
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
    if (!metaOf(to).public && !session.isSignedIn) {
      const next = to.fullPath === '/hoy' ? undefined : to.fullPath
      return { name: 'welcome', query: next ? { next } : {} }
    }
    return true
  })

  router.afterEach((to) => {
    const { title } = metaOf(to)
    document.title = title ? `${title} · HomeSync` : 'HomeSync'
  })

  return router
}
