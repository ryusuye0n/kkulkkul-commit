// 시안에 쓴 글꼴의 윤곽선으로 글자를 그린다. README 이미지 안에서도 글꼴 없이 같은 모양으로 보인다.
import { readFileSync } from 'node:fs'

/** Do Hyeon은 제목과 숫자, IBM Plex Sans KR은 설명에 쓴다. */
export type Font = 'do-hyeon' | 'plex-sans-kr'

interface FontData {
  unitsPerEm: number
  ascender: number
  descender: number
  lineGap: number
  kerning: Record<string, number>
  /** 글자 → "너비 윤곽선" */
  glyphs: Record<string, string>
}

interface Glyph {
  font: Font
  char: string
  advance: number
  outline: string
}

const cache = new Map<Font, FontData>()

function load(font: Font): FontData {
  const cached = cache.get(font)
  if (cached) return cached
  const url = new URL(`./data/${font}.generated.json`, import.meta.url)
  const data = JSON.parse(readFileSync(url, 'utf8')) as FontData
  cache.set(font, data)
  return data
}

function findGlyph(char: string, font: Font): Glyph | undefined {
  const { glyphs } = load(font)
  const found = Object.hasOwn(glyphs, char) ? glyphs[char] : undefined
  if (found === undefined) return undefined
  const space = found.indexOf(' ')
  return { font, char, advance: Number(found.slice(0, space)), outline: found.slice(space + 1) }
}

/** 글자와 그 위치. Do Hyeon에 없는 글자는 Plex로 그리고, 둘 다 없는 문자(이모지 등)는 건너뛴다. */
function layout(text: string, font: Font): { placed: [Glyph, number][]; width: number } {
  const placed: [Glyph, number][] = []
  let width = 0
  let previous: Glyph | undefined
  for (const char of text.normalize('NFC')) {
    const glyph = findGlyph(char, font) ?? findGlyph(char, 'plex-sans-kr')
    if (!glyph) continue
    if (previous?.font === glyph.font) {
      width += load(glyph.font).kerning[previous.char + char] ?? 0
    }
    placed.push([glyph, width])
    width += glyph.advance
    previous = glyph
  }
  return { placed, width }
}

export function measureText(text: string, font: Font, size: number): number {
  return (layout(text, font).width * size) / load(font).unitsPerEm
}

export interface TextOptions {
  x: number
  /** 글줄 윗선. Figma 글상자의 y와 같다. */
  y: number
  font: Font
  size: number
  color: string
  align?: 'left' | 'center' | 'right'
}

const round = (value: number) => Math.round(value * 100) / 100

export function textToSvg(text: string, options: TextOptions): string {
  const { x, y, font, size, color, align = 'left' } = options
  const { unitsPerEm, ascender, descender, lineGap } = load(font)
  const { placed, width } = layout(text, font)
  const path = placed
    .filter(([{ outline }]) => outline)
    .map(([{ outline }, left]) => `M${left} 0${outline}`)
    .join('')
  if (!path) return ''
  const scale = size / unitsPerEm
  // Figma는 글상자의 너비와 높이를 올림한 뒤 맞추고, 글자 밑선은 정수 칸에 둔다.
  const box = Math.ceil(width * scale)
  const start = align === 'left' ? x : align === 'right' ? x - width * scale : x - box / 2
  const lineHeight = (ascender - descender + lineGap) * scale
  const leading = lineGap * scale + Math.ceil(lineHeight) - lineHeight
  const baseline = y + Math.round(ascender * scale + leading / 2)
  return `<path fill="${color}" transform="translate(${round(start)} ${round(baseline)}) scale(${scale})" d="${path}"/>`
}
