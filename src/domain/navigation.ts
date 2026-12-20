/**
 * Validates a "next" redirect taken from the URL so sign-in can only send
 * people to a page inside HomeSync (never to another site).
 */
export function safeNextPath(value: unknown, fallback = '/hoy'): string {
  if (typeof value !== 'string') return fallback
  const path = value.trim()
  if (!path.startsWith('/') || path.startsWith('//') || path.startsWith('/\\')) return fallback
  if (path.startsWith('/bienvenida')) return fallback
  if ([...path].some((ch) => ch.charCodeAt(0) < 0x20)) return fallback // control characters
  return path
}
