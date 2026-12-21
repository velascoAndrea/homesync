<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { ChevronLeft, CircleCheck, Share2, UserPlus } from 'lucide-vue-next'
import AppButton from '@/components/ui/AppButton.vue'
import MemberAvatar from '@/components/ui/MemberAvatar.vue'
import StepIndicator from '@/components/ui/StepIndicator.vue'
import { formatLongDate } from '@/domain/format'
import { formatInviteCode, inviteLink, inviteShareText, spokenInviteCode } from '@/domain/invite'
import type { Invite } from '@/services/households'
import { useHouseholdStore } from '@/stores/household'
import { useToastStore } from '@/stores/toast'

const route = useRoute()
const households = useHouseholdStore()
const toasts = useToastStore()
const { household, me } = storeToRefs(households)

/** Right after creating the house: step 2 of 2 of the onboarding. */
const isOnboarding = computed(() => route.query.nuevo === '1')

const invite = ref<Invite | null>(null)
const loadError = ref('')
const loading = ref(true)
const shared = ref(false)

const link = computed(() => (invite.value ? inviteLink(window.location.origin, invite.value.code) : ''))
const expiresText = computed(() => {
  if (!invite.value) return ''
  const day = formatLongDate(new Date(invite.value.expiresAt), household.value?.timeZone)
  return `La invitación sirve hasta el ${day.charAt(0).toLocaleLowerCase('es')}${day.slice(1)}.`
})

async function loadInvite() {
  loading.value = true
  loadError.value = ''
  const result = await households.invite()
  loading.value = false
  if (result.ok) invite.value = result.data
  else loadError.value = result.message
}

onMounted(loadInvite)

async function copy(text: string, message: string) {
  try {
    await navigator.clipboard.writeText(text)
    toasts.show({ message })
    return true
  } catch {
    toasts.show({ message: 'No pudimos copiarlo. Mantén presionado el código para copiarlo.', tone: 'error' })
    return false
  }
}

async function share() {
  if (!invite.value || !household.value) return
  const text = inviteShareText({
    inviter: me.value?.displayName ?? '',
    household: household.value.name,
    link: link.value,
    code: invite.value.code,
  })
  const data = { title: `Invitación a ${household.value.name}`, text }
  if (typeof navigator.share === 'function' && (!navigator.canShare || navigator.canShare(data))) {
    try {
      await navigator.share(data)
      shared.value = true
    } catch (e) {
      if ((e as Error).name !== 'AbortError') await copyLink(text)
    }
    return
  }
  await copyLink(text)
}

async function copyLink(text: string) {
  if (await copy(text, 'Invitación copiada: pégala en WhatsApp o en un mensaje.')) shared.value = true
}

function copyCode() {
  if (invite.value) copy(formatInviteCode(invite.value.code), 'Código copiado.')
}
</script>

<template>
  <div class="invite">
    <div class="invite__inner">
      <div class="invite__top">
        <RouterLink v-if="!isOnboarding" to="/casa" class="invite__back">
          <ChevronLeft :size="20" aria-hidden="true" />Volver
        </RouterLink>
        <span v-else />
        <StepIndicator v-if="isOnboarding" :current="2" :total="2" />
      </div>

      <section class="invite__card" aria-labelledby="invite-title">
        <div class="invite__hero">
          <div class="invite__avatars" aria-hidden="true">
            <MemberAvatar :name="me?.displayName" :color="me?.color" :size="58" ring="var(--section-tareas-bg)" />
            <span class="invite__slot"><UserPlus :size="24" /></span>
            <span class="invite__slot"><UserPlus :size="24" /></span>
          </div>
          <h1 id="invite-title">¿Quién más vive contigo?</h1>
          <p>Mándales la invitación por WhatsApp o por mensaje. Un mismo enlace sirve para toda la casa.</p>
        </div>

        <div class="invite__body">
          <p v-if="loading" class="invite__loading" role="status">Preparando la invitación…</p>

          <div v-else-if="loadError" class="invite__failed" role="alert">
            <p>{{ loadError }}</p>
            <AppButton variant="soft" @click="loadInvite">Intentar de nuevo</AppButton>
          </div>

          <template v-else-if="invite">
            <AppButton size="lg" block @click="share">
              <Share2 :size="22" aria-hidden="true" />Compartir invitación
            </AppButton>

            <div class="invite__code">
              <div class="invite__code-text">
                <span class="invite__code-label" id="invite-code-label">O comparte este código</span>
                <span class="invite__code-value" aria-describedby="invite-code-label">
                  <span aria-hidden="true">{{ formatInviteCode(invite.code) }}</span>
                  <span class="visually-hidden">{{ spokenInviteCode(invite.code) }}</span>
                </span>
              </div>
              <AppButton variant="secondary" @click="copyCode">Copiar código</AppButton>
            </div>

            <p class="invite__expires">{{ expiresText }}</p>

            <div v-if="shared" class="invite__shared" role="status">
              <CircleCheck :size="20" aria-hidden="true" />
              Invitación compartida. Cuando alguien se una, lo verás en Casa.
            </div>
          </template>
        </div>
      </section>

      <div class="invite__actions">
        <template v-if="isOnboarding">
          <RouterLink to="/hoy" class="invite__done">Listo, ir a mi casa</RouterLink>
          <RouterLink to="/hoy" class="invite__skip">Ahora no</RouterLink>
        </template>
        <RouterLink v-else to="/casa" class="invite__done">Listo</RouterLink>
      </div>
    </div>
  </div>
</template>

<style scoped>
.invite {
  display: flex;
  justify-content: center;
  min-height: 100vh;
  min-height: 100dvh;
  padding: 40px 16px;
}

.invite__inner {
  display: flex;
  flex-direction: column;
  gap: 22px;
  width: 100%;
  max-width: 640px;
}

.invite__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: var(--touch-min);
}

.invite__back {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: var(--touch-min);
  color: var(--color-ink-soft);
  font-size: 0.9375rem;
  text-decoration: none;
}

.invite__card {
  overflow: hidden;
  border-radius: var(--radius-3xl);
  background: var(--color-surface);
  box-shadow: 0 1px 2px rgba(58, 38, 92, 0.06), 0 12px 36px rgba(58, 38, 92, 0.09);
}

.invite__hero {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 28px 28px 24px;
  background: var(--section-tareas-bg);
}

.invite__hero h1 {
  color: var(--section-tareas-strong);
}

.invite__hero p {
  color: #2d4a70;
}

.invite__avatars {
  display: flex;
}

.invite__avatars > * + * {
  margin-left: -10px;
}

.invite__slot {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 58px;
  height: 58px;
  border: 2.5px dashed #7da9e8;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.6);
  color: var(--section-tareas-ink);
}

.invite__body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 24px 28px 28px;
}

.invite__loading {
  color: var(--color-ink-muted);
  font-weight: 800;
}

.invite__failed {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  color: var(--status-late-ink);
  font-weight: 800;
}

.invite__code {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 18px;
  border-radius: 18px;
  background: var(--color-surface-muted);
}

.invite__code-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.invite__code-label {
  font-size: var(--text-sm);
  font-weight: 800;
  color: var(--color-ink-muted);
}

.invite__code-value {
  font-size: 1.875rem;
  font-weight: 900;
  letter-spacing: 0.16em;
  user-select: all;
}

.invite__expires {
  font-size: var(--text-sm);
  color: var(--color-ink-muted);
}

.invite__shared {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 14px;
  border-radius: var(--radius-md);
  background: var(--status-done-bg);
  color: var(--status-done-ink);
  font-size: 0.9375rem;
  font-weight: 800;
}

.invite__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.invite__done {
  display: flex;
  flex: 1 1 200px;
  align-items: center;
  justify-content: center;
  min-height: 54px;
  border-radius: var(--radius-lg);
  background: var(--color-ink);
  color: #ffffff;
  font-weight: 900;
  text-decoration: none;
}

.invite__done:hover {
  color: #ffffff;
  background: #3a3450;
}

.invite__skip {
  display: flex;
  flex: 0 1 140px;
  align-items: center;
  justify-content: center;
  min-height: 54px;
  border-radius: var(--radius-lg);
  color: var(--color-ink-muted);
  text-decoration: none;
}

@media (max-width: 719px) {
  .invite {
    padding: 16px 12px 32px;
  }

  .invite__hero,
  .invite__body {
    padding-inline: 20px;
  }

  .invite__hero h1 {
    font-size: 1.75rem;
  }
}
</style>
