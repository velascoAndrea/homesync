import type { MemberColor } from '@/app/memberColors'
import { addDays, daysBetween, formatMonthYear } from './format'

export type PetKind = 'dog' | 'cat' | 'other'
export type PetSex = 'female' | 'male' | null

export interface PetBasics {
  name: string
  kind: PetKind
  sex: PetSex
  breed: string | null
  birthDate: string | null
  birthDateApprox: boolean
}

/** "Perra", "Gato", "Mascota": the kind, in the pet's grammatical gender. */
export function kindLabel(kind: PetKind, sex: PetSex): string {
  if (kind === 'dog') return sex === 'female' ? 'Perra' : 'Perro'
  if (kind === 'cat') return sex === 'female' ? 'Gata' : 'Gato'
  return 'Mascota'
}

function fullYears(birthDate: string, today: string): number {
  const [by, bm, bd] = birthDate.split('-').map(Number) as [number, number, number]
  const [ty, tm, td] = today.split('-').map(Number) as [number, number, number]
  let years = ty - by
  if (tm < bm || (tm === bm && td < bd)) years -= 1
  return years
}

function fullMonths(birthDate: string, today: string): number {
  const [by, bm, bd] = birthDate.split('-').map(Number) as [number, number, number]
  const [ty, tm, td] = today.split('-').map(Number) as [number, number, number]
  let months = (ty - by) * 12 + (tm - bm)
  if (td < bd) months -= 1
  return Math.max(0, months)
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** "3 años", "8 meses", "Unos 5 años"; null without a date. */
export function ageLabel(birthDate: string | null, approx: boolean, today: string): string | null {
  if (!birthDate || daysBetween(birthDate, today) < 0) return null
  const years = fullYears(birthDate, today)
  if (approx) {
    const rounded = Math.round(daysBetween(birthDate, today) / 365.25)
    return rounded >= 1 ? `Unos ${plural(rounded, 'año', 'años')}` : 'Menos de un año'
  }
  if (years >= 1) return plural(years, 'año', 'años')
  const months = fullMonths(birthDate, today)
  return months >= 1 ? plural(months, 'mes', 'meses') : 'Menos de un mes'
}

/** "Nació en marzo de 2023", only for an exact date. */
export function birthLabel(birthDate: string | null, approx: boolean): string | null {
  return birthDate && !approx ? `Nació en ${formatMonthYear(birthDate)}` : null
}

/** The birth date stored for "unos N años". */
export function approxBirthDate(years: number, today: string): string {
  return addDays(today, -Math.round(years * 365.25))
}

/** "Perra · Labrador · 3 años" */
export function petSubtitle(pet: PetBasics, today: string): string {
  return [kindLabel(pet.kind, pet.sex), pet.breed?.trim() || null, ageLabel(pet.birthDate, pet.birthDateApprox, today)]
    .filter(Boolean)
    .join(' · ')
}

/** "12.5 kg", "11 kg" */
export function weightLabel(value: number, unit: 'kg' | 'lb'): string {
  const text = Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)))
  return `${text} ${unit}`
}

/** Parses what people type as a weight: "12,5" or "12.5". */
export function parseWeight(input: string): number | null {
  const n = Number(input.trim().replace(',', '.'))
  return Number.isFinite(n) && n > 0 && n < 1000 ? Math.round(n * 100) / 100 : null
}

/** A tel: link with only what a phone dials (digits and a leading +). */
export function telHref(phone: string): string | null {
  const cleaned = phone.trim().replace(/(?!^\+)[^\d]/g, '')
  return /\d{3,}/.test(cleaned) ? `tel:${cleaned}` : null
}

/** Pet header colors, in the order new pets get them (least used first). */
export const PET_COLORS: MemberColor[] = ['orchid', 'sky', 'mint', 'sun', 'peach', 'lilac']

export function nextPetColor(used: readonly string[]): MemberColor {
  let best: MemberColor = 'orchid'
  let bestCount = Infinity
  for (const color of PET_COLORS) {
    const count = used.filter((c) => c === color).length
    if (count < bestCount) {
      best = color
      bestCount = count
    }
  }
  return best
}

/** Error message for a pet name, or ''. */
export function petNameError(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) return 'Escribe su nombre.'
  if (trimmed.length > 40) return 'Usa 40 letras o menos.'
  return ''
}
