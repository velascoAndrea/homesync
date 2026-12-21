<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { LogOut, UserMinus, UserPlus } from 'lucide-vue-next'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppDialog from '@/components/ui/AppDialog.vue'
import FormField from '@/components/ui/FormField.vue'
import IconButton from '@/components/ui/IconButton.vue'
import MemberAvatar from '@/components/ui/MemberAvatar.vue'
import { displayNameError, houseNameError } from '@/domain/invite'
import type { MemberSummary } from '@/services/households'
import { useHouseholdStore } from '@/stores/household'
import { useSessionStore } from '@/stores/session'
import { useToastStore } from '@/stores/toast'

const router = useRouter()
const session = useSessionStore()
const households = useHouseholdStore()
const toasts = useToastStore()
const { user } = storeToRefs(session)
const { household, members, me, isCreator, isAlone } = storeToRefs(households)

const houseName = computed(() => household.value?.name ?? '')

// Someone may have joined or left since the household was loaded.
onMounted(() => households.load(true))

/** Me first, then everyone else in the order they joined. */
const people = computed(() => {
  const mine = me.value
  return mine ? [mine, ...members.value.filter((m) => m.id !== mine.id)] : members.value
})

function roleLabel(m: MemberSummary): string {
  if (m.userId === household.value?.createdBy) return 'Creó la casa'
  if (m.role === 'creator') return 'A cargo de la casa'
  return ''
}

// Rename the house -----------------------------------------------------------
const renameOpen = ref(false)
const renameValue = ref('')
const renameError = ref('')
const renaming = ref(false)

function openRename() {
  renameValue.value = houseName.value
  renameError.value = ''
  renameOpen.value = true
}

async function saveRename() {
  renameError.value = houseNameError(renameValue.value)
  if (renameError.value) return
  renaming.value = true
  const result = await households.rename(renameValue.value)
  renaming.value = false
  if (!result.ok) {
    renameError.value = result.message
    return
  }
  renameOpen.value = false
  toasts.show({ message: 'Listo, cambiamos el nombre de la casa.' })
}

// Change my name -------------------------------------------------------------
const nameOpen = ref(false)
const nameValue = ref('')
const nameError = ref('')
const savingName = ref(false)

function openName() {
  nameValue.value = me.value?.displayName ?? ''
  nameError.value = ''
  nameOpen.value = true
}

async function saveName() {
  nameError.value = displayNameError(nameValue.value)
  if (nameError.value) return
  savingName.value = true
  const result = await households.updateMyName(nameValue.value)
  savingName.value = false
  if (!result.ok) {
    nameError.value = result.message
    return
  }
  nameOpen.value = false
  toasts.show({ message: 'Listo, cambiamos tu nombre.' })
}

// Remove someone (creator only) -------------------------------------------------
const peopleTitle = ref<HTMLElement | null>(null)
const removing = ref<MemberSummary | null>(null)
const removeOpen = ref(false)
const removeBusy = ref(false)

function askRemove(m: MemberSummary) {
  removing.value = m
  removeOpen.value = true
}

async function confirmRemove() {
  const target = removing.value
  if (!target) return
  removeBusy.value = true
  const result = await households.removeMember(target.id)
  removeBusy.value = false
  removeOpen.value = false
  // The button that opened the dialog is gone: keep keyboard focus on the list.
  peopleTitle.value?.focus()
  toasts.show(
    result.ok
      ? { message: `Quitaste a ${target.displayName} de la casa.` }
      : { message: result.message, tone: 'error' },
  )
}

// Leave -------------------------------------------------------------------------
const leaveOpen = ref(false)
const leaving = ref(false)

async function confirmLeave() {
  leaving.value = true
  const result = await households.leave()
  leaving.value = false
  leaveOpen.value = false
  // On success the shell shows the message and opens /crear-casa (households.lastExit).
  if (!result.ok) toasts.show({ message: result.message, tone: 'error' })
}

// Sign out ----------------------------------------------------------------------
const signingOut = ref(false)

async function signOut() {
  signingOut.value = true
  await session.signOut()
  households.reset()
  await router.replace({ name: 'welcome' })
}
</script>

<template>
  <div class="house__header">
    <h1>{{ houseName }}</h1>
    <AppButton variant="secondary" @click="openRename">Cambiar nombre de la casa</AppButton>
  </div>

  <div class="house__columns">
    <AppCard as="section" padding="lg" class="people" aria-labelledby="people-title">
      <h2 id="people-title" ref="peopleTitle" class="people__title" tabindex="-1">Quiénes viven aquí</h2>
      <ul class="people__list">
        <li v-for="m in people" :key="m.id" class="person">
          <MemberAvatar :name="m.displayName" :color="m.color" :size="44" />
          <span class="person__text">
            <span class="person__name">{{ m.displayName }}{{ m.id === me?.id ? ' (tú)' : '' }}</span>
            <span v-if="roleLabel(m)" class="person__role">{{ roleLabel(m) }}</span>
          </span>
          <IconButton
            v-if="isCreator && m.id !== me?.id"
            :label="`Quitar a ${m.displayName} de la casa`"
            @click="askRemove(m)"
          >
            <UserMinus :size="22" />
          </IconButton>
        </li>
      </ul>
      <AppButton to="/invitar" size="lg" block>
        <UserPlus :size="20" aria-hidden="true" />Invitar a alguien
      </AppButton>
    </AppCard>

    <section class="account" aria-labelledby="account-title">
      <h2 id="account-title" class="visually-hidden">Tu cuenta</h2>
      <p class="account__email">
        Entraste con <strong>{{ user?.email }}</strong>
      </p>
      <button type="button" class="account__action" @click="openName">Cambiar mi nombre</button>
      <button type="button" class="account__action account__action--danger" @click="leaveOpen = true">
        Salir de esta casa
      </button>
      <button type="button" class="account__action account__action--muted" :disabled="signingOut" @click="signOut">
        <LogOut :size="18" aria-hidden="true" />Cerrar sesión
      </button>
    </section>
  </div>

  <AppDialog v-model:open="renameOpen" title="Cambiar nombre de la casa">
    <form id="rename-form" novalidate @submit.prevent="saveRename">
      <FormField v-model="renameValue" label="Nombre de la casa" :maxlength="60" required :error="renameError" />
    </form>
    <template #actions>
      <AppButton variant="ghost" @click="renameOpen = false">Cancelar</AppButton>
      <AppButton type="submit" form="rename-form" :loading="renaming">Guardar</AppButton>
    </template>
  </AppDialog>

  <AppDialog v-model:open="nameOpen" title="Cambiar mi nombre">
    <form id="name-form" novalidate @submit.prevent="saveName">
      <FormField
        v-model="nameValue"
        label="¿Cómo te llamamos?"
        hint="Así te verán los demás en la casa."
        :maxlength="40"
        required
        :error="nameError"
      />
    </form>
    <template #actions>
      <AppButton variant="ghost" @click="nameOpen = false">Cancelar</AppButton>
      <AppButton type="submit" form="name-form" :loading="savingName">Guardar</AppButton>
    </template>
  </AppDialog>

  <AppDialog
    v-model:open="removeOpen"
    :title="`¿Quitar a ${removing?.displayName ?? ''} de ${houseName}?`"
    description="Ya no podrá ver la casa. Lo que agregó se queda."
  >
    <template #actions>
      <AppButton variant="ghost" @click="removeOpen = false">Cancelar</AppButton>
      <AppButton variant="danger" :loading="removeBusy" @click="confirmRemove">Quitar</AppButton>
    </template>
  </AppDialog>

  <AppDialog
    v-model:open="leaveOpen"
    :title="isAlone ? `Eres la última persona en ${houseName}` : `¿Salir de ${houseName}?`"
    :description="
      isAlone
        ? 'Si sales, se borrará toda su información.'
        : 'Dejarás de ver la casa. Lo que agregaste se queda, y puedes volver con una invitación.'
    "
  >
    <template #actions>
      <AppButton variant="ghost" @click="leaveOpen = false">Cancelar</AppButton>
      <AppButton variant="danger" :loading="leaving" @click="confirmLeave">
        {{ isAlone ? 'Salir y borrar' : 'Salir' }}
      </AppButton>
    </template>
  </AppDialog>
</template>

<style scoped>
.house__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.house__header h1 {
  font-size: var(--text-4xl);
  line-height: 1.1;
}

.house__columns {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 20px;
}

.people {
  display: flex;
  flex: 1 1 400px;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.people__title {
  margin-bottom: 8px;
  font-size: 1.25rem;
}

.people__title:focus {
  outline: none;
}

.people__list {
  margin: 0 0 8px;
  padding: 0;
  list-style: none;
}

.person {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 64px;
  padding: 10px 0;
  border-bottom: 1px solid var(--color-divider);
}

.person:last-child {
  border-bottom: none;
}

.person__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.person__name {
  font-weight: 900;
  overflow-wrap: anywhere;
}

.person__role {
  font-size: var(--text-sm);
  font-weight: 700;
  color: var(--color-ink-muted);
}

.account {
  display: flex;
  flex: 1 1 400px;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding: 0 6px;
}

.account__email {
  margin-bottom: 8px;
  color: var(--color-ink-muted);
  overflow-wrap: anywhere;
}

.account__email strong {
  color: var(--color-ink);
}

.account__action {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 48px;
  padding: 0;
  border: none;
  background: none;
  color: var(--color-ink);
  font-weight: 800;
  text-align: left;
}

.account__action:hover {
  text-decoration: underline;
}

.account__action--danger {
  font-weight: 900;
  color: var(--status-late-ink);
}

.account__action--muted {
  color: var(--color-ink-muted);
}

@media (max-width: 719px) {
  .house__header h1 {
    font-size: 1.75rem;
  }
}
</style>
