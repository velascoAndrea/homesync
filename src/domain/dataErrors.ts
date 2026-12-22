/**
 * Turns a data API or database-function error into a short message in Spanish.
 * Database functions raise HS_* messages (see migrations/); everything else is
 * mapped by status or code.
 */
export interface DataErrorLike {
  code?: string | null
  message?: string | null
  status?: number | null
}

const HS_MESSAGES: Record<string, string> = {
  HS_NOT_SIGNED_IN: 'Tu sesión terminó. Vuelve a entrar.',
  HS_INVALID_HOUSE_NAME: 'Escribe el nombre de la casa (hasta 60 letras).',
  HS_INVALID_DISPLAY_NAME: 'Escribe cómo te llamamos (hasta 40 letras).',
  HS_ALREADY_IN_HOUSEHOLD: 'Ya eres parte de una casa.',
  HS_NO_HOUSEHOLD: 'Todavía no eres parte de una casa.',
  HS_INVITE_NOT_FOUND: 'Ese código no existe. Revisa que esté bien escrito.',
  HS_INVITE_EXPIRED: 'Esta invitación ya venció. Pídele a quien te invitó un enlace nuevo.',
  HS_MEMBER_NOT_FOUND: 'Esa persona ya no está en la casa.',
  HS_CANNOT_REMOVE_SELF: 'Para irte de la casa, usa «Salir de esta casa».',
  HS_NOT_CREATOR: 'Solo quien creó la casa puede quitar a alguien.',
  HS_EVENT_NOT_FOUND: 'Ese recordatorio ya no existe. Puede que hayan terminado el tratamiento.',
  HS_UNDO_EXPIRED: 'Ya pasó el momento de deshacerlo.',
  HS_SCHEDULE_NOT_FOUND: 'Ese tratamiento ya terminó o ya no existe.',
  HS_PET_NOT_FOUND: 'Esa mascota ya no está en la casa.',
}

export const GENERIC_ERROR = 'Algo salió mal. Inténtalo de nuevo en un momento.'
export const OFFLINE_ERROR = 'No hay conexión. Revisa tu internet e intenta otra vez.'

/** The HS_* code inside an error message, if any. */
export function hsCode(error: DataErrorLike | null | undefined): string | null {
  return error?.message?.match(/HS_[A-Z_]+/)?.[0] ?? null
}

export function dataErrorMessage(error: DataErrorLike | null | undefined): string {
  if (!error) return ''
  const code = hsCode(error)
  if (code) return HS_MESSAGES[code] ?? GENERIC_ERROR
  if (error.status === 0 || /fetch|network/i.test(error.message ?? '')) return OFFLINE_ERROR
  if (error.status === 401) return HS_MESSAGES.HS_NOT_SIGNED_IN!
  return GENERIC_ERROR
}
