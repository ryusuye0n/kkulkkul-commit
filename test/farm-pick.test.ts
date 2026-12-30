import { describe, expect, it, vi } from 'vitest'
import { isFarmOn, pickFarmPigs } from '../src/farm-pick.ts'
import { PIGS } from '../src/pigs.ts'
import type { Settings } from '../src/settings.ts'
import { activity, commit, pigEntry } from './fixtures.ts'

const DAYS: Record<string, string> = {
  basic: '2026-01-01',
  black: '2026-02-01',
  bandage: '2026-03-01',
  mini: '2026-03-02',
  kotlin: '2026-01-02',
  dart: '2026-01-03',
  go: '2026-01-04',
  csharp: '2026-01-05',
}
const farm = (days = DAYS) => PIGS.map((pig) => pigEntry(pig, { metOn: days[pig.slug] ?? null }))
const commits = [
  commit('2026-05-01', { languages: ['Go'] }),
  commit('2026-06-01', { languages: ['Kotlin', 'Dart'] }),
  commit('2026-06-02', { languages: ['Dart'] }),
]

const pick = (settings: Settings, { days = DAYS, day = '2026-06-30', warn = vi.fn() } = {}) => ({
  slugs: pickFarmPigs(activity({ commits }), farm(days), { settings, day, warn }).map(
    ({ pig }) => pig.slug,
  ),
  warnings: warn.mock.calls.flat(),
})

describe('농장 켜기', () => {
  it.each([
    [undefined, false, 0],
    ['켜기', true, 0],
    ['켬', true, 0],
    ['ON', true, 0],
    ['true', true, 0],
    ['끄기', false, 0],
    ['끔', false, 0],
    ['off', false, 0],
    ['False', false, 0],
    ['아마도', false, 1],
    ['constructor', false, 1],
  ])('농장: %s → %s', (farm, expected, warnings) => {
    const warn = vi.fn()
    expect(isFarmOn({ farm }, warn)).toBe(expected)
    expect(warn).toHaveBeenCalledTimes(warnings)
    if (warnings) expect(warn).toHaveBeenCalledWith(`농장은 켜기나 끄기로 적는다: ${farm}`)
  })
})

describe('농장에 나올 돼지', () => {
  it('안 적으면 최근에 쓴 언어, 최근에 만난 순서로 6마리를 고르고 도감 순서로 세운다', () => {
    // Dart, Kotlin, Go 다음에 미니피그, 반창고, 흑돼지
    const expected = ['black', 'bandage', 'mini', 'kotlin', 'dart', 'go']
    expect(pick({})).toEqual({ slugs: expected, warnings: [] })
    expect(pick({ rest: '최근에 쓴 언어' })).toEqual({ slugs: expected, warnings: [] })
    expect(pick({ max: '1' }).slugs).toEqual(['dart'])
    expect(pick({ max: '2마리' }).slugs).toEqual(['kotlin', 'dart'])
    expect(pick({ max: '10' }).slugs).toHaveLength(8)
  })

  it('고른 돼지가 먼저 나오고 같은 돼지는 한 번만 나온다', () => {
    expect(pick({ pigs: ['C#', 'csharp', '기본 돼지'], max: '3' }).slugs).toEqual([
      'basic',
      'dart',
      'csharp',
    ])
    expect(pick({ pigs: ['Go', '흑돼지'], rest: '비워두기' }).slugs).toEqual(['black', 'go'])
  })

  it('최대를 안 적으면 고른 돼지가 6마리를 넘어도 다 나온다', () => {
    expect(pick({ pigs: Object.keys(DAYS) }).slugs).toHaveLength(8)
    expect(pick({ pigs: Object.keys(DAYS), max: '3' }).slugs).toEqual(['basic', 'black', 'bandage'])
    const everyone = Object.fromEntries(PIGS.map(({ slug }) => [slug, '2026-01-01']))
    const names = PIGS.slice(0, 12).map(({ name }) => name)
    expect(pick({ pigs: names }, { days: everyone }).slugs).toHaveLength(10)
  })

  it('못 만났거나 없는 돼지는 알려 주고 다른 돼지로 채운다', () => {
    const { slugs, warnings } = pick({ pigs: ['유니콘 돼지', '없는 돼지'] })
    expect(slugs).toHaveLength(6)
    expect(slugs).not.toContain('unicorn')
    expect(warnings).toEqual([
      expect.stringContaining('아직 만나지 못해서 농장에 나올 수 없다'),
      '농장에 내보낼 돼지를 찾지 못했다: 없는 돼지',
    ])
  })

  it.each(['0', '11', '많이', '-1', '3.5', '6마리쯤'])(
    '최대: %s는 알려 주고 기본으로 돌린다',
    (max) => {
      const { slugs, warnings } = pick({ max })
      expect(slugs).toHaveLength(6)
      expect(warnings).toEqual([`농장의 최대는 1부터 10까지 적는다: ${max}`])
    },
  )

  it('모르는 채우기 방법은 알려 주고 최근에 쓴 언어로 채운다', () => {
    expect(pick({ rest: '아무나' })).toEqual({
      slugs: pick({}).slugs,
      warnings: ['나머지는 최근에 쓴 언어, 랜덤, 비워두기 중에서 적는다: 아무나'],
    })
  })

  it('랜덤은 하루 동안 같고 날이 바뀌면 달라진다', () => {
    const draw = (day: string) => pick({ rest: '랜덤', max: '3' }, { day }).slugs.join()
    expect(draw('2026-06-30')).toBe(draw('2026-06-30'))
    const week = Array.from({ length: 7 }, (_, index) => draw(`2026-06-0${index + 1}`))
    expect(new Set(week).size).toBeGreaterThan(3)
    expect(pick({ rest: '랜덤' }).warnings).toEqual([])
  })

  it('아무도 못 만났거나 전부 비워 두면 기본 돼지가 나온다', () => {
    expect(pick({}, { days: {} }).slugs).toEqual(['basic'])
    expect(pick({ rest: '비워두기' }).slugs).toEqual(['basic'])
  })
})
