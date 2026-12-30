import { describe, expect, it } from 'vitest'
import { FARM_HEIGHT, FARM_WIDTH, layOut, MAX_PIGS, type Slot } from '../src/farm-layout.ts'
import { PIGS } from '../src/pigs.ts'
import { drawPig, SPRITE_HEIGHT, SPRITE_WIDTH } from '../src/sprite.ts'

const COUNTS = Array.from({ length: MAX_PIGS }, (_, index) => index + 1)
const CELL = 8

/** 도트 줄마다 돼지가 닿는 왼쪽 끝과 오른쪽 끝. 왼쪽을 볼 때까지 합친다. */
function outline(pigs: typeof PIGS): ([left: number, right: number] | undefined)[] {
  const rows: ([number, number] | undefined)[] = Array(SPRITE_HEIGHT).fill(undefined)
  for (const pig of pigs) {
    for (const key of drawPig(pig).keys()) {
      const [x = 0, y = 0] = key.split(',').map(Number)
      for (const column of [x, SPRITE_WIDTH - 1 - x]) {
        const row = rows[y] ?? [column, column + 1]
        rows[y] = [Math.min(row[0], column), Math.max(row[1], column + 1)]
      }
    }
  }
  return rows
}

/** 걷는 폭 전체를 쓸고 지나간 자리끼리 닿은 곳. 뒤 돼지 그림의 몇 번째 줄부터 가려지는지 돌려준다. */
function coveredFrom(behind: Slot, front: Slot, rows: ReturnType<typeof outline>): number {
  const cell = CELL * behind.scale
  const sweep = ({ x, reach }: Slot, [left, right]: [number, number]) =>
    [x + left * cell - reach.left, x + right * cell + reach.right] as const
  for (const [index, row] of rows.entries()) {
    if (!row) continue
    const [left, right] = sweep(behind, row)
    const isCovered = rows.some((other, otherIndex) => {
      if (!other) return false
      const gap = behind.y + index * cell - (front.y + otherIndex * cell)
      const [otherLeft, otherRight] = sweep(front, other)
      return Math.abs(gap) < cell - 0.01 && left < otherRight - 0.01 && otherLeft < right - 0.01
    })
    if (isCovered) return index
  }
  return SPRITE_HEIGHT
}

const everyone = outline(PIGS)

describe('농장 자리', () => {
  it.each(COUNTS)('%i마리가 언제 어디로 걷든 겹치지 않는다', (count) => {
    const slots = layOut(count)
    expect(slots).toHaveLength(count)
    for (const [index, behind] of slots.entries()) {
      for (const front of slots.slice(index + 1)) {
        const isSameRow = Math.abs(front.y - behind.y) < 30
        // 앞줄 돼지의 모자는 뒷줄 돼지의 다리까지만 가린다. 같은 줄은 아예 닿지 않는다.
        const allowed = isSameRow ? SPRITE_HEIGHT : 16
        expect(coveredFrom(behind, front, everyone), `${index}번`).toBeGreaterThanOrEqual(allowed)
      }
    }
  })

  it.each(COUNTS)('%i마리 모두 농장 안에서만 걷는다', (count) => {
    for (const { x, y, scale, reach } of layOut(count)) {
      expect(Math.min(reach.left, reach.right)).toBeGreaterThanOrEqual(16)
      expect(Math.max(reach.left, reach.right)).toBeLessThanOrEqual(300)
      expect(x - reach.left).toBeGreaterThanOrEqual(168)
      expect(x + 232 * scale + reach.right).toBeLessThanOrEqual(FARM_WIDTH - 8)
      expect(y).toBeGreaterThan(200)
      expect(y + 200 * scale).toBeLessThan(FARM_HEIGHT)
    }
  })

  it('6마리까지는 원래 크기, 7마리부터는 85%다', () => {
    expect(COUNTS.map((count) => layOut(count)[0]?.scale)).toEqual([
      ...Array(6).fill(1),
      ...Array(4).fill(0.85),
    ])
  })

  it('시안에 있는 자리와 같다', () => {
    const spots = (count: number) =>
      layOut(count).map(({ x, y }) => [x, y].map((value) => Math.round(value * 10) / 10))
    expect(spots(1)).toEqual([[564, 386]])
    expect(spots(3)).toEqual([
      [584, 286],
      [284, 426],
      [844, 446],
    ])
    expect(spots(6)).toEqual([
      [354, 266],
      [684, 286],
      [1054, 284],
      [184, 416],
      [464, 496],
      [784, 506],
    ])
    expect(spots(10).slice(0, 4)).toEqual([
      [341.4, 279.6],
      [646.4, 287.6],
      [901.4, 279.6],
      [186.4, 415.6],
    ])
    expect(layOut(6).map(({ facing }) => facing)).toEqual([
      'right',
      'left',
      'right',
      'left',
      'right',
      'right',
    ])
  })

  it.each([0, 11, 1.5])('%s마리는 놓을 수 없다', (count) => {
    expect(() => layOut(count)).toThrow('1~10마리만')
  })
})
