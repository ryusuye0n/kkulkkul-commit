// 사이트에서는 윤곽선 대신 웹 글꼴로 글자를 그린다. 글자 데이터(7MB)를 내려받지 않아도 된다.
// 빌드할 때 src/glyphs.ts 자리에 들어가므로 같은 것을 내보낸다.
import type { Font, TextOptions } from '../src/glyphs.ts'

export type { Font, TextOptions }

interface Face {
  family: string
  weight: number
  ascender: number
  descender: number
  lineGap: number
}

const FALLBACK = "'IBM Plex Sans KR', sans-serif"
export const FACES: Readonly<Record<Font, Face>> = {
  'do-hyeon': {
    family: `'Do Hyeon', ${FALLBACK}`,
    weight: 400,
    ascender: 0.8,
    descender: -0.2,
    lineGap: 0.25,
  },
  'plex-sans-kr': {
    family: FALLBACK,
    weight: 500,
    ascender: 1.085,
    descender: -0.415,
    lineGap: 0,
  },
}

let context: CanvasRenderingContext2D | null | undefined

export function measureText(text: string, font: Font, size: number): number {
  context ??= document.createElement('canvas').getContext('2d')
  if (!context) return text.length * size
  const { family, weight } = FACES[font]
  // 작은 글씨는 너비가 반올림되므로 크게 재서 줄인다.
  context.font = `${weight} 100px ${family}`
  return (context.measureText(text).width * size) / 100
}

export const escapeHtml = (text: string): string =>
  text.replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char,
  )

const ANCHORS = { left: 'start', center: 'middle', right: 'end' } as const

export function textToSvg(text: string, options: TextOptions): string {
  const { x, y, font, size, color, align = 'left' } = options
  const { family, weight, ascender, descender, lineGap } = FACES[font]
  const lineHeight = (ascender - descender + lineGap) * size
  const leading = lineGap * size + Math.ceil(lineHeight) - lineHeight
  const baseline = Math.round(y + Math.round(ascender * size + leading / 2))
  return `<text x="${x}" y="${baseline}" font-family="${family}" font-weight="${weight}" font-size="${size}" fill="${color}" text-anchor="${ANCHORS[align]}">${escapeHtml(text)}</text>`
}
