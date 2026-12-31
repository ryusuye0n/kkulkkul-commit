import { describe, expect, it, vi } from 'vitest'
import { PIG_WIDTH } from '../src/farm-layout.ts'
import { planRoam, readSpace, roamStyle, SPACE_LIMITS, UNIT } from '../src/farm-roam.ts'
import { drawPigsOnly } from '../src/farm-view.ts'
import { findPig, PIGS } from '../src/pigs.ts'
import type { PigState } from '../src/state.ts'
import { pigEntry } from './fixtures.ts'

const slugs = PIGS.map(({ slug }) => slug)
const usual = { width: 800, height: 200 }
const draw = (names: string[], state: PigState = '산책', space = usual) =>
  drawPigsOnly(
    names.map((name) => {
      const pig = findPig(name)
      if (!pig) throw new Error(`${name} 돼지가 없다`)
      return pigEntry(pig, { state })
    }),
    space,
  )

describe('돌아다닐 공간 읽기', () => {
  const read = (settings: { width?: string; height?: string }) => {
    const warn = vi.fn()
    return { space: readSpace(settings, warn), warnings: warn.mock.calls.flat() }
  }

  it('안 적으면 800×200이고, 적으면 그 크기다', () => {
    expect(read({})).toEqual({ space: usual, warnings: [] })
    expect(read({ width: '600', height: '300px' })).toEqual({
      space: { width: 600, height: 300 },
      warnings: [],
    })
    expect(read({ width: '200', height: '600' }).warnings).toEqual([])
    expect(read({ width: '1000', height: '130' }).warnings).toEqual([])
  })

  it('너무 작거나 크면 가까운 크기로 맞추고 알린다', () => {
    expect(read({ width: '199', height: '601' })).toEqual({
      space: { width: 200, height: 600 },
      warnings: [
        '너비는 200부터 1000 사이의 숫자로 적는다: 199',
        '높이는 130부터 600 사이의 숫자로 적는다: 601',
      ],
    })
  })

  it('숫자가 아니면 기본 크기로 하고 알린다', () => {
    for (const width of ['넓게', '-300', '80%', 'a300', '300a']) {
      const { space, warnings } = read({ width })
      expect(space, width).toEqual(usual)
      expect(warnings, width).toHaveLength(1)
    }
  })
})

describe('돌아다닐 길', () => {
  it('어떤 크기와 마릿수여도 공간 밖으로 나가지 않는다', () => {
    const { width, height } = SPACE_LIMITS
    for (const space of [
      { width: width.min, height: height.min },
      { width: width.max, height: height.max },
      usual,
    ]) {
      for (const count of [1, 2, 10]) {
        const roamers = planRoam(slugs.slice(0, count), space)
        expect(roamers).toHaveLength(count)
        for (const { slot, path } of roamers) {
          expect(path).toHaveLength(10)
          expect(path[0]).toEqual({ x: slot.x, y: slot.y })
          expect(path.at(-1)).toEqual(path[0])
          for (const { x, y } of path) {
            expect(x).toBeGreaterThanOrEqual(28)
            expect(x + PIG_WIDTH + 28).toBeLessThanOrEqual(space.width * UNIT + 2)
            expect(y).toBeGreaterThanOrEqual(48)
            expect(y + 192).toBeLessThanOrEqual(space.height * UNIT + 2)
          }
        }
      }
    }
  })

  it('위아래와 좌우로 모두 돌아다니고, 돼지마다 길이 다르다', () => {
    const [first, second] = planRoam(['kotlin', 'go'], { width: 800, height: 400 })
    expect(new Set(first?.path.map(({ x }) => x)).size).toBeGreaterThan(5)
    expect(new Set(first?.path.map(({ y }) => y)).size).toBeGreaterThan(5)
    expect(first?.path).not.toEqual(second?.path)
    expect([first?.slot.facing, second?.slot.facing]).toEqual(['right', 'left'])
  })

  it('다시 그려도 같은 길이고, 한 마리면 가운데에서 시작한다', () => {
    expect(planRoam(['go', 'dart'], usual)).toEqual(planRoam(['go', 'dart'], usual))
    const [{ slot } = { slot: undefined }] = planRoam(['go'], usual)
    expect([(slot?.x ?? 0) + PIG_WIDTH / 2, slot?.y]).toEqual([800, 128])
  })

  it('기본 크기에서 여섯 마리가 자도 서로 겹치지 않는다', () => {
    const slots = planRoam(slugs.slice(0, 6), usual).map(({ slot }) => slot)
    for (const [index, a] of slots.entries()) {
      for (const b of slots.slice(index + 1)) {
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(150)
      }
    }
  })

  it('움직임의 CSS가 그대로다', () => {
    const slot = { x: 100, y: 60, scale: 1, reach: { left: 0, right: 0 } }
    const path = [
      { x: 100, y: 60 },
      { x: 156, y: 60 },
      { x: 156, y: 88 },
      { x: 100, y: 60 },
    ]
    expect(roamStyle({ slot: { ...slot, facing: 'left' }, path }, 0, true)).toMatchSnapshot()
    expect(roamStyle({ slot: { ...slot, facing: 'right' }, path }, 1, true)).toMatchSnapshot()
    expect(roamStyle({ slot: { ...slot, facing: 'left' }, path }, 0, false)).not.toContain('text0')
  })
})

describe('돼지만 나오는 그림', () => {
  it('정한 크기의 투명한 그림에 돼지만 있다', () => {
    const svg = draw(['kotlin', 'go'], '산책', { width: 600, height: 300 })
    expect(svg).toContain('width="600" height="300" viewBox="0 0 1200 600"')
    expect(svg).toContain('<title>돼지 농장 · Kotlin 돼지(산책), Go 돼지(산책)</title>')
    expect(svg).toContain('@keyframes move1{')
    // 헛간의 도감 간판
    expect(svg).not.toContain('#6b4529')
    expect(svg).not.toContain('class="fall0"')
  })

  it('산책하는 돼지만 돌아다닌다', () => {
    expect(draw(['kotlin'], '낮잠')).not.toContain('@keyframes move0{')
    expect(draw(['ham'])).not.toContain('@keyframes move0{')
  })

  it('아래에 있는 돼지를 앞에 그린다', () => {
    const svg = draw(slugs.slice(0, 6), '산책', { width: 800, height: 600 })
    const tops = [...svg.matchAll(/<g transform="translate\(\d+ (\d+)\) scale\(1\)">/g)].map(
      ([, y]) => Number(y),
    )
    expect(tops).toHaveLength(6)
    expect(tops).toEqual(tops.toSorted((a, b) => a - b))
  })

  it('10마리여도 가볍고, 움직임을 끈 사람에게는 멈춰 보인다', () => {
    const sizes = new Map(slugs.map((slug) => [slug, draw([slug]).length]))
    const heaviest = slugs.toSorted((a, b) => (sizes.get(b) ?? 0) - (sizes.get(a) ?? 0))
    const svg = draw(heaviest.slice(0, 10), '산책', { width: 1000, height: 600 })
    expect(Buffer.byteLength(svg)).toBeLessThan(100 * 1024)
    expect(svg).toContain('@media(prefers-reduced-motion:reduce){*{animation:none!important}}')
    expect(svg).not.toMatch(/NaN|undefined/)
  })
})
