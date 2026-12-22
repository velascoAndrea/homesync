import { describe, expect, it } from 'vitest'
import {
  alreadyDoneText,
  countDoses,
  daysLabel,
  eventState,
  progressLabel,
  rangeText,
  scheduleErrors,
  scheduleLine,
  scheduleSummary,
  slotsLabel,
  todaySummary,
} from '@/domain/care'
import {
  addDays,
  daysBetween,
  formatClock,
  formatShortDate,
  formatWeekdayDay,
  localISODate,
  weekdayOf,
} from '@/domain/format'
import {
  ageLabel,
  approxBirthDate,
  birthLabel,
  kindLabel,
  nextPetColor,
  parseWeight,
  petNameError,
  petSubtitle,
  telHref,
  weightLabel,
} from '@/domain/pets'

const slots = (...times: string[]) => times.map((time) => ({ time, assignee: null }))

describe('local dates', () => {
  it('uses the household day', () => {
    expect(localISODate(new Date('2026-12-21T03:00:00Z'))).toBe('2026-12-20')
  })

  it('does calendar arithmetic without time zones', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(daysBetween('2026-12-10', '2026-12-24')).toBe(14)
    expect(weekdayOf('2026-12-20')).toBe(0)
  })

  it('formats short dates, history headings and schedule times', () => {
    expect(formatShortDate('2026-12-24')).toBe('24 dic')
    expect(formatWeekdayDay('2026-12-12')).toBe('Sábado 12')
    expect(formatClock('08:00')).toBe('8:00 a.m.')
    expect(formatClock('20:05:00')).toBe('8:05 p.m.')
    expect(formatClock('12:00')).toBe('12:00 p.m.')
  })
})

describe('pets', () => {
  const luna = {
    name: 'Luna',
    kind: 'dog' as const,
    sex: 'female' as const,
    breed: 'Labrador',
    birthDate: '2023-03-15',
    birthDateApprox: false,
  }

  it('names the kind in the pet’s gender', () => {
    expect(kindLabel('dog', 'female')).toBe('Perra')
    expect(kindLabel('cat', 'male')).toBe('Gato')
    expect(kindLabel('cat', null)).toBe('Gato')
    expect(kindLabel('other', 'female')).toBe('Mascota')
  })

  it('reads the age from the birth date', () => {
    expect(ageLabel('2023-03-15', false, '2026-12-20')).toBe('3 años')
    expect(ageLabel('2025-12-20', false, '2026-12-20')).toBe('1 año')
    expect(ageLabel('2026-04-01', false, '2026-12-20')).toBe('8 meses')
    expect(ageLabel('2026-12-10', false, '2026-12-20')).toBe('Menos de un mes')
    expect(ageLabel(null, false, '2026-12-20')).toBeNull()
  })

  it('keeps an approximate age approximate, and it grows with time', () => {
    const born = approxBirthDate(5, '2026-12-20')
    expect(ageLabel(born, true, '2026-12-20')).toBe('Unos 5 años')
    expect(ageLabel(born, true, '2027-12-20')).toBe('Unos 6 años')
    expect(birthLabel(born, true)).toBeNull()
    expect(birthLabel('2023-03-15', false)).toBe('Nació en marzo de 2023')
  })

  it('describes the pet like the design', () => {
    expect(petSubtitle(luna, '2026-12-20')).toBe('Perra · Labrador · 3 años')
    expect(petSubtitle({ ...luna, kind: 'cat', sex: 'male', breed: null, birthDate: approxBirthDate(5, '2026-12-20'), birthDateApprox: true }, '2026-12-20')).toBe(
      'Gato · Unos 5 años',
    )
  })

  it('formats and parses weights', () => {
    expect(weightLabel(12.5, 'kg')).toBe('12.5 kg')
    expect(weightLabel(11, 'kg')).toBe('11 kg')
    expect(parseWeight('12,5')).toBe(12.5)
    expect(parseWeight('doce')).toBeNull()
    expect(parseWeight('0')).toBeNull()
  })

  it('builds a phone link with only what is dialed', () => {
    expect(telHref('5555-1234')).toBe('tel:55551234')
    expect(telHref('+502 5555 1234')).toBe('tel:+50255551234')
    expect(telHref('—')).toBeNull()
  })

  it('gives new pets the least used color', () => {
    expect(nextPetColor([])).toBe('orchid')
    expect(nextPetColor(['orchid'])).toBe('sky')
  })

  it('requires a name', () => {
    expect(petNameError(' ')).toBe('Escribe su nombre.')
    expect(petNameError('Luna')).toBe('')
  })
})

describe('care events', () => {
  const due = '2026-12-20T20:00:00-06:00'
  const at = (iso: string) => new Date(iso)

  it('are upcoming, due, unconfirmed or done', () => {
    expect(eventState({ status: 'pending', dueAt: due }, at('2026-12-20T19:50:00-06:00'))).toBe('upcoming')
    expect(eventState({ status: 'pending', dueAt: due }, at('2026-12-20T20:30:00-06:00'))).toBe('due')
    expect(eventState({ status: 'pending', dueAt: due }, at('2026-12-20T23:30:00-06:00'))).toBe('unconfirmed')
    expect(eventState({ status: 'done', dueAt: due }, at('2026-12-21T09:00:00-06:00'))).toBe('done')
  })

  it('summarizes the day for a pet', () => {
    expect(progressLabel(['done', 'done', 'done', 'upcoming'])).toBe('3 de 4 listos')
    expect(progressLabel(['done', 'done'])).toBe('Todo listo')
    expect(progressLabel([])).toBe('Nada por hoy')
  })

  it('says who already did it', () => {
    const doneAt = '2026-12-20T20:05:00-06:00'
    expect(alreadyDoneText({ kind: 'medicine', doneByName: 'Luis', doneAt, isMe: false })).toBe(
      'Luis ya se la dio a las 8:05 p.m.',
    )
    expect(alreadyDoneText({ kind: 'medicine', doneByName: 'Sofía', doneAt, isMe: true })).toBe(
      'Ya se la diste a las 8:05 p.m.',
    )
    expect(alreadyDoneText({ kind: 'care', doneByName: 'Ana', doneAt, isMe: false })).toBe('Ana ya lo hizo a las 8:05 p.m.')
  })
})

describe('schedules', () => {
  it('label days and end dates like the design', () => {
    expect(daysLabel(null)).toBe('Todos los días')
    expect(daysLabel([5, 1, 3])).toBe('Lun, mié y vie')
    expect(daysLabel([0, 1, 2, 3, 4, 5, 6])).toBe('Todos los días')
    expect(scheduleLine({ days: null, endDate: '2026-12-24' })).toBe('Todos los días · hasta el 24 dic')
    expect(scheduleLine({ days: null, endDate: null })).toBe('Todos los días · sin fecha de fin')
    expect(slotsLabel(slots('20:00', '08:00'))).toBe('8:00 a.m. y 8:00 p.m.')
  })

  it('count the doses in a range, only on the chosen days', () => {
    const base = { slots: slots('08:00', '20:00'), days: null, startDate: '2026-12-10', endDate: '2026-12-24' }
    expect(countDoses(base)).toBe(30)
    expect(countDoses({ ...base, days: [1, 3, 5] })).toBe(12) // 6 matching days x 2
    expect(countDoses({ ...base, endDate: null })).toBeNull()
  })

  it('summarize the treatment before saving', () => {
    expect(
      scheduleSummary({
        kind: 'medicine',
        slots: slots('08:00', '20:00'),
        days: null,
        startDate: '2026-12-10',
        endDate: '2026-12-24',
        notifyAll: true,
        notifyNames: [],
      }),
    ).toBe('2 recordatorios al día, del 10 al 24 de diciembre (30 dosis). Les avisaremos a todos.')

    expect(
      scheduleSummary({
        kind: 'care',
        slots: slots('18:00'),
        days: null,
        startDate: '2026-12-20',
        endDate: null,
        notifyAll: false,
        notifyNames: ['Ana', 'Luis'],
      }),
    ).toBe('1 recordatorio al día, desde el 20 de diciembre, sin fecha de fin. Le avisaremos a Ana y Luis.')
  })

  it('describe ranges across months', () => {
    expect(rangeText('2026-12-28', '2027-01-10')).toBe('del 28 de diciembre al 10 de enero')
    expect(rangeText('2026-12-24', '2026-12-24')).toBe('solo el 24 de diciembre')
  })

  it('validate the form', () => {
    const ok = { name: 'Antibiótico', slots: slots('08:00'), days: null, startDate: '2026-12-20', endDate: null }
    expect(scheduleErrors(ok)).toEqual({})
    expect(scheduleErrors({ ...ok, name: '' }).name).toBe('Escribe el nombre.')
    expect(scheduleErrors({ ...ok, slots: [] }).slots).toBe('Agrega al menos una hora.')
    expect(scheduleErrors({ ...ok, slots: slots('08:00', '08:00') }).slots).toBe('Hay una hora repetida.')
    expect(scheduleErrors({ ...ok, days: [] }).days).toBe('Elige al menos un día.')
    expect(scheduleErrors({ ...ok, endDate: '2026-12-19' }).endDate).toBe('La fecha de fin ya pasó.')
  })
})

describe('today summary', () => {
  it('says what is left per pet, without AI', () => {
    expect(
      todaySummary([
        {
          name: 'Luna',
          items: [
            { name: 'Antibiótico', time: '08:00', state: 'done' },
            { name: 'Antibiótico', time: '20:00', state: 'upcoming' },
            { name: 'Paseo', time: '18:00', state: 'due' },
          ],
        },
        { name: 'Michi', items: [{ name: 'Comida especial', time: '07:30', state: 'done' }] },
      ]),
    ).toBe('A Luna le falta Paseo de las 6:00 p.m. y 1 cosa más. Michi ya tiene todo listo por hoy.')
    expect(todaySummary([{ name: 'Luna', items: [] }])).toBeNull()
  })
})
