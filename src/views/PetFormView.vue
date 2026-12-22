<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { ChevronLeft, Trash2 } from 'lucide-vue-next'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppDialog from '@/components/ui/AppDialog.vue'
import ChoiceChips from '@/components/ui/ChoiceChips.vue'
import FormField from '@/components/ui/FormField.vue'
import TextAreaField from '@/components/ui/TextAreaField.vue'
import { approxBirthDate, nextPetColor, petNameError, type PetKind, type PetSex } from '@/domain/pets'
import { useCareStore, type Pet } from '@/stores/care'
import { useToastStore } from '@/stores/toast'

const route = useRoute()
const router = useRouter()
const care = useCareStore()
const toasts = useToastStore()
const { pets, today } = storeToRefs(care)

care.load()

const editingId = computed(() => (route.name === 'pet-edit' ? String(route.params.id) : null))
const editing = computed(() => (editingId.value ? care.petById(editingId.value) : null))

type AgeMode = 'date' | 'approx' | 'unknown'

const name = ref('')
const kind = ref<PetKind>('dog')
const sex = ref<PetSex>(null)
const breed = ref('')
const ageMode = ref<AgeMode>('unknown')
const birthDate = ref('')
const approxYears = ref('')
const sterilized = ref<boolean | null>(null)
const specialCare = ref('')
const vetName = ref('')
const vetPhone = ref('')
const notes = ref('')

const nameError = ref('')
const ageError = ref('')
const formError = ref('')
const saving = ref(false)

function fill(pet: Pet) {
  name.value = pet.name
  kind.value = pet.kind
  sex.value = pet.sex
  breed.value = pet.breed ?? ''
  ageMode.value = pet.birthDate ? (pet.birthDateApprox ? 'approx' : 'date') : 'unknown'
  birthDate.value = pet.birthDate && !pet.birthDateApprox ? pet.birthDate : ''
  approxYears.value = pet.birthDate && pet.birthDateApprox
    ? String(Math.round((Date.parse(today.value) - Date.parse(pet.birthDate)) / (365.25 * 86_400_000)))
    : ''
  sterilized.value = pet.sterilized
  specialCare.value = pet.specialCare ?? ''
  vetName.value = pet.vetName ?? ''
  vetPhone.value = pet.vetPhone ?? ''
  notes.value = pet.notes ?? ''
}

// Fill the form once the pet is loaded (direct visits load it after mount).
watch(editing, (pet) => pet && fill(pet), { immediate: true })

const KINDS = [
  { value: 'dog' as PetKind, label: 'Perro' },
  { value: 'cat' as PetKind, label: 'Gato' },
  { value: 'other' as PetKind, label: 'Otra' },
]
const SEXES = [
  { value: 'female' as PetSex, label: 'Hembra' },
  { value: 'male' as PetSex, label: 'Macho' },
  { value: null as PetSex, label: 'No sé' },
]
const AGE_MODES = [
  { value: 'date' as AgeMode, label: 'Sé cuándo nació' },
  { value: 'approx' as AgeMode, label: 'Sé más o menos su edad' },
  { value: 'unknown' as AgeMode, label: 'No sé' },
]
const YES_NO = [
  { value: true as boolean | null, label: 'Sí' },
  { value: false as boolean | null, label: 'No' },
  { value: null as boolean | null, label: 'No sé' },
]

function birthFields(): { birthDate: string | null; birthDateApprox: boolean } | null {
  ageError.value = ''
  if (ageMode.value === 'date') {
    if (!birthDate.value || birthDate.value > today.value) {
      ageError.value = 'Elige una fecha que ya pasó.'
      return null
    }
    return { birthDate: birthDate.value, birthDateApprox: false }
  }
  if (ageMode.value === 'approx') {
    const years = Number(approxYears.value.replace(',', '.'))
    if (!Number.isFinite(years) || years <= 0 || years > 40) {
      ageError.value = 'Escribe los años, por ejemplo 5.'
      return null
    }
    return { birthDate: approxBirthDate(years, today.value), birthDateApprox: true }
  }
  return { birthDate: null, birthDateApprox: false }
}

async function save() {
  nameError.value = petNameError(name.value)
  const birth = birthFields()
  formError.value = ''
  if (nameError.value || !birth) return

  saving.value = true
  const result = await care.savePet(
    {
      name: name.value,
      kind: kind.value,
      sex: sex.value,
      breed: breed.value,
      ...birth,
      sterilized: sterilized.value,
      specialCare: specialCare.value,
      vetName: vetName.value,
      vetPhone: vetPhone.value,
      notes: notes.value,
      color: editing.value?.color ?? nextPetColor(pets.value.map((p) => p.color)),
    },
    editingId.value ?? undefined,
  )
  saving.value = false
  if (!result.ok) {
    formError.value = result.message
    return
  }
  toasts.show({ message: editingId.value ? 'Guardamos los cambios.' : `Agregamos a ${result.data.name}.` })
  await router.replace(editingId.value ? `/mascotas/${result.data.id}/perfil` : `/mascotas/${result.data.id}`)
}

// Delete -------------------------------------------------------------------------------
const deleteOpen = ref(false)
const deleting = ref(false)

async function confirmDelete() {
  const pet = editing.value
  if (!pet) return
  deleting.value = true
  const result = await care.deletePet(pet.id)
  deleting.value = false
  deleteOpen.value = false
  if (!result.ok) {
    toasts.show({ message: result.message, tone: 'error' })
    return
  }
  toasts.show({ message: `Borramos a ${pet.name}.` })
  await router.replace('/mascotas')
}

const backTo = computed(() => (editingId.value ? `/mascotas/${editingId.value}/perfil` : '/mascotas'))
const sterilizedLegend = computed(() => (sex.value === 'female' ? '¿Está esterilizada?' : '¿Está esterilizado?'))
</script>

<template>
  <RouterLink :to="backTo" class="back"><ChevronLeft :size="20" aria-hidden="true" />Cancelar</RouterLink>

  <div class="form-page">
    <h1>{{ editing ? `Editar a ${editing.name}` : 'Agregar mascota' }}</h1>
    <p v-if="!editing" class="muted">Solo necesitas su nombre y qué es. Lo demás lo puedes completar después.</p>

    <AppCard as="form" padding="lg" class="pet-form" novalidate @submit.prevent="save">
      <FormField v-model="name" label="¿Cómo se llama?" :maxlength="40" autocomplete="off" required :error="nameError" />
      <ChoiceChips v-model="kind" legend="¿Qué es?" :options="KINDS" />
      <ChoiceChips v-model="sex" legend="Sexo" hint="(opcional)" :options="SEXES" />
      <FormField v-model="breed" label="Raza (opcional)" :maxlength="60" autocomplete="off" />

      <div class="pet-form__group">
        <ChoiceChips v-model="ageMode" legend="Edad" hint="(opcional)" :options="AGE_MODES" />
        <FormField
          v-if="ageMode === 'date'"
          v-model="birthDate"
          label="Fecha de nacimiento"
          type="date"
          :error="ageError"
        />
        <FormField
          v-if="ageMode === 'approx'"
          v-model="approxYears"
          label="¿Cuántos años tiene, más o menos?"
          inputmode="decimal"
          autocomplete="off"
          :error="ageError"
        />
      </div>

      <ChoiceChips v-model="sterilized" :legend="sterilizedLegend" hint="(opcional)" :options="YES_NO" />

      <TextAreaField
        v-model="specialCare"
        label="Cuidados especiales"
        optional
        hint="Alergias, comida que no puede comer, miedos. También lo verá quien cuide a tu mascota."
        :maxlength="500"
      />

      <div class="pet-form__group">
        <h2 class="pet-form__subtitle">Veterinario <span class="muted">(opcional)</span></h2>
        <FormField v-model="vetName" label="Nombre" :maxlength="80" autocomplete="off" />
        <FormField v-model="vetPhone" label="Teléfono" type="tel" inputmode="tel" autocomplete="off" :maxlength="30" />
      </div>

      <TextAreaField v-model="notes" label="Notas" optional :maxlength="1000" />

      <p class="pet-form__disclaimer">HomeSync no usa estos datos para calcular medicinas.</p>
      <p v-if="formError" class="pet-form__error" role="alert">{{ formError }}</p>
      <AppButton type="submit" size="lg" block :loading="saving">
        {{ editing ? 'Guardar cambios' : 'Agregar mascota' }}
      </AppButton>
    </AppCard>

    <AppButton v-if="editing" variant="ghost" class="delete" @click="deleteOpen = true">
      <Trash2 :size="20" aria-hidden="true" />Borrar a {{ editing.name }}
    </AppButton>
  </div>

  <AppDialog
    v-model:open="deleteOpen"
    :title="`¿Borrar a ${editing?.name ?? ''}?`"
    description="También se borrarán sus medicinas y su historial."
  >
    <template #actions>
      <AppButton variant="ghost" @click="deleteOpen = false">Cancelar</AppButton>
      <AppButton variant="danger" :loading="deleting" @click="confirmDelete">Borrar</AppButton>
    </template>
  </AppDialog>
</template>

<style scoped>
.back {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  align-self: flex-start;
  min-height: var(--touch-min);
  color: var(--color-ink-soft);
  text-decoration: none;
}

.form-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 100%;
  max-width: 680px;
}

.form-page h1 {
  font-size: var(--text-3xl);
}

.pet-form {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.pet-form__group {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.pet-form__subtitle {
  font-size: var(--text-md);
}

.pet-form__disclaimer {
  font-size: var(--text-sm);
  color: var(--color-ink-muted);
}

.pet-form__error {
  font-weight: 800;
  color: var(--status-late-ink);
}

.delete {
  align-self: flex-start;
  color: var(--status-late-ink);
}

@media (max-width: 719px) {
  .form-page h1 {
    font-size: 1.75rem;
  }
}
</style>
