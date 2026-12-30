// 글자를 도트 path로 그린다. README 이미지 안에서도 글꼴 없이 같은 모양으로 보인다.
import { readFileSync } from 'node:fs'
import { runs } from './sprite.ts'

export type GlyphSize = 11 | 14

interface GlyphData {
  ascent: number
  glyphs: Record<string, string>
}

const cache = new Map<GlyphSize, GlyphData>()

function load(size: GlyphSize): GlyphData {
  const cached = cache.get(size)
  if (cached) return cached
  const url = new URL(`./data/galmuri${size}.generated.json`, import.meta.url)
  const data = JSON.parse(readFileSync(url, 'utf8')) as GlyphData
  cache.set(size, data)
  return data
}

/** 글자 데이터에 없는 문자(이모지 등)는 건너뛴다. */
function glyphsOf(text: string, size: GlyphSize): string[][] {
  const { glyphs } = load(size)
  return [...text.normalize('NFC')].flatMap((char) => {
    const glyph = Object.hasOwn(glyphs, char) ? glyphs[char] : undefined
    return glyph === undefined ? [] : [glyph.split(',')]
  })
}

export function measureText(text: string, size: GlyphSize, scale = 1): number {
  return glyphsOf(text, size).reduce((width, [advance]) => width + Number(advance), 0) * scale
}

export interface TextOptions {
  x: number
  /** 글자 윗선 */
  y: number
  size: GlyphSize
  color: string
  scale?: number
  align?: 'left' | 'center' | 'right'
}

export function textToSvg(text: string, options: TextOptions): string {
  const { x, y, size, color, scale = 1, align = 'left' } = options
  const { ascent } = load(size)
  const cells: [number, number][] = []
  let cursor = 0
  for (const [advance, , height, left, bottom, ...rows] of glyphsOf(text, size)) {
    const top = ascent - Number(bottom) - Number(height)
    rows.forEach((row, line) => {
      const bits = row.length * 4
      const value = Number.parseInt(row, 16)
      for (let bit = 0; bit < bits; bit++) {
        if ((value >> (bits - 1 - bit)) & 1) cells.push([cursor + Number(left) + bit, top + line])
      }
    })
    cursor += Number(advance)
  }
  if (cells.length === 0) return ''
  const shift = align === 'left' ? 0 : align === 'right' ? cursor * scale : (cursor * scale) / 2
  return `<path fill="${color}" transform="translate(${Math.round(x - shift)} ${y}) scale(${scale})" d="${runs(cells)}"/>`
}
