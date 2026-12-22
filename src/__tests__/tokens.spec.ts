import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MEMBER_COLORS } from '@/app/memberColors'
import { PET_TINTS } from '@/app/petColors'

/** WCAG 2.x relative luminance and contrast ratio. */
function luminance(hex: string): number {
  const n = hex.replace('#', '')
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(n.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

const css = readFileSync(resolve(process.cwd(), 'src/assets/styles/tokens.css'), 'utf8')
const tokens = Object.fromEntries(
  [...css.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)].map((m) => [m[1], m[2] as string]),
)

function token(name: string): string {
  const value = tokens[name]
  if (!value) throw new Error(`Missing color token --${name}`)
  return value
}

// [text, background] pairs used in the UI.
const PAIRS: Array<[string, string]> = [
  ['color-ink', 'color-bg'],
  ['color-ink', 'color-surface'],
  ['color-ink-muted', 'color-bg'],
  ['color-ink-muted', 'color-surface'],
  ['color-ink-muted', 'color-surface-muted'],
  ['color-ink-soft', 'color-surface-muted'],
  ['color-on-primary', 'color-primary'],
  ['color-on-primary', 'color-primary-hover'],
  ['color-primary', 'color-surface'],
  ['color-primary', 'color-bg'],
  ['color-primary-soft-ink', 'color-primary-soft'],
  ...(['hoy', 'mascotas', 'tareas', 'super', 'negocio'] as const).flatMap(
    (s): Array<[string, string]> => [
      [`section-${s}-ink`, `section-${s}-bg`],
      [`section-${s}-strong`, `section-${s}-bg`],
    ],
  ),
  ['status-done-ink', 'status-done-bg'],
  ['status-late-ink', 'status-late-bg'],
  ['status-late-ink', 'color-surface'],
  ['status-warn-ink', 'status-warn-bg'],
  ['status-info-ink', 'status-info-bg'],
  ['color-streak-ink', 'color-streak'],
]

describe('design tokens', () => {
  it.each(PAIRS)('%s on %s has at least 4.5:1 contrast', (fg, bg) => {
    expect(contrast(token(fg), token(bg))).toBeGreaterThanOrEqual(4.5)
  })

  it.each(Object.entries(MEMBER_COLORS))('member color %s is readable', (_key, { bg, ink }) => {
    expect(contrast(ink, bg)).toBeGreaterThanOrEqual(4.5)
  })

  it.each(Object.entries(PET_TINTS))('pet color %s is readable', (_key, { bg, ink, strong }) => {
    expect(contrast(ink, bg)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(strong, bg)).toBeGreaterThanOrEqual(4.5)
  })

  it('white text on the danger button is readable', () => {
    expect(contrast('#ffffff', token('status-late-ink'))).toBeGreaterThanOrEqual(4.5)
  })
})
