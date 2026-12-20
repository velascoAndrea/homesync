import { describe, expect, it } from 'vitest'
import { safeNextPath } from '@/domain/navigation'

describe('safeNextPath', () => {
  it('keeps internal paths', () => {
    expect(safeNextPath('/mascotas/123')).toBe('/mascotas/123')
    expect(safeNextPath('/unirse/AB12CD?x=1')).toBe('/unirse/AB12CD?x=1')
  })

  it('never redirects to another site', () => {
    expect(safeNextPath('https://malo.example')).toBe('/hoy')
    expect(safeNextPath('//malo.example/hoy')).toBe('/hoy')
    expect(safeNextPath('/\\malo.example')).toBe('/hoy')
    expect(safeNextPath('javascript:alert(1)')).toBe('/hoy')
  })

  it('ignores empty, non-string and loop values', () => {
    expect(safeNextPath(undefined)).toBe('/hoy')
    expect(safeNextPath(['/hoy'])).toBe('/hoy')
    expect(safeNextPath('/bienvenida?next=/hoy')).toBe('/hoy')
    expect(safeNextPath('/hoy\n')).toBe('/hoy')
  })
})
