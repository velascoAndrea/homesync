import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createPinia } from 'pinia'
import { House } from 'lucide-vue-next'
import AppButton from '@/components/ui/AppButton.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import FormField from '@/components/ui/FormField.vue'
import IconButton from '@/components/ui/IconButton.vue'
import TopBar from '@/layout/TopBar.vue'
import { useHouseholdStore } from '@/stores/household'
import { nextMemberColor } from '@/app/memberColors'
import { visibleSections } from '@/app/sections'

function testRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' }, meta: { section: 'hoy' } }],
  })
}

describe('IconButton', () => {
  it('always has an accessible name', () => {
    const wrapper = mount(IconButton, { props: { label: 'Cerrar' }, slots: { default: '<svg />' } })
    const button = wrapper.get('button')
    expect(button.attributes('aria-label')).toBe('Cerrar')
    expect(button.attributes('type')).toBe('button')
  })
})

describe('AppButton', () => {
  it('is a real <button> by default and a link with `to`', async () => {
    const router = testRouter()
    expect(mount(AppButton, { slots: { default: 'Guardar' } }).element.tagName).toBe('BUTTON')
    const link = mount(AppButton, {
      props: { to: '/hoy' },
      slots: { default: 'Ir a Hoy' },
      global: { plugins: [router] },
    })
    await router.isReady()
    expect(link.element.tagName).toBe('A')
    expect(link.attributes('href')).toBe('/hoy')
  })

  it('is busy and disabled while loading', () => {
    const wrapper = mount(AppButton, { props: { loading: true }, slots: { default: 'Entrar' } })
    expect(wrapper.attributes('aria-busy')).toBe('true')
    expect(wrapper.attributes('disabled')).toBeDefined()
  })
})

describe('FormField', () => {
  it('ties the label, hint and error to the input', async () => {
    const wrapper = mount(FormField, {
      props: { label: 'Correo electrónico', hint: 'Te mandamos un código', error: 'Falta el correo' },
    })
    const input = wrapper.get('input')
    const label = wrapper.get('label')
    expect(label.attributes('for')).toBe(input.attributes('id'))
    expect(input.attributes('aria-invalid')).toBe('true')
    const describedBy = input.attributes('aria-describedby') ?? ''
    expect(describedBy.split(' ')).toHaveLength(2)
    expect(wrapper.get('[role="alert"]').text()).toBe('Falta el correo')
  })

  it('supports v-model', async () => {
    const wrapper = mount(FormField, { props: { label: 'Nombre', modelValue: '' } })
    await wrapper.get('input').setValue('Sofía')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['Sofía'])
  })
})

describe('EmptyState', () => {
  it('shows one title, text and a single action', () => {
    const wrapper = mount(EmptyState, {
      props: { title: '¿Tienen mascotas?', text: 'Agrégalas para recordar sus medicinas.', icon: House },
      slots: { action: '<button>Agregar mascota</button>' },
    })
    expect(wrapper.get('h2').text()).toBe('¿Tienen mascotas?')
    expect(wrapper.findAll('button')).toHaveLength(1)
  })
})

describe('TopBar', () => {
  it('shows the house, members link and the tabs; hides Negocio when not taking part', async () => {
    const router = testRouter()
    await router.push('/hoy')
    const pinia = createPinia()
    const wrapper = mount(TopBar, { global: { plugins: [router, pinia] } })
    const household = useHouseholdStore()
    household.household = { id: 'h1', name: 'Casa López' }
    household.members = [
      { id: 'm1', userId: 'u1', displayName: 'Sofía', color: 'lilac', role: 'creator' },
      { id: 'm2', userId: 'u2', displayName: 'Ana', color: 'peach', role: 'member' },
    ]
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('Casa López')
    expect(wrapper.get('a[aria-label="Ver la casa y sus integrantes"]').attributes('href')).toBe('/casa')
    const tabs = wrapper.findAll('nav[aria-label="Secciones"] a').map((a) => a.text())
    expect(tabs).toEqual(['Hoy', 'Mascotas', 'Tareas', 'Súper'])
    expect(wrapper.get('a[aria-current="page"]').text()).toBe('Hoy')

    household.showBusiness = true
    await wrapper.vm.$nextTick()
    expect(wrapper.findAll('nav[aria-label="Secciones"] a')).toHaveLength(5)
  })
})

describe('app helpers', () => {
  it('visibleSections hides Negocio unless the person takes part', () => {
    expect(visibleSections({ showBusiness: false }).map((s) => s.id)).not.toContain('negocio')
    expect(visibleSections({ showBusiness: true }).map((s) => s.id)).toContain('negocio')
  })

  it('nextMemberColor picks the least used color', () => {
    expect(nextMemberColor([])).toBe('peach')
    expect(nextMemberColor(['peach'])).toBe('sky')
    expect(nextMemberColor(['peach', 'sky', 'orchid', 'mint', 'sun', 'lilac'])).toBe('peach')
  })
})
