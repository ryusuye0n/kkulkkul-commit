import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import type { FarmPig } from '../src/farm.ts'
import { textToSvg } from '../src/glyphs.ts'
import { describeMeeting, drawPigCard, drawTile } from '../src/pig-card.ts'
import { findPig, PIGS, type Pig, type Scene } from '../src/pigs.ts'
import { drawScenery } from '../src/scenery.ts'
import { pigEntry } from './fixtures.ts'

const pigOf = (name: string): Pig => {
  const pig = findPig(name)
  if (!pig) throw new Error(name)
  return pig
}
const met = (name: string, extra: Partial<FarmPig> = {}) =>
  pigEntry(pigOf(name), { metOn: '2026-05-07', ...extra })
const unmet = (name: string, value = 0) => pigEntry(pigOf(name), { value })

const hash = (svg: string) => createHash('sha256').update(svg).digest('hex').slice(0, 16)
/** 글자를 그린 윤곽선. 색과 위치는 빼고 글자 모양만 비교한다. */
const outline = (text: string, font: 'do-hyeon' | 'plex-sans-kr', size: number) =>
  / d="([^"]+)"/.exec(textToSvg(text, { x: 0, y: 0, font, size, color: '' }))?.[1] ?? text

describe('만난 날과 남은 양', () => {
  it.each([
    [met('go'), '2026년 5월 7일에 만남'],
    [unmet('wild-boar', 17), '13번 남음'],
    [unmet('cleaner', 7420), '2,580줄 남음'],
    [unmet('robot', 21), '29%p 남음'],
    [unmet('fossil'), '안 모으는 게 좋아요'],
    [met('fossil'), '2026년 5월 7일에 만남'],
  ])('%#: %s', (entry, expected) => {
    expect(describeMeeting(entry)).toBe(expected)
  })
})

// 시안과 픽셀로 비교해 맞춘 그림이다. 깨지면 갱신하기 전에 시안과 다시 비교한다.
describe('확정된 디자인', () => {
  it.each<Scene | '안개'>(['봄', '여름', '가을', '겨울', '밤', '별밤', '안개'])(
    '%s 풍경',
    (scene) => {
      expect(hash(drawScenery(scene))).toMatchSnapshot()
    },
  )

  it('만난 돼지와 못 만난 돼지의 칸과 카드', () => {
    const go = met('go', { together: { commits: 517, bestDay: 13 } })
    const boar = unmet('wild-boar', 17)
    expect(
      [go, boar].flatMap((entry) => [drawTile(entry), drawPigCard(entry)]).map(hash),
    ).toMatchSnapshot()
  })
})

describe('돼지 카드', () => {
  it('함께한 기록과 번호를 적는다', () => {
    const svg = drawPigCard(met('go', { together: { commits: 1234, bestDay: 13 } }))
    expect(svg).toContain(outline('1,234개', 'do-hyeon', 29.7))
    expect(svg).toContain(outline('하루 13개', 'do-hyeon', 29.7))
    expect(svg).toContain(outline('025/066', 'plex-sans-kr', 16.2))
    expect(svg).toContain('<title>Go 돼지 · Go 커밋 500개 하기 · 2026년 5월 7일에 만남</title>')
  })

  it('못 만난 돼지는 기록을 숨기고 그림자로 그린다', () => {
    const svg = drawPigCard(unmet('go', 120))
    expect(svg).toContain(outline('???', 'do-hyeon', 29.7))
    expect(svg).not.toContain('#7fd6e8')
    expect(drawTile(unmet('go'))).not.toContain('#7fd6e8')
    expect(drawTile(met('go'))).toContain('#7fd6e8')
  })

  it.each([
    [0, 0],
    [49, 0],
    [50, 1],
    [499, 9],
  ])('500개 중 %i개면 막대가 %i칸 찬다', (value, filled) => {
    const svg = drawPigCard(unmet('go', value))
    expect(svg.split('fill="#e0567c"').length - 1).toBe(filled)
    expect(svg.split('fill="#e3d3bd"').length - 1).toBe(10 - filled)
  })

  it('만난 돼지는 막대 대신 반짝임이 있다', () => {
    expect(drawPigCard(met('go'))).not.toContain('#e3d3bd')
    expect(drawPigCard(met('go'))).toContain('fill-opacity')
    expect(drawPigCard(unmet('go'))).not.toContain('fill-opacity')
  })

  it('66종 모두 이미지 밖의 것을 쓰지 않고 그린다', () => {
    for (const pig of PIGS) {
      for (const entry of [pigEntry(pig), pigEntry(pig, { metOn: '2026-05-07' })]) {
        for (const svg of [drawTile(entry), drawPigCard(entry)]) {
          expect(svg).toMatch(/^<svg .*<\/svg>$/)
          expect(svg).not.toMatch(/NaN|undefined|<text|<image|href|font-family/)
        }
      }
    }
  })
})
