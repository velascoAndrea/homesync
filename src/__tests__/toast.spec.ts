import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { UNDO_WINDOW_MS, useToastStore } from '@/stores/toast'

describe('toast store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.useFakeTimers()
  })
  afterEach(() => vi.useRealTimers())

  it('offers "Deshacer" for 10 seconds, then hides it', () => {
    const toasts = useToastStore()
    toasts.show({ message: 'Dosis confirmada', undo: () => undefined })
    expect(UNDO_WINDOW_MS).toBe(10_000)

    vi.advanceTimersByTime(UNDO_WINDOW_MS - 1)
    expect(toasts.current?.message).toBe('Dosis confirmada')

    vi.advanceTimersByTime(1)
    expect(toasts.current).toBeNull()
  })

  it('runs the undo once and closes the toast', async () => {
    const toasts = useToastStore()
    const undo = vi.fn<() => void>()
    toasts.show({ message: 'Comprado', undo })

    await toasts.undo()
    await toasts.undo()

    expect(undo).toHaveBeenCalledTimes(1)
    expect(toasts.current).toBeNull()
  })

  it('a new toast replaces the old one and keeps its own timer', () => {
    const toasts = useToastStore()
    toasts.show({ message: 'Uno', undo: () => undefined })
    vi.advanceTimersByTime(8_000)
    toasts.show({ message: 'Dos', undo: () => undefined })
    vi.advanceTimersByTime(5_000)
    expect(toasts.current?.message).toBe('Dos')
  })

  it('plain messages close sooner', () => {
    const toasts = useToastStore()
    toasts.show({ message: 'Guardado' })
    vi.advanceTimersByTime(5_000)
    expect(toasts.current).toBeNull()
  })
})
