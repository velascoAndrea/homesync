<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import { X } from 'lucide-vue-next'
import IconButton from './IconButton.vue'

/**
 * Accessible dialog built on the native <dialog> element: showModal() traps
 * focus, Esc closes it, and focus returns to the element that opened it.
 * On phones it opens as a bottom sheet.
 */
defineProps<{ title: string; description?: string }>()
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ close: [] }>()

const dialogRef = ref<HTMLDialogElement | null>(null)
const titleId = `dialog-title-${useId()}`
const descriptionId = `dialog-desc-${useId()}`

watch(
  open,
  async (isOpen) => {
    await nextTick()
    const el = dialogRef.value
    if (!el) return
    if (isOpen && !el.open) el.showModal()
    if (!isOpen && el.open) el.close()
  },
  { immediate: true },
)

function onClose() {
  if (open.value) open.value = false
  emit('close')
}

function onBackdropClick(event: MouseEvent) {
  if (event.target === dialogRef.value) open.value = false
}

onBeforeUnmount(() => dialogRef.value?.open && dialogRef.value.close())

</script>

<template>
  <dialog
    ref="dialogRef"
    class="dialog"
    :aria-labelledby="titleId"
    :aria-describedby="description ? descriptionId : undefined"
    @close="onClose"
    @click="onBackdropClick"
  >
    <div class="dialog__panel">
      <header class="dialog__header">
        <h2 :id="titleId" class="dialog__title">{{ title }}</h2>
        <IconButton label="Cerrar" @click="open = false"><X :size="22" /></IconButton>
      </header>
      <p v-if="description" :id="descriptionId" class="dialog__description">{{ description }}</p>
      <div class="dialog__body"><slot /></div>
      <footer v-if="$slots.actions" class="dialog__actions"><slot name="actions" /></footer>
    </div>
  </dialog>
</template>

<style scoped>
.dialog {
  width: min(560px, calc(100vw - 32px));
  max-height: calc(100dvh - 48px);
  padding: 0;
  border: none;
  border-radius: var(--radius-3xl);
  background: var(--color-surface);
  color: var(--color-ink);
  box-shadow: var(--shadow-raised);
}

.dialog::backdrop {
  background: rgba(35, 31, 51, 0.45);
}

.dialog__panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 20px 22px 22px;
}

.dialog__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.dialog__title {
  padding-top: 8px;
  font-size: var(--text-xl);
}

.dialog__description {
  color: var(--color-ink-muted);
}

.dialog__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
}

@media (max-width: 719px) {
  .dialog {
    width: 100vw;
    max-width: 100vw;
    margin: auto 0 0;
    border-radius: var(--radius-3xl) var(--radius-3xl) 0 0;
  }

  .dialog__panel {
    padding-bottom: calc(22px + env(safe-area-inset-bottom));
  }

  .dialog__actions {
    flex-direction: column-reverse;
  }

  .dialog__actions > :deep(*) {
    width: 100%;
  }
}
</style>
