import { ref } from 'vue'
import { defineStore } from 'pinia'

/** Quick actions show "Deshacer" for this long instead of asking to confirm. */
export const UNDO_WINDOW_MS = 10_000
const PLAIN_TOAST_MS = 5_000

export interface ToastOptions {
  message: string
  /** When present, the toast shows a "Deshacer" button for UNDO_WINDOW_MS. */
  undo?: () => void | Promise<void>
  tone?: 'neutral' | 'error'
  durationMs?: number
}

export interface Toast extends Required<Pick<ToastOptions, 'message' | 'tone'>> {
  id: number
  undo?: () => void | Promise<void>
  durationMs: number
}

export const useToastStore = defineStore('toast', () => {
  const current = ref<Toast | null>(null)
  let timer: ReturnType<typeof setTimeout> | undefined
  let nextId = 1

  function dismiss() {
    clearTimeout(timer)
    current.value = null
  }

  function show(options: ToastOptions): Toast {
    clearTimeout(timer)
    const toast: Toast = {
      id: nextId++,
      message: options.message,
      tone: options.tone ?? 'neutral',
      undo: options.undo,
      durationMs: options.durationMs ?? (options.undo ? UNDO_WINDOW_MS : PLAIN_TOAST_MS),
    }
    current.value = toast
    timer = setTimeout(() => {
      if (current.value?.id === toast.id) current.value = null
    }, toast.durationMs)
    return toast
  }

  async function undo() {
    const toast = current.value
    if (!toast?.undo) return
    dismiss()
    await toast.undo()
  }

  return { current, show, dismiss, undo }
})
