/**
 * Households, members and invites against the real local backend, as real users.
 * Run with `npm run test:integration` while `aws amplifygen3 local run` is up.
 */
import { afterAll, describe, expect, it } from 'vitest'
import { anonClient, cleanup, hsCode, serviceClient, signInNewUser, type TestUser } from './helpers'

afterAll(cleanup)

async function createHouse(user: TestUser, name: string, displayName: string): Promise<string> {
  const { data, error } = await user.client.rpc('create_household', { p_name: name, p_display_name: displayName })
  if (error) throw new Error(`create_household failed: ${error.message}`)
  return data as string
}

async function inviteCode(user: TestUser): Promise<string> {
  const { data, error } = await user.client.rpc('create_invite')
  if (error) throw new Error(`create_invite failed: ${error.message}`)
  const row = data?.[0]
  if (!row) throw new Error('create_invite returned no row')
  return row.invite_code
}

async function join(user: TestUser, code: string, displayName: string) {
  return user.client.rpc('join_household', { p_code: code, p_display_name: displayName })
}

async function activeMembers(user: TestUser) {
  const { data, error } = await user.client
    .from('members')
    .select('id, user_id, display_name, color, role, left_at')
    .is('left_at', null)
    .order('joined_at')
  if (error) throw error
  return data
}

describe('privacy between households', () => {
  it('a household is visible only to its members', async () => {
    const sofia = await signInNewUser('sofia')
    const outsider = await signInNewUser('outsider')
    const houseId = await createHouse(sofia, 'Casa López', 'Sofía')

    const own = await sofia.client.from('households').select('id, name')
    expect(own.data).toEqual([{ id: houseId, name: 'Casa López' }])

    expect((await outsider.client.from('households').select('id')).data).toEqual([])
    expect((await outsider.client.from('members').select('id')).data).toEqual([])
    expect((await outsider.client.from('invites').select('id')).data).toEqual([])
    // Even asking for the id directly returns nothing.
    expect((await outsider.client.from('households').select('id').eq('id', houseId)).data).toEqual([])
  })

  it('signed-out visitors cannot read households at all', async () => {
    const { error } = await anonClient().from('households').select('id')
    expect(error?.code).toBe('42501')
  })

  it('nobody can insert members or households directly', async () => {
    const intruder = await signInNewUser('intruder')
    const owner = await signInNewUser('owner')
    const houseId = await createHouse(owner, 'Casa Privada', 'Dueña')

    const member = await intruder.client.from('members').insert({
      household_id: houseId,
      user_id: intruder.userId,
      display_name: 'Intruso',
      color: 'mint',
    })
    expect(member.error).not.toBeNull()

    const house = await intruder.client.from('households').insert({ name: 'Otra', created_by: intruder.userId })
    expect(house.error).not.toBeNull()
  })
})

describe('creating a household', () => {
  it('makes the caller its creator with the first color', async () => {
    const sofia = await signInNewUser('sofia')
    await createHouse(sofia, '  Casa López  ', ' Sofía ')
    const members = await activeMembers(sofia)
    expect(members).toMatchObject([{ user_id: sofia.userId, display_name: 'Sofía', role: 'creator', color: 'lilac' }])
    expect((await sofia.client.from('households').select('name')).data).toEqual([{ name: 'Casa López' }])
  })

  it('rejects empty names', async () => {
    const user = await signInNewUser('empty')
    const noHouse = await user.client.rpc('create_household', { p_name: '   ', p_display_name: 'Ana' })
    expect(hsCode(noHouse.error)).toBe('HS_INVALID_HOUSE_NAME')
    const noName = await user.client.rpc('create_household', { p_name: 'Casa', p_display_name: '' })
    expect(hsCode(noName.error)).toBe('HS_INVALID_DISPLAY_NAME')
  })

  it('a person belongs to one household at a time', async () => {
    const user = await signInNewUser('twice')
    await createHouse(user, 'Casa Uno', 'Ana')
    const second = await user.client.rpc('create_household', { p_name: 'Casa Dos', p_display_name: 'Ana' })
    expect(hsCode(second.error)).toBe('HS_ALREADY_IN_HOUSEHOLD')
  })

  it('two creates at the same time leave exactly one household', async () => {
    const user = await signInNewUser('race')
    const results = await Promise.all([
      user.client.rpc('create_household', { p_name: 'Casa A', p_display_name: 'Ana' }),
      user.client.rpc('create_household', { p_name: 'Casa B', p_display_name: 'Ana' }),
    ])
    expect(results.filter((r) => !r.error)).toHaveLength(1)
    expect(results.map((r) => hsCode(r.error)).filter(Boolean)).toEqual(['HS_ALREADY_IN_HOUSEHOLD'])
    expect((await user.client.from('households').select('id')).data).toHaveLength(1)
  })
})

describe('invites and joining', () => {
  it('the invite is a 6-character code valid for 7 days, shared by the whole house', async () => {
    const sofia = await signInNewUser('sofia')
    await createHouse(sofia, 'Casa López', 'Sofía')
    const { data } = await sofia.client.rpc('create_invite')
    const invite = data?.[0]
    expect(invite?.invite_code).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/)
    const days = (Date.parse(invite!.invite_expires_at) - Date.now()) / 86_400_000
    expect(days).toBeGreaterThan(6.9)
    expect(days).toBeLessThanOrEqual(7)
    // Asking again returns the same invite: one link for the whole house.
    expect(await inviteCode(sofia)).toBe(invite?.invite_code)
  })

  it('several people join with the same code and see each other', async () => {
    const sofia = await signInNewUser('sofia')
    const ana = await signInNewUser('ana')
    const luis = await signInNewUser('luis')
    const houseId = await createHouse(sofia, 'Casa López', 'Sofía')
    const code = await inviteCode(sofia)

    const preview = await ana.client.rpc('invite_preview', { p_code: `${code.slice(0, 3)}-${code.slice(3).toLowerCase()}` })
    expect(preview.data?.[0]).toMatchObject({
      status: 'ok',
      household_name: 'Casa López',
      inviter_name: 'Sofía',
      member_initials: [{ initial: 'S', color: 'lilac' }],
    })

    expect((await join(ana, code, 'Ana')).data).toBe(houseId)
    expect((await join(luis, code, 'Luis')).data).toBe(houseId)

    const seenByLuis = await activeMembers(luis)
    expect(seenByLuis.map((m) => [m.display_name, m.color, m.role])).toEqual([
      ['Sofía', 'lilac', 'creator'],
      ['Ana', 'peach', 'member'],
      ['Luis', 'sky', 'member'],
    ])
    expect((await luis.client.from('households').select('name')).data).toEqual([{ name: 'Casa López' }])
  })

  it('people joining at the same time get different colors', async () => {
    const owner = await signInNewUser('owner')
    await createHouse(owner, 'Casa Paralela', 'Dueña')
    const code = await inviteCode(owner)
    const guests = await Promise.all([signInNewUser('g1'), signInNewUser('g2'), signInNewUser('g3')])
    const results = await Promise.all(guests.map((g, i) => join(g, code, `Invitado ${i + 1}`)))
    expect(results.every((r) => !r.error)).toBe(true)
    const colors = (await activeMembers(owner)).map((m) => m.color)
    expect(new Set(colors).size).toBe(4)
  })

  it('an unknown code says so, before and when joining', async () => {
    const user = await signInNewUser('lost')
    const preview = await user.client.rpc('invite_preview', { p_code: 'ZZZZZZ' })
    expect(preview.data?.[0]).toMatchObject({ status: 'not_found', household_name: null })
    expect(hsCode((await join(user, 'ZZZZZZ', 'Ana')).error)).toBe('HS_INVITE_NOT_FOUND')
  })

  it('an expired invite reveals nothing and cannot be used', async () => {
    const sofia = await signInNewUser('sofia')
    const late = await signInNewUser('late')
    await createHouse(sofia, 'Casa Vencida', 'Sofía')
    const code = await inviteCode(sofia)
    const expired = await serviceClient()
      .from('invites')
      .update({ expires_at: new Date(Date.now() - 60_000).toISOString() })
      .eq('code', code)
      .select('id')
    expect(expired.data).toHaveLength(1)

    const preview = await late.client.rpc('invite_preview', { p_code: code })
    expect(preview.data?.[0]).toMatchObject({ status: 'expired', household_name: null, inviter_name: null })
    expect(hsCode((await join(late, code, 'Tarde')).error)).toBe('HS_INVITE_EXPIRED')

    // A new invite is issued instead of the expired one.
    expect(await inviteCode(sofia)).not.toBe(code)
  })

  it('someone already in another household is told which one', async () => {
    const sofia = await signInNewUser('sofia')
    const perez = await signInNewUser('perez')
    await createHouse(sofia, 'Casa López', 'Sofía')
    await createHouse(perez, 'Casa Pérez', 'Pedro')
    const code = await inviteCode(sofia)

    const preview = await perez.client.rpc('invite_preview', { p_code: code })
    expect(preview.data?.[0]).toMatchObject({
      status: 'other_household',
      household_name: 'Casa López',
      current_household_name: 'Casa Pérez',
    })
    expect(hsCode((await join(perez, code, 'Pedro')).error)).toBe('HS_ALREADY_IN_HOUSEHOLD')
  })

  it('a member opening their own house invite is recognized', async () => {
    const sofia = await signInNewUser('sofia')
    await createHouse(sofia, 'Casa López', 'Sofía')
    const preview = await sofia.client.rpc('invite_preview', { p_code: await inviteCode(sofia) })
    expect(preview.data?.[0]?.status).toBe('already_member')
  })
})

describe('removing and leaving', () => {
  async function houseOfThree() {
    const sofia = await signInNewUser('sofia')
    const ana = await signInNewUser('ana')
    const luis = await signInNewUser('luis')
    const houseId = await createHouse(sofia, 'Casa López', 'Sofía')
    const code = await inviteCode(sofia)
    await join(ana, code, 'Ana')
    await join(luis, code, 'Luis')
    const members = await activeMembers(sofia)
    const id = (name: string) => members.find((m) => m.display_name === name)!.id
    return { sofia, ana, luis, houseId, ids: { sofia: id('Sofía'), ana: id('Ana'), luis: id('Luis') } }
  }

  it('only the creator can remove someone, and never themselves', async () => {
    const { sofia, ana, ids } = await houseOfThree()
    expect(hsCode((await ana.client.rpc('remove_member', { p_member_id: ids.luis })).error)).toBe('HS_NOT_CREATOR')
    expect(hsCode((await sofia.client.rpc('remove_member', { p_member_id: ids.sofia })).error)).toBe(
      'HS_CANNOT_REMOVE_SELF',
    )
  })

  it('a removed person loses access; their name stays for the history', async () => {
    const { sofia, luis, ids } = await houseOfThree()
    expect((await sofia.client.rpc('remove_member', { p_member_id: ids.luis })).error).toBeNull()

    expect((await luis.client.from('households').select('id')).data).toEqual([])
    expect((await luis.client.from('members').select('id')).data).toEqual([])

    expect((await activeMembers(sofia)).map((m) => m.display_name)).toEqual(['Sofía', 'Ana'])
    const all = await sofia.client.from('members').select('display_name, left_at').eq('id', ids.luis)
    expect(all.data?.[0]?.display_name).toBe('Luis')
    expect(all.data?.[0]?.left_at).not.toBeNull()

    // Removed, Luis can start or join another household.
    const other = await luis.client.rpc('create_household', { p_name: 'Casa de Luis', p_display_name: 'Luis' })
    expect(other.error).toBeNull()
  })

  it('a creator who leaves hands the house to the longest-standing member', async () => {
    const { sofia, ana } = await houseOfThree()
    expect((await sofia.client.rpc('leave_household')).data).toBe('left')
    expect((await sofia.client.from('households').select('id')).data).toEqual([])
    const members = await activeMembers(ana)
    expect(members.map((m) => [m.display_name, m.role])).toEqual([
      ['Ana', 'creator'],
      ['Luis', 'member'],
    ])
  })

  it('the last person out deletes the household and its invites', async () => {
    const solo = await signInNewUser('solo')
    const houseId = await createHouse(solo, 'Casa Sola', 'Solo')
    await inviteCode(solo)
    expect((await solo.client.rpc('leave_household')).data).toBe('deleted')
    const svc = serviceClient()
    expect((await svc.from('households').select('id').eq('id', houseId)).data).toEqual([])
    expect((await svc.from('invites').select('id').eq('household_id', houseId)).data).toEqual([])
  })
})

describe('editing', () => {
  it('members rename the house; outsiders cannot', async () => {
    const sofia = await signInNewUser('sofia')
    const outsider = await signInNewUser('outsider')
    const houseId = await createHouse(sofia, 'Casa López', 'Sofía')

    const renamed = await sofia.client.from('households').update({ name: 'Casa López Pérez' }).eq('id', houseId).select('name')
    expect(renamed.data).toEqual([{ name: 'Casa López Pérez' }])

    const hijack = await outsider.client.from('households').update({ name: 'Mía' }).eq('id', houseId).select('id')
    expect(hijack.data ?? []).toEqual([])
    expect((await serviceClient().from('households').select('name').eq('id', houseId)).data).toEqual([
      { name: 'Casa López Pérez' },
    ])
  })

  it('each person changes only their own name, and cannot promote themselves', async () => {
    const sofia = await signInNewUser('sofia')
    const ana = await signInNewUser('ana')
    await createHouse(sofia, 'Casa López', 'Sofía')
    await join(ana, await inviteCode(sofia), 'Ana')
    const ids = Object.fromEntries((await activeMembers(sofia)).map((m) => [m.display_name, m.id]))

    const own = await ana.client.from('members').update({ display_name: 'Anita' }).eq('id', ids.Ana!).select('display_name')
    expect(own.data).toEqual([{ display_name: 'Anita' }])

    const others = await ana.client.from('members').update({ display_name: 'X' }).eq('id', ids['Sofía']!).select('id')
    expect(others.data ?? []).toEqual([])

    const promote = await ana.client.from('members').update({ role: 'creator' }).eq('id', ids.Ana!)
    expect(promote.error?.code).toBe('42501')
  })
})
