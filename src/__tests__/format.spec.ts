import { describe, expect, it } from 'vitest'
import { formatLongDate, formatTime, greeting, initial, zonedParts } from '@/domain/format'

// Guatemala is UTC-6 all year (no daylight saving time).
const gt = (iso: string) => new Date(`${iso}-06:00`)

describe('formatTime', () => {
  it('uses a.m. / p.m. like the design', () => {
    expect(formatTime(gt('2026-12-14T08:00:00'))).toBe('8:00 a.m.')
    expect(formatTime(gt('2026-12-14T20:05:00'))).toBe('8:05 p.m.')
  })

  it('handles noon and midnight', () => {
    expect(formatTime(gt('2026-12-14T12:30:00'))).toBe('12:30 p.m.')
    expect(formatTime(gt('2026-12-14T00:15:00'))).toBe('12:15 a.m.')
  })

  it("shows the household's time, not the device's", () => {
    // 02:00 UTC is still 8:00 p.m. of the day before in Guatemala.
    expect(formatTime(new Date('2026-12-15T02:00:00Z'))).toBe('8:00 p.m.')
    expect(formatTime(new Date('2026-12-15T02:00:00Z'), 'UTC')).toBe('2:00 a.m.')
  })
})

describe('formatLongDate', () => {
  it('matches "Lunes 14 de diciembre"', () => {
    expect(formatLongDate(gt('2026-12-14T09:00:00'))).toBe('Lunes 14 de diciembre')
  })

  it('uses the household day near midnight', () => {
    expect(formatLongDate(new Date('2026-12-20T03:00:00Z'))).toBe('Sábado 19 de diciembre')
  })
})

describe('greeting', () => {
  it('changes with the local hour', () => {
    expect(greeting(gt('2026-12-14T07:00:00'))).toBe('¡Buenos días')
    expect(greeting(gt('2026-12-14T15:00:00'))).toBe('¡Buenas tardes')
    expect(greeting(gt('2026-12-14T19:50:00'))).toBe('¡Buenas noches')
    expect(greeting(gt('2026-12-14T02:00:00'))).toBe('¡Buenas noches')
  })
})

describe('initial', () => {
  it('returns the first letter in upper case', () => {
    expect(initial('ana')).toBe('A')
    expect(initial('  Óscar ')).toBe('Ó')
    expect(initial('')).toBe('?')
  })
})

describe('zonedParts', () => {
  it('returns Sunday as 0', () => {
    expect(zonedParts(gt('2026-12-20T10:00:00')).weekday).toBe(0)
  })
})
