import type { MemberColor } from '@/app/memberColors'
import { dataErrorMessage, type DataErrorLike } from '@/domain/dataErrors'
import { normalizeInviteCode } from '@/domain/invite'
import { getBackend } from './backend'

export interface HouseholdSummary {
  id: string
  name: string
  createdBy: string
  timeZone: string
}

export interface MemberSummary {
  id: string
  userId: string
  displayName: string
  color: MemberColor
  role: 'creator' | 'member'
  joinedAt: string
}

export interface MyHousehold {
  household: HouseholdSummary
  members: MemberSummary[]
}

export interface Invite {
  code: string
  expiresAt: string
}

export type InviteStatus = 'ok' | 'not_found' | 'expired' | 'already_member' | 'other_household'

export interface InvitePreview {
  status: InviteStatus
  householdName: string | null
  inviterName: string | null
  memberInitials: Array<{ initial: string; color: MemberColor }>
  currentHouseholdName: string | null
}

/** `ok` with data, or a message ready to show in Spanish. */
export type Result<T> = { ok: true; data: T } | { ok: false; message: string; code?: string | null }

/**
 * Everything the app does with households. The store depends on this interface,
 * so tests can replace it; rules live in the database functions (migrations/).
 */
export interface HouseholdApi {
  /** The caller's active household with its active members, or null. */
  loadMine(userId: string): Promise<Result<MyHousehold | null>>
  create(name: string, displayName: string): Promise<Result<string>>
  invite(): Promise<Result<Invite>>
  preview(code: string): Promise<Result<InvitePreview>>
  join(code: string, displayName: string): Promise<Result<string>>
  leave(): Promise<Result<'left' | 'deleted'>>
  removeMember(memberId: string): Promise<Result<null>>
  rename(householdId: string, name: string): Promise<Result<null>>
  updateMyName(memberId: string, displayName: string): Promise<Result<null>>
}

function fail<T>(error: DataErrorLike | null): Result<T> {
  return { ok: false, message: dataErrorMessage(error ?? { status: 0 }), code: error?.message ?? null }
}

async function guard<T>(run: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await run()
  } catch (e) {
    return fail({ message: (e as Error).message, status: 0 })
  }
}

const MEMBER_COLUMNS = 'id, user_id, display_name, color, role, joined_at'

type MemberRow = {
  id: string
  user_id: string
  display_name: string
  color: string
  role: string
  joined_at: string
}

function toMember(row: MemberRow): MemberSummary {
  return {
    id: row.id,
    userId: row.user_id,
    displayName: row.display_name,
    color: row.color as MemberColor,
    role: row.role === 'creator' ? 'creator' : 'member',
    joinedAt: row.joined_at,
  }
}

/** HouseholdApi backed by the Amplify Gen 3 data API. */
export function createAmplifyHouseholds(): HouseholdApi {
  const db = () => getBackend()

  return {
    loadMine: (userId) =>
      guard(async () => {
        const mine = await db()
          .from('members')
          .select('household_id')
          .eq('user_id', userId)
          .is('left_at', null)
          .maybeSingle()
        if (mine.error) return fail(mine.error)
        if (!mine.data) return { ok: true, data: null }

        const householdId = mine.data.household_id
        const [house, members] = await Promise.all([
          db().from('households').select('id, name, created_by, time_zone').eq('id', householdId).single(),
          db().from('members').select(MEMBER_COLUMNS).eq('household_id', householdId).is('left_at', null).order('joined_at'),
        ])
        if (house.error) return fail(house.error)
        if (members.error) return fail(members.error)
        return {
          ok: true,
          data: {
            household: {
              id: house.data.id,
              name: house.data.name,
              createdBy: house.data.created_by,
              timeZone: house.data.time_zone,
            },
            members: members.data.map(toMember),
          },
        }
      }),

    create: (name, displayName) =>
      guard(async () => {
        const { data, error } = await db().rpc('create_household', { p_name: name.trim(), p_display_name: displayName.trim() })
        return error ? fail(error) : { ok: true, data: data as string }
      }),

    invite: () =>
      guard(async () => {
        const { data, error } = await db().rpc('create_invite')
        const row = data?.[0]
        if (error || !row) return fail(error)
        return { ok: true, data: { code: row.invite_code, expiresAt: row.invite_expires_at } }
      }),

    preview: (code) =>
      guard(async () => {
        const { data, error } = await db().rpc('invite_preview', { p_code: normalizeInviteCode(code) })
        const row = data?.[0]
        if (error || !row) return fail(error)
        return {
          ok: true,
          data: {
            status: row.status as InviteStatus,
            householdName: row.household_name ?? null,
            inviterName: row.inviter_name ?? null,
            memberInitials: (row.member_initials as InvitePreview['memberInitials'] | null) ?? [],
            currentHouseholdName: row.current_household_name ?? null,
          },
        }
      }),

    join: (code, displayName) =>
      guard(async () => {
        const { data, error } = await db().rpc('join_household', {
          p_code: normalizeInviteCode(code),
          p_display_name: displayName.trim(),
        })
        return error ? fail(error) : { ok: true, data: data as string }
      }),

    leave: () =>
      guard(async () => {
        const { data, error } = await db().rpc('leave_household')
        return error ? fail(error) : { ok: true, data: data === 'deleted' ? 'deleted' : 'left' }
      }),

    removeMember: (memberId) =>
      guard(async () => {
        const { error } = await db().rpc('remove_member', { p_member_id: memberId })
        return error ? fail(error) : { ok: true, data: null }
      }),

    rename: (householdId, name) =>
      guard(async () => {
        const { data, error } = await db()
          .from('households')
          .update({ name: name.trim() })
          .eq('id', householdId)
          .select('id')
        if (error) return fail(error)
        return data.length ? { ok: true, data: null } : fail({ message: 'HS_NO_HOUSEHOLD' })
      }),

    updateMyName: (memberId, displayName) =>
      guard(async () => {
        const { data, error } = await db()
          .from('members')
          .update({ display_name: displayName.trim() })
          .eq('id', memberId)
          .select('id')
        if (error) return fail(error)
        return data.length ? { ok: true, data: null } : fail({ message: 'HS_MEMBER_NOT_FOUND' })
      }),
  }
}
