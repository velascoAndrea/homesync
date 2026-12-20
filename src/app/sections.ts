import type { Component } from 'vue'
import { PawPrint, ShoppingCart, SquareCheck, Store, Sun } from 'lucide-vue-next'

export type SectionId = 'hoy' | 'mascotas' | 'tareas' | 'super' | 'negocio'

export interface Section {
  id: SectionId
  label: string
  path: string
  icon: Component
}

/** Main tabs, in the order shown in the top bar and the phone's bottom bar. */
export const SECTIONS: readonly Section[] = [
  { id: 'hoy', label: 'Hoy', path: '/hoy', icon: Sun },
  { id: 'mascotas', label: 'Mascotas', path: '/mascotas', icon: PawPrint },
  { id: 'tareas', label: 'Tareas', path: '/tareas', icon: SquareCheck },
  { id: 'super', label: 'Súper', path: '/super', icon: ShoppingCart },
  { id: 'negocio', label: 'Negocio', path: '/negocio', icon: Store },
]

/**
 * Tabs a member can see. "Negocio" only appears when the household has a
 * business and the member takes part in it.
 */
export function visibleSections(options: { showBusiness: boolean }): Section[] {
  return SECTIONS.filter((s) => s.id !== 'negocio' || options.showBusiness)
}
