/**
 * Date and time formatting for the UI, in Guatemalan Spanish.
 * All functions take the household's time zone so the same instant reads the
 * same for everyone in the house, wherever their phone is set.
 */
export const DEFAULT_TIME_ZONE = 'America/Guatemala'

interface ZonedParts {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  weekday: number // 0 = Sunday
}

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]
const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
}

const partsFormatters = new Map<string, Intl.DateTimeFormat>()

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let f = partsFormatters.get(timeZone)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      weekday: 'short',
      hourCycle: 'h23',
    })
    partsFormatters.set(timeZone, f)
  }
  return f
}

/** Calendar fields of `date` as seen in `timeZone`. */
export function zonedParts(date: Date, timeZone = DEFAULT_TIME_ZONE): ZonedParts {
  const parts = Object.fromEntries(
    formatterFor(timeZone)
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  )
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour) % 24,
    minute: Number(parts.minute),
    weekday: WEEKDAY_INDEX[parts.weekday ?? 'Sun'] ?? 0,
  }
}

function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase('es') + text.slice(1)
}

/** "8:00 a.m.", "12:30 p.m." */
export function formatTime(date: Date, timeZone = DEFAULT_TIME_ZONE): string {
  const { hour, minute } = zonedParts(date, timeZone)
  const hour12 = hour % 12 === 0 ? 12 : hour % 12
  const suffix = hour < 12 ? 'a.m.' : 'p.m.'
  return `${hour12}:${String(minute).padStart(2, '0')} ${suffix}`
}

/** "Lunes 14 de diciembre" */
export function formatLongDate(date: Date, timeZone = DEFAULT_TIME_ZONE): string {
  const { weekday, day, month } = zonedParts(date, timeZone)
  return `${capitalize(WEEKDAYS[weekday] ?? '')} ${day} de ${MONTHS[month - 1] ?? ''}`
}

/** "¡Buenos días", "¡Buenas tardes" or "¡Buenas noches", by the local hour. */
export function greeting(date: Date, timeZone = DEFAULT_TIME_ZONE): string {
  const { hour } = zonedParts(date, timeZone)
  if (hour >= 5 && hour < 12) return '¡Buenos días'
  if (hour >= 12 && hour < 19) return '¡Buenas tardes'
  return '¡Buenas noches'
}

/** First letter of a display name, for avatars. */
export function initial(displayName: string): string {
  const trimmed = displayName.trim()
  return trimmed ? trimmed.charAt(0).toLocaleUpperCase('es') : '?'
}

// Local calendar dates ("YYYY-MM-DD") ---------------------------------------------

const SHORT_MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/** The household's calendar date for an instant, as YYYY-MM-DD. */
export function localISODate(date: Date, timeZone = DEFAULT_TIME_ZONE): string {
  const { year, month, day } = zonedParts(date, timeZone)
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function splitISODate(iso: string): { year: number; month: number; day: number } {
  const [year, month, day] = iso.split('-').map(Number)
  return { year: year ?? 1970, month: month ?? 1, day: day ?? 1 }
}

/** Adds days to a YYYY-MM-DD date (calendar arithmetic, no time zones involved). */
export function addDays(iso: string, days: number): string {
  const { year, month, day } = splitISODate(iso)
  const d = new Date(Date.UTC(year, month - 1, day + days))
  return d.toISOString().slice(0, 10)
}

/** Whole days from `from` to `to` (both YYYY-MM-DD). */
export function daysBetween(from: string, to: string): number {
  const a = splitISODate(from)
  const b = splitISODate(to)
  return Math.round((Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / 86_400_000)
}

/** 0 = Sunday, for a YYYY-MM-DD date. */
export function weekdayOf(iso: string): number {
  const { year, month, day } = splitISODate(iso)
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay()
}

/** "24 dic" */
export function formatShortDate(iso: string): string {
  const { month, day } = splitISODate(iso)
  return `${day} ${SHORT_MONTHS[month - 1] ?? ''}`
}

/** "24 de diciembre" */
export function formatDayMonth(iso: string): string {
  const { month, day } = splitISODate(iso)
  return `${day} de ${MONTHS[month - 1] ?? ''}`
}

/** "marzo de 2023" */
export function formatMonthYear(iso: string): string {
  const { year, month } = splitISODate(iso)
  return `${MONTHS[month - 1] ?? ''} de ${year}`
}

/** "Sábado 12" for history headings. */
export function formatWeekdayDay(iso: string): string {
  const { day } = splitISODate(iso)
  return `${capitalize(WEEKDAYS[weekdayOf(iso)] ?? '')} ${day}`
}

/** A schedule time "08:00" or "20:05:00" → "8:00 a.m." / "8:05 p.m." */
export function formatClock(time: string): string {
  const [h = 0, m = 0] = time.split(':').map(Number)
  const hour12 = h % 12 === 0 ? 12 : h % 12
  return `${hour12}:${String(m).padStart(2, '0')} ${h < 12 ? 'a.m.' : 'p.m.'}`
}
