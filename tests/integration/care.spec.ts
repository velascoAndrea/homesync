// Inserts into pet_weights and care_schedules omit household_id on purpose: a trigger
// takes it from the pet. The generated Insert type requires it, hence `as never`.
/**
 * Pets, care schedules and dose confirmation against the real local backend.
 * Includes the spec's acceptance criterion: two sessions confirm the same dose
 * at the same time -> only one is recorded, the other sees who gave it.
 */
import { afterAll, describe, expect, it } from 'vitest'
import { cleanup, hsCode, serviceClient, signInNewUser, type TestUser } from './helpers'

afterAll(cleanup)

const TZ = 'America/Guatemala'

/** Today's date in the household's time zone, as YYYY-MM-DD. */
function localToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    new Date(),
  )
}

async function houseOf(names: string[]): Promise<TestUser[]> {
  const people: TestUser[] = []
  for (const name of names) people.push(await signInNewUser(name.toLowerCase()))
  const [first, ...rest] = people
  const created = await first!.client.rpc('create_household', { p_name: 'Casa Prueba', p_display_name: names[0]! })
  if (created.error) throw created.error
  const invite = await first!.client.rpc('create_invite')
  const code = invite.data?.[0]?.invite_code
  if (!code) throw new Error('no invite')
  for (const [i, person] of rest.entries()) {
    const joined = await person.client.rpc('join_household', { p_code: code, p_display_name: names[i + 1]! })
    if (joined.error) throw joined.error
  }
  return people
}

async function householdId(user: TestUser): Promise<string> {
  const { data } = await user.client.from('households').select('id').single()
  return data!.id
}

async function createPet(user: TestUser, name = 'Luna'): Promise<string> {
  const { data, error } = await user.client
    .from('pets')
    .insert({ household_id: await householdId(user), name, kind: 'dog' })
    .select('id')
    .single()
  if (error) throw error
  return data.id
}

async function createSchedule(
  user: TestUser,
  petId: string,
  slots: Array<{ time: string; assignee?: string | null }>,
): Promise<string> {
  const { data, error } = await user.client
    .from('care_schedules')
    .insert({ pet_id: petId, kind: 'medicine', name: 'Antibiótico', instructions: 'Media pastilla con comida', slots, start_date: localToday() } as never)
    .select('id')
    .single()
  if (error) throw error
  // Pretend it was set up a while ago, so every time today is generated.
  const svc = serviceClient()
  const back = await svc
    .from('care_schedules')
    .update({ created_at: new Date(Date.now() - 2 * 86_400_000).toISOString() } as never)
    .eq('id', data.id)
  if (back.error) throw back.error
  return data.id
}

async function todaysEvents(user: TestUser, scheduleId: string) {
  const { data, error } = await user.client
    .from('care_events')
    .select('id, local_time, status, done_by, assigned_to, note')
    .eq('schedule_id', scheduleId)
    .eq('local_date', localToday())
    .order('local_time')
  if (error) throw error
  return data
}

describe('pets are private to the household', () => {
  it('outsiders see nothing and cannot add pets or care to another house', async () => {
    const [sofia] = await houseOf(['Sofía'])
    const outsider = await signInNewUser('outsider')
    await outsider.client.rpc('create_household', { p_name: 'Casa Otra', p_display_name: 'Otro' })
    const petId = await createPet(sofia!)
    const scheduleId = await createSchedule(sofia!, petId, [{ time: '00:00' }])
    await sofia!.client.rpc('ensure_care_events')

    expect((await outsider.client.from('pets').select('id')).data).toEqual([])
    expect((await outsider.client.from('care_schedules').select('id')).data).toEqual([])
    expect((await outsider.client.from('care_events').select('id')).data).toEqual([])

    const intoOther = await outsider.client
      .from('pets')
      .insert({ household_id: await householdId(sofia!), name: 'Intrusa', kind: 'cat' })
    expect(intoOther.error).not.toBeNull()

    // A weight or a schedule for someone else's pet is refused.
    expect((await outsider.client.from('pet_weights').insert({ pet_id: petId, value: 3 } as never)).error).not.toBeNull()
    expect(
      (
        await outsider.client
          .from('care_schedules')
          .insert({ pet_id: petId, kind: 'care', name: 'X', slots: [{ time: '10:00' }], start_date: localToday() } as never)
      ).error,
    ).not.toBeNull()

    // Nor can they confirm the household's doses.
    const [event] = await todaysEvents(sofia!, scheduleId)
    const foreign = await outsider.client.rpc('confirm_care_event', { p_event_id: event!.id })
    expect(hsCode(foreign.error)).toBe('HS_EVENT_NOT_FOUND')
  })
})

describe('care events', () => {
  it('are generated once per day and time, with who is in charge', async () => {
    const [sofia, luis] = await houseOf(['Sofía', 'Luis'])
    const petId = await createPet(sofia!)
    const scheduleId = await createSchedule(sofia!, petId, [
      { time: '00:00', assignee: luis!.userId },
      { time: '23:59', assignee: null },
    ])

    expect((await sofia!.client.rpc('ensure_care_events')).data).toBe(2)
    expect((await luis!.client.rpc('ensure_care_events')).data).toBe(0)

    const events = await todaysEvents(sofia!, scheduleId)
    expect(events.map((e) => [e.local_time, e.status, e.assigned_to])).toEqual([
      ['00:00:00', 'pending', luis!.userId],
      ['23:59:00', 'pending', null],
    ])
  })

  it('cannot be changed directly, only through confirmation', async () => {
    const [sofia] = await houseOf(['Sofía'])
    const scheduleId = await createSchedule(sofia!, await createPet(sofia!), [{ time: '00:00' }])
    await sofia!.client.rpc('ensure_care_events')
    const [event] = await todaysEvents(sofia!, scheduleId)
    const direct = await sofia!.client.from('care_events').update({ status: 'done' }).eq('id', event!.id)
    expect(direct.error?.code).toBe('42501')
  })

  it('two people confirming the same dose at the same time leave exactly one record', async () => {
    const [sofia, ana, luis] = await houseOf(['Sofía', 'Ana', 'Luis'])
    const scheduleId = await createSchedule(sofia!, await createPet(sofia!), [{ time: '00:00' }])
    await sofia!.client.rpc('ensure_care_events')
    const [event] = await todaysEvents(sofia!, scheduleId)

    const [byAna, byLuis] = await Promise.all([
      ana!.client.rpc('confirm_care_event', { p_event_id: event!.id, p_note: 'Comió bien' }),
      luis!.client.rpc('confirm_care_event', { p_event_id: event!.id }),
    ])
    const results = [byAna.data![0]!, byLuis.data![0]!]
    expect(results.map((r) => r.result).sort()).toEqual(['already_done', 'done'])

    const winner = results.find((r) => r.result === 'done')!
    const loser = results.find((r) => r.result === 'already_done')!
    // The one who arrived second learns who gave it and when.
    expect(loser.done_by).toBe(winner.done_by)
    expect(loser.done_by_name).toBe(winner.done_by_name)
    expect(loser.done_at).toBe(winner.done_at)
    expect(['Ana', 'Luis']).toContain(winner.done_by_name)

    const [stored] = await todaysEvents(sofia!, scheduleId)
    expect(stored!.status).toBe('done')
    expect(stored!.done_by).toBe(winner.done_by)
  })

  it('someone confirming later is told who already gave it', async () => {
    const [sofia, luis] = await houseOf(['Sofía', 'Luis'])
    const scheduleId = await createSchedule(sofia!, await createPet(sofia!), [{ time: '00:00' }])
    await sofia!.client.rpc('ensure_care_events')
    const [event] = await todaysEvents(sofia!, scheduleId)

    const first = await luis!.client.rpc('confirm_care_event', { p_event_id: event!.id, p_note: '  Comió poco  ' })
    expect(first.data?.[0]).toMatchObject({ result: 'done', done_by_name: 'Luis' })
    const second = await sofia!.client.rpc('confirm_care_event', { p_event_id: event!.id })
    expect(second.data?.[0]).toMatchObject({ result: 'already_done', done_by_name: 'Luis' })

    const [stored] = await todaysEvents(sofia!, scheduleId)
    expect(stored!.note).toBe('Comió poco')
  })

  it('undo works only for who confirmed it, and only right after', async () => {
    const [sofia, ana] = await houseOf(['Sofía', 'Ana'])
    const scheduleId = await createSchedule(sofia!, await createPet(sofia!), [{ time: '00:00' }])
    await sofia!.client.rpc('ensure_care_events')
    const [event] = await todaysEvents(sofia!, scheduleId)
    await sofia!.client.rpc('confirm_care_event', { p_event_id: event!.id })

    expect(hsCode((await ana!.client.rpc('undo_care_event', { p_event_id: event!.id })).error)).toBe('HS_UNDO_EXPIRED')
    expect((await sofia!.client.rpc('undo_care_event', { p_event_id: event!.id })).error).toBeNull()
    expect((await todaysEvents(sofia!, scheduleId))[0]!.status).toBe('pending')

    // Confirmed two minutes ago: too late to undo.
    await sofia!.client.rpc('confirm_care_event', { p_event_id: event!.id })
    await serviceClient()
      .from('care_events')
      .update({ done_at: new Date(Date.now() - 120_000).toISOString() } as never)
      .eq('id', event!.id)
    expect(hsCode((await sofia!.client.rpc('undo_care_event', { p_event_id: event!.id })).error)).toBe('HS_UNDO_EXPIRED')
  })

  it('ending a treatment removes upcoming reminders and keeps the history', async () => {
    const [sofia] = await houseOf(['Sofía'])
    const scheduleId = await createSchedule(sofia!, await createPet(sofia!), [{ time: '00:00' }, { time: '23:59' }])
    await sofia!.client.rpc('ensure_care_events')
    const [past] = await todaysEvents(sofia!, scheduleId)
    await sofia!.client.rpc('confirm_care_event', { p_event_id: past!.id })

    expect((await sofia!.client.rpc('end_care_schedule', { p_schedule_id: scheduleId })).error).toBeNull()
    const remaining = await todaysEvents(sofia!, scheduleId)
    expect(remaining.map((e) => [e.local_time, e.status])).toEqual([['00:00:00', 'done']])

    // Ended: no new events, no edits.
    expect((await sofia!.client.rpc('ensure_care_events')).data).toBe(0)
    const edit = await sofia!.client.from('care_schedules').update({ name: 'Otro' }).eq('id', scheduleId).select('id')
    expect(edit.data ?? []).toEqual([])
  })

  it('a treatment that started days ago fills in the days nobody opened the app', async () => {
    const [sofia] = await houseOf(['Sofía'])
    const scheduleId = await createSchedule(sofia!, await createPet(sofia!), [{ time: '08:00' }, { time: '20:00' }])
    const threeDaysAgo = new Date(Date.parse(`${localToday()}T12:00:00Z`) - 3 * 86_400_000).toISOString().slice(0, 10)
    await serviceClient()
      .from('care_schedules')
      .update({ start_date: threeDaysAgo, created_at: new Date(Date.now() - 4 * 86_400_000).toISOString() } as never)
      .eq('id', scheduleId)

    expect((await sofia!.client.rpc('ensure_care_events')).data).toBe(8) // 4 days x 2 times
    const all = await sofia!.client.from('care_events').select('local_date').eq('schedule_id', scheduleId)
    expect(new Set(all.data!.map((e) => e.local_date)).size).toBe(4)
  })

  it('changes to the times apply after the days already generated', async () => {
    const [sofia] = await houseOf(['Sofía'])
    const scheduleId = await createSchedule(sofia!, await createPet(sofia!), [{ time: '00:00' }])
    await sofia!.client.rpc('ensure_care_events')
    const edit = await sofia!.client
      .from('care_schedules')
      .update({ slots: [{ time: '00:00' }, { time: '23:58' }] })
      .eq('id', scheduleId)
      .select('id')
    expect(edit.data).toHaveLength(1)
    expect((await sofia!.client.rpc('ensure_care_events')).data).toBe(0)
    expect(await todaysEvents(sofia!, scheduleId)).toHaveLength(1)
  })

  it('rejects malformed times', async () => {
    const [sofia] = await houseOf(['Sofía'])
    const petId = await createPet(sofia!)
    const bad = await sofia!.client
      .from('care_schedules')
      .insert({ pet_id: petId, kind: 'medicine', name: 'X', slots: [{ time: '25:00' }], start_date: localToday() } as never)
    expect(bad.error).not.toBeNull()
    const repeated = await sofia!.client
      .from('care_schedules')
      .insert({ pet_id: petId, kind: 'medicine', name: 'X', slots: [{ time: '08:00' }, { time: '08:00' }], start_date: localToday() } as never)
    expect(repeated.error).not.toBeNull()
  })
})
