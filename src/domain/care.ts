/**
 * Care schedules and the day's care events, as the UI shows them.
 * HomeSync only reminds and records what people write: nothing here reads or
 * interprets instructions, medicines or doses.
 */
import { addDays, daysBetween, formatClock, formatDayMonth, formatShortDate, formatTime, weekdayOf } from './format'

export type CareKind = 'medicine' | 'care'

export interface CareSlot {
  time: string // "HH:MM"
  assignee: string | null // user id, or null = anyone
}

/** A pending event becomes "Sin confirmar" this long after its time. */
export const UNCONFIRMED_AFTER_HOURS = 3

export type EventState = 'done' | 'upcoming' | 'due' | 'unconfirmed'

/**
 * done: someone confirmed it. upcoming: before its time. due: its time came
 * (up to 3 h). unconfirmed: nobody recorded it, which does not mean it was not given.
 */
export function eventState(event: { status: string; dueAt: string }, now: Date): EventState {
  if (event.status === 'done') return 'done'
  const due = Date.parse(event.dueAt)
  if (now.getTime() < due) return 'upcoming'
  if (now.getTime() < due + UNCONFIRMED_AFTER_HOURS * 3_600_000) return 'due'
  return 'unconfirmed'
}

const DAY_SHORT = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']

function joinList(items: string[]): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`
}

/** "Todos los días", "Lun, mié y vie" */
export function daysLabel(days: number[] | null): string {
  if (!days || days.length === 7) return 'Todos los días'
  const sorted = [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)) // Monday first
  const text = joinList(sorted.map((d) => DAY_SHORT[d] ?? ''))
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** "Todos los días · hasta el 24 dic" / "... · sin fecha de fin" */
export function scheduleLine(schedule: { days: number[] | null; endDate: string | null }): string {
  const until = schedule.endDate ? `hasta el ${formatShortDate(schedule.endDate)}` : 'sin fecha de fin'
  return `${daysLabel(schedule.days)} · ${until}`
}

/** How many reminders a schedule makes in total, or null when it has no end. */
export function countDoses(schedule: {
  slots: CareSlot[]
  days: number[] | null
  startDate: string
  endDate: string | null
}): number | null {
  if (!schedule.endDate) return null
  const total = daysBetween(schedule.startDate, schedule.endDate) + 1
  if (total <= 0) return 0
  let matchingDays = 0
  for (let i = 0; i < total; i++) {
    const day = addDays(schedule.startDate, i)
    if (!schedule.days || schedule.days.includes(weekdayOf(day))) matchingDays++
  }
  return matchingDays * schedule.slots.length
}

/** "Así quedará: 2 recordatorios al día, del 10 al 24 de diciembre (30 dosis). Les avisaremos a todos." */
export function scheduleSummary(schedule: {
  kind: CareKind
  slots: CareSlot[]
  days: number[] | null
  startDate: string
  endDate: string | null
  notifyAll: boolean
  notifyNames: string[]
}): string {
  const n = schedule.slots.length
  const perDay = `${n} ${n === 1 ? 'recordatorio' : 'recordatorios'}`
  const when = schedule.days && schedule.days.length < 7 ? `los ${daysLabel(schedule.days).toLowerCase()}` : 'al día'
  const range = rangeText(schedule.startDate, schedule.endDate)
  const count = countDoses(schedule)
  const unit = schedule.kind === 'medicine' ? 'dosis' : count === 1 ? 'vez' : 'veces'
  const total = count === null ? '' : ` (${count} ${unit})`
  const who = schedule.notifyAll
    ? 'Les avisaremos a todos.'
    : schedule.notifyNames.length
      ? `Le avisaremos a ${joinList(schedule.notifyNames)}.`
      : 'No le avisaremos a nadie.'
  return `${perDay} ${when}, ${range}${total}. ${who}`
}

/** "del 10 al 24 de diciembre", "del 28 de diciembre al 10 de enero", "solo el 24 de diciembre". */
export function rangeText(startDate: string, endDate: string | null): string {
  if (!endDate) return `desde el ${formatDayMonth(startDate)}, sin fecha de fin`
  if (startDate === endDate) return `solo el ${formatDayMonth(startDate)}`
  if (startDate.slice(0, 7) === endDate.slice(0, 7)) return `del ${Number(startDate.slice(8))} al ${formatDayMonth(endDate)}`
  return `del ${formatDayMonth(startDate)} al ${formatDayMonth(endDate)}`
}

/** "3 de 4 listos", "Todo listo", "Nada por hoy" */
export function progressLabel(states: EventState[]): string {
  if (!states.length) return 'Nada por hoy'
  const done = states.filter((s) => s === 'done').length
  return done === states.length ? 'Todo listo' : `${done} de ${states.length} listos`
}

/** "Luis ya se la dio a las 8:05" / "Ya se la diste a las 8:05" / "Ana ya lo hizo a las 6:10" */
export function alreadyDoneText(options: {
  kind: CareKind
  doneByName: string | null
  doneAt: string
  isMe: boolean
  timeZone?: string
}): string {
  const time = formatTime(new Date(options.doneAt), options.timeZone)
  if (options.kind === 'medicine') {
    return options.isMe ? `Ya se la diste a las ${time}` : `${options.doneByName ?? 'Alguien'} ya se la dio a las ${time}`
  }
  return options.isMe ? `Ya lo hiciste a las ${time}` : `${options.doneByName ?? 'Alguien'} ya lo hizo a las ${time}`
}

/** Sorted slot times for display: "8:00 a.m. y 8:00 p.m." */
export function slotsLabel(slots: CareSlot[]): string {
  return joinList([...slots].sort((a, b) => a.time.localeCompare(b.time)).map((s) => formatClock(s.time)))
}

/** Validates the treatment form; returns a message per field, or {}. */
export function scheduleErrors(form: {
  name: string
  slots: CareSlot[]
  days: number[] | null
  startDate: string
  endDate: string | null
}): Partial<Record<'name' | 'slots' | 'days' | 'endDate', string>> {
  const errors: Partial<Record<'name' | 'slots' | 'days' | 'endDate', string>> = {}
  if (!form.name.trim()) errors.name = 'Escribe el nombre.'
  else if (form.name.trim().length > 60) errors.name = 'Usa 60 letras o menos.'
  if (!form.slots.length) errors.slots = 'Agrega al menos una hora.'
  else if (new Set(form.slots.map((s) => s.time)).size !== form.slots.length) errors.slots = 'Hay una hora repetida.'
  else if (form.slots.some((s) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(s.time))) errors.slots = 'Revisa las horas.'
  if (form.days && form.days.length === 0) errors.days = 'Elige al menos un día.'
  if (form.endDate && daysBetween(form.startDate, form.endDate) < 0) errors.endDate = 'La fecha de fin ya pasó.'
  return errors
}

/**
 * "Tu resumen" on Hoy, built from the day's events (no AI):
 * "A Luna le falta Antibiótico de las 8:00 p.m. Michi ya tiene todo listo por hoy."
 */
export function todaySummary(
  pets: Array<{ name: string; items: Array<{ name: string; time: string; state: EventState }> }>,
): string | null {
  const withItems = pets.filter((p) => p.items.length)
  if (!withItems.length) return null
  const sentences = withItems.slice(0, 3).map((pet) => {
    const pending = pet.items.filter((i) => i.state !== 'done').sort((a, b) => a.time.localeCompare(b.time))
    const next = pending[0]
    if (!next) return `${pet.name} ya tiene todo listo por hoy.`
    const extra = pending.length > 1 ? ` y ${pending.length - 1} ${pending.length === 2 ? 'cosa más' : 'cosas más'}` : ''
    return `A ${pet.name} le falta ${next.name} de las ${formatClock(next.time)}${extra}.`
  })
  const rest = withItems.length - 3
  if (rest > 0) sentences.push(`Y ${rest} ${rest === 1 ? 'mascota más' : 'mascotas más'}.`)
  return sentences.join(' ')
}
