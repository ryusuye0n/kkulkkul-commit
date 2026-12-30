import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { layOut } from '../src/farm-layout.ts'
import { drawFalling, planWalk, walkStyle } from '../src/farm-motion.ts'
import { drawFarmScenery, type Season, seasonOf } from '../src/farm-scenery.ts'
import { drawFarm, splitLegs } from '../src/farm-view.ts'
import { findPig, PIGS, type Pig } from '../src/pigs.ts'
import { drawPig } from '../src/sprite.ts'
import type { PigState } from '../src/state.ts'
import { pigEntry } from './fixtures.ts'

const SEASONS: Season[] = ['봄', '여름', '가을', '겨울']
const hash = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 16)
const get = (name: string): Pig => {
  const pig = findPig(name)
  if (!pig) throw new Error(`${name} 돼지가 없다`)
  return pig
}
const farm = (names: string[], season: Season = '여름', state: PigState = '산책') =>
  drawFarm(
    names.map((name) => pigEntry(get(name), { state })),
    season,
  )

describe('농장 풍경', () => {
  it.each([
    ['02-28', '겨울'],
    ['03-01', '봄'],
    ['05-31', '봄'],
    ['06-01', '여름'],
    ['08-31', '여름'],
    ['09-01', '가을'],
    ['11-30', '가을'],
    ['12-01', '겨울'],
    ['01-01', '겨울'],
  ])('%s은 %s이다', (day, season) => {
    expect(seasonOf(`2026-${day}`)).toBe(season)
  })

  // 시안과 픽셀로 맞춘 그림이다. 깨지면 스냅샷을 갱신하기 전에 왜 바뀌었는지 확인한다.
  it('네 계절의 풍경과 떨어지는 조각이 시안과 같다', () => {
    const drawn = SEASONS.map((season) => [
      season,
      `${hash(drawFarmScenery(season))} ${hash(drawFalling(season).body)}`,
    ])
    expect(Object.fromEntries(drawn)).toMatchInlineSnapshot(`
      {
        "가을": "73e806ca4c0e57dd 756c26dd455cb114",
        "겨울": "ad08a62eccf4eeb5 a7759d370d3fa503",
        "봄": "63b1a5c963876b98 a98d847242bef6c0",
        "여름": "40749477ba1036ec e3b0c44298fc1c14",
      }
    `)
  })

  it('여름에는 아무것도 떨어지지 않는다', () => {
    expect(drawFalling('여름')).toEqual({ style: '', body: '' })
  })
})

describe('걷기', () => {
  it('제자리에서 시작해 양쪽 끝을 들르고 제자리로 돌아온다', () => {
    for (let count = 1; count <= 10; count++) {
      for (const [index, slot] of layOut(count).entries()) {
        const segments = planWalk(slot, index)
        const stops = segments.map(({ to }) => to)
        expect(segments[0]?.from).toBe(0)
        expect(stops.at(-1)).toBe(0)
        for (const [at, { from }] of segments.entries()) {
          if (at > 0) expect(from).toBe(stops[at - 1])
        }
        const [left, right] = [-Math.min(...stops), Math.max(...stops)]
        expect(left).toBeLessThanOrEqual(slot.reach.left)
        expect(left).toBeGreaterThan(slot.reach.left - 4)
        expect(right).toBeLessThanOrEqual(slot.reach.right)
        expect(right).toBeGreaterThan(slot.reach.right - 4)
        // 처음에는 바라보는 쪽으로 걷는다.
        const first = segments.find(({ from, to }) => from !== to)
        expect(Math.sign(first?.to ?? 0)).toBe(slot.facing === 'left' ? -1 : 1)
        for (const { seconds } of segments) expect(seconds).toBeGreaterThan(0)
      }
    }
  })

  it('갈 곳이 없으면 쉬기만 한다', () => {
    const slot = { x: 0, y: 0, scale: 1, facing: 'right', reach: { left: 3, right: 0 } } as const
    const segments = planWalk(slot, 0)
    expect(segments).toHaveLength(4)
    expect(segments.every(({ from, to }) => from === 0 && to === 0)).toBe(true)
    expect(walkStyle(slot, 0, false)).not.toContain('steps(')
  })

  it('움직임의 CSS가 그대로다', () => {
    const slot = { x: 0, y: 0, scale: 1, facing: 'left', reach: { left: 20, right: 40 } } as const
    expect(walkStyle(slot, 3, true)).toMatchSnapshot()
    expect(SEASONS.map((season) => drawFalling(season).style)).toMatchSnapshot()
  })
})

describe('다리 나누기', () => {
  it('나눈 조각을 합치면 원래 그림이다', () => {
    for (const pig of PIGS) {
      const { body, front, back } = splitLegs(pig)
      expect(body.size + front.size + back.size, pig.name).toBe(drawPig(pig).size)
      expect(new Map([...body, ...front, ...back]), pig.name).toEqual(drawPig(pig))
    }
  })

  it('맨다리는 두 쌍으로 나뉘고, 소품이 덮은 다리는 몸에 붙는다', () => {
    const { front, back } = splitLegs(get('kotlin'))
    expect([front.has('5,19'), front.has('13,21'), back.has('8,19'), back.has('16,20')]).toEqual([
      true,
      true,
      true,
      true,
    ])
    expect(front.has('5,18')).toBe(false)
    const mini = splitLegs(get('mini'))
    expect([mini.front.has('13,20'), mini.back.has('9,20')]).toEqual([true, true])
    expect(mini.back.has('9,19')).toBe(false)
    const ghost = splitLegs(get('ghost'))
    expect(ghost.front.size + ghost.back.size).toBe(0)
  })
})

describe('농장 그림', () => {
  it('제목에 계절과 돼지, 상태를 적는다', () => {
    expect(farm(['kotlin', 'go'])).toContain(
      '<title>여름 돼지 농장 · Kotlin 돼지(산책), Go 돼지(산책)</title>',
    )
  })

  it('산책하는 돼지만 걷는다', () => {
    expect(farm(['kotlin'])).toContain('@keyframes move0{')
    for (const state of ['낮잠', '배고픔', '삼겹살', '돈가스', '햄'] as const) {
      expect(farm(['kotlin'], '여름', state), state).not.toContain('@keyframes move0{')
    }
    // 햄은 만난 돼지여도 접시에 가만히 있는다.
    expect(farm(['ham'])).not.toContain('@keyframes move0{')
  })

  it('자는 돼지는 머리 위에 zZ가 뜬다', () => {
    const count = (svg: string) => svg.split('class="sleep"').length - 1
    expect(count(farm(['kotlin', 'go'], '여름', '낮잠'))).toBe(2)
    expect(count(farm(['kotlin']))).toBe(0)
  })

  it('안 잠 말풍선은 깨어 있는 흑돼지에게만 있다', () => {
    const bubble = 'M75.5 -46h81v46h-81z'
    expect(farm(['black'])).toContain(bubble)
    expect(farm(['black'], '여름', '배고픔')).not.toContain(bubble)
    expect(farm(['kotlin'])).not.toContain(bubble)
  })

  it('글자가 적힌 돼지만 왼쪽을 볼 때 덮어 그릴 글자를 가진다', () => {
    // 두 번째 자리는 왼쪽을 보고 선다.
    const svg = farm(['kotlin', 'javascript', 'go'].slice(0, 2))
    expect(svg).toContain('<g class="text0" opacity="0">')
    expect(svg).toContain('<g class="text1" opacity="1">')
    expect(farm(['go'])).not.toContain('class="text0"')
  })

  it('방치하면 모두 같은 고기가 된다', () => {
    expect(farm(['kotlin', 'go'], '여름', '햄').replace(/<title>.*<\/title>/, '')).toBe(
      farm(['dart', 'rust'], '여름', '햄').replace(/<title>.*<\/title>/, ''),
    )
  })

  it('확정된 농장 그림과 같다', () => {
    const six = ['go', 'black', 'python', 'bandage', 'kotlin', 'javascript']
    const drawn = [
      ...SEASONS.map((season) => hash(farm(six, season))),
      hash(farm(six, '겨울', '낮잠')),
      hash(farm([...six, 'scss'], '봄')),
    ]
    expect(drawn).toMatchSnapshot()
  })

  it('10마리여도 가볍고, 움직임을 끈 사람에게는 멈춰 보인다', () => {
    const biggest = [...PIGS]
      .sort((a, b) => farm([b.slug]).length - farm([a.slug]).length)
      .slice(0, 10)
      .map(({ slug }) => slug)
    const svg = farm(biggest, '겨울')
    expect(Buffer.byteLength(svg)).toBeLessThan(100 * 1024)
    expect(svg).toContain('@media(prefers-reduced-motion:reduce){*{animation:none!important}}')
    expect(svg).not.toContain('NaN')
    expect(svg).not.toContain('undefined')
  })
})
