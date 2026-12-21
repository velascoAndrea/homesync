import type { RouteLocationNormalizedLoaded, RouteLocationNormalized } from 'vue-router'
import type { SectionId } from '@/app/sections'

/**
 * Route metadata used by HomeSync. Vue Router 5 re-exports RouteMeta under an
 * alias, so module augmentation does not reach it; routes declare their meta
 * with `defineMeta` and read it back with `metaOf`.
 */
export interface AppRouteMeta {
  /** RouteMeta is an open record; keep this type assignable to it. */
  [key: string | symbol]: unknown
  /** Page title (Spanish); the document title becomes "<title> · HomeSync". */
  title?: string
  /** Tab highlighted in the top bar. */
  section?: SectionId | 'agenda' | 'casa'
  /** Reachable without signing in. */
  public?: boolean
  /** 'shell' = top bar + tabs (default); 'bare' = full-screen page. */
  layout?: 'shell' | 'bare'
  /**
   * Signed-in routes: 'required' (default) sends people without a household to
   * /crear-casa; 'none' sends people who have one to /hoy; 'any' allows both.
   */
  household?: 'required' | 'none' | 'any'
}

export function defineMeta(meta: AppRouteMeta): AppRouteMeta {
  return meta
}

export function metaOf(route: RouteLocationNormalized | RouteLocationNormalizedLoaded): AppRouteMeta {
  return route.meta as AppRouteMeta
}
