// 돼지를 도트로 그린다. 좌표 한 칸이 도트 하나이고, 마지막에 검은 외곽선을 둘러 완성한다.
import type { Pig } from './pigs.ts'

export const INK = '#2b1d24'
export const SPRITE_WIDTH = 29
export const SPRITE_HEIGHT = 26

/** 몸, 그림자, 코, 눈, 발 색 */
export type Palette = readonly [
  body: string,
  shade: string,
  snout: string,
  eye?: string,
  hoof?: string,
]
/** 색이 없으면 그 자리를 지운다. */
export type Rect = (
  x: number,
  y: number,
  width: number,
  height: number,
  color?: string | null,
) => void
type Dot = readonly [x: number, y: number, width?: number, height?: number, color?: string]
export type Pixels = ReadonlyMap<string, string>

export function dots(rect: Rect, list: readonly Dot[], color: string): void {
  for (const [x, y, width = 1, height = 1, own = color] of list) rect(x, y, width, height, own)
}

const PINK: Palette = ['#f7b6c6', '#d98aa0', '#ec839c']

/** 몸 색과 그림자 색 */
export function colorsOf({ body }: Pick<Pig, 'body'>): readonly [body: string, shade: string] {
  if (body === 'mini') return ['#f7bccb', '#dc8fa5']
  if (body === 'ham') return ['#c9674a', '#9c4433']
  const [main, shade] = body ?? PINK
  return [main, shade]
}

function drawMini(rect: Rect): void {
  const d = '#dc8fa5'
  const n = '#ee8ba3'
  dots(
    rect,
    [
      [6, 16, 1, 1, d],
      [7, 15, 6, 4],
      [7, 18, 6, 1, d],
      [8, 19, 1, 2],
      [12, 19, 1, 2],
      [11, 11, 9, 7],
      [11, 10, 2, 1, d],
      [18, 10, 2, 1, d],
      [13, 13, 1, 2, INK],
      [17, 13, 1, 2, INK],
      [14, 15, 3, 2, n],
      [14, 15, 1, 1, INK],
      [16, 15, 1, 1, INK],
      [14, 9, 3, 1, '#5b8def'],
      [15, 8, 1, 1, '#5b8def'],
    ],
    '#f7bccb',
  )
}

function drawHam(rect: Rect): void {
  const d = '#9c4433'
  const f = '#f4a59a'
  const e = '#5a2a24'
  const c = '#fff4e0'
  const a = '#ffd84d'
  dots(
    rect,
    [
      [3, 20, 20, 1, '#ffffff'],
      [5, 21, 16, 1, '#cfd6df'],
      [6, 10, 11, 9],
      [7, 9, 9],
      [5, 12, 1, 6],
      [7, 19, 10, 1, d],
      [17, 12, 1, 6],
      [18, 14, 3, 2, c],
      [21, 13, 1, 2, c],
      [21, 15, 1, 2, c],
      [7, 11, 7, 7, f],
      [8, 10, 5, 1, f],
      [8, 18, 5, 1, f],
      [8, 12, 1, 1, e],
      [9, 13, 1, 1, e],
      [12, 12, 1, 1, e],
      [11, 13, 1, 1, e],
      [9, 15, 3, 2, '#e0786f'],
      [9, 15, 1, 1, e],
      [11, 15, 1, 1, e],
      [15, 11, 1, 2, d],
      [15, 15, 1, 2, d],
      [8, 5, 6, 1, a],
      [7, 6, 1, 1, a],
      [14, 6, 1, 1, a],
      [8, 7, 6, 1, a],
    ],
    '#c9674a',
  )
}

function drawBody(rect: Rect, [b, d, n, e = INK, k = INK]: Palette): void {
  dots(
    rect,
    [
      [2, 11, 1, 1, d],
      [1, 10, 1, 1, d],
      [2, 9, 1, 1, d],
      [4, 10, 13, 8],
      [3, 11, 1, 6],
      [4, 17, 13, 1, d],
      [4, 18, 2, 3],
      [7, 18, 2, 2, d],
      [12, 18, 2, 3],
      [15, 18, 2, 2, d],
      [4, 20, 2, 1, k],
      [12, 20, 2, 1, k],
      [10, 8, 1, 8, d],
      [11, 7, 12, 9],
      [12, 6, 10],
      [12, 16, 10, 1, d],
      [11, 4, 3, 3, d],
      [12, 5, 1, 2, n],
      [20, 4, 3, 3, d],
      [21, 5, 1, 2, n],
      [13, 10, 1, 2, e],
      [20, 10, 1, 2, e],
      [14, 12, 6, 3, n],
      [15, 13, 1, 1, e],
      [18, 13, 1, 1, e],
    ],
    b,
  )
}

export interface SpriteOptions {
  /** 엎드린다. closed면 눈도 감는다. */
  lying?: 'open' | 'closed'
  /** 왼쪽을 볼 때 좌우를 뒤집어도 몸에 적힌 글자가 바로 보이게, 글자만 미리 뒤집어 그린다. */
  flipLettering?: boolean
}

export function drawPig(
  pig: Pick<Pig, 'body' | 'draw' | 'lettering'>,
  { lying, flipLettering = false }: SpriteOptions = {},
): Pixels {
  const cells = new Map<string, string>()
  const rect: Rect = (x, y, width, height, color) => {
    for (let column = x; column < x + width; column++) {
      for (let row = y; row < y + height; row++) {
        if (color) cells.set(`${column},${row}`, color)
        else cells.delete(`${column},${row}`)
      }
    }
  }

  if (pig.body === 'mini') drawMini(rect)
  else if (pig.body === 'ham') drawHam(rect)
  else {
    const palette = pig.body ?? PINK
    drawBody(rect, palette)
    pig.draw?.(
      flipLettering && pig.lettering
        ? (x, y, width, height, color) => rect(14 - x - width, y, width, height, color)
        : rect,
    )
    if (lying) rect(3, 18, 15, 3)
    if (lying === 'closed') {
      const [body, , , eye = INK] = palette
      dots(
        rect,
        [
          [13, 10, 1, 1, body],
          [20, 10, 1, 1, body],
          [12, 11, 3],
          [19, 11, 3],
        ],
        eye,
      )
    }
  }
  return withOutline(cells)
}

function withOutline(cells: Pixels): Pixels {
  const result = new Map<string, string>()
  const put = (x: number, y: number, color: string) => result.set(`${x + 1},${y + 1}`, color)
  for (const key of cells.keys()) {
    const [x = 0, y = 0] = key.split(',').map(Number)
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      if (!cells.has(`${x + dx},${y + dy}`)) put(x + dx, y + dy, INK)
    }
  }
  for (const [key, color] of cells) {
    const [x = 0, y = 0] = key.split(',').map(Number)
    put(x, y, color)
  }
  return result
}

/** 같은 색 도트를 한 path로 묶는다. tint를 주면 전부 그 색으로 칠해 실루엣이 된다. */
export function pixelsToSvg(pixels: Pixels, tint?: string): string {
  const byColor = new Map<string, [x: number, y: number][]>()
  for (const [key, own] of pixels) {
    const [x = 0, y = 0] = key.split(',').map(Number)
    const color = tint ?? own
    const list = byColor.get(color)
    if (list) list.push([x, y])
    else byColor.set(color, [[x, y]])
  }
  return [...byColor].map(([color, list]) => `<path fill="${color}" d="${runs(list)}"/>`).join('')
}

/** 가로로 이어진 도트를 한 사각형으로 합쳐 path 문자열을 만든다. */
export function runs(list: readonly (readonly [x: number, y: number])[]): string {
  const sorted = [...list].sort((a, b) => a[1] - b[1] || a[0] - b[0])
  let path = ''
  for (let index = 0; index < sorted.length; ) {
    const [x, y] = sorted[index] as readonly [number, number]
    let width = 1
    while (sorted[index + width]?.[1] === y && sorted[index + width]?.[0] === x + width) width++
    path += `M${x} ${y}h${width}v1h-${width}z`
    index += width
  }
  return path
}
