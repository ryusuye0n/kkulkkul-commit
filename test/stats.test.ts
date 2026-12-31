import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import type { Activity } from '../src/activity.ts'
import { addDays, createClock } from '../src/calendar.ts'
import { measureAbility, STAT_NAMES } from '../src/stats.ts'
import { activity, commit, daily, repeat, seoul } from './fixtures.ts'

const now = new Date(seoul('2026-12-31'))
const measure = (extra: Partial<Activity>, at = now) =>
  measureAbility(activity(extra), createClock(), at)
const stats = (extra: Partial<Activity>, at = now) => measure(extra, at).stats
const many = (count: number, extra = {}) => repeat(count, () => commit('2026-12-30', extra))
const closed = (day: string | null) => ({
  createdAt: seoul('2025-01-01'),
  closedAt: day && seoul(day),
})
const merged = (day: string | null) => ({
  createdAt: seoul('2025-01-01'),
  mergedAt: day && seoul(day),
  forcePushes: 0,
  isOwnRepository: true,
  stars: 0,
})

describe('능력치', () => {
  it('기록이 없으면 모두 0점인 새싹이다', () => {
    const ability = measure({})
    expect(Object.values(ability.stats)).toEqual([0, 0, 0, 0, 0, 0])
    expect(ability).toMatchObject({ overall: 0, type: '새싹' })
  })

  it('먹성은 최근 1년 커밋 수로 오르고 10,000개면 99점이다', () => {
    expect(stats({ commits: many(2500) }).먹성).toBe(50)
    expect(stats({ commits: many(10_000) }).먹성).toBe(99)
    expect(stats({ commits: many(15_000) }).먹성).toBe(99)
  })

  it('1년이 지난 커밋은 세지 않는다', () => {
    expect(stats({ commits: repeat(20, () => commit('2026-01-01')) }).먹성).toBe(4)
    expect(stats({ commits: repeat(20, () => commit('2025-12-31')) }).먹성).toBe(0)
  })

  it('꾸준함은 커밋한 날과 연속 기록을 7대 3으로 섞는다', () => {
    expect(stats({ commits: daily('2026-01-16', 350) }).꾸준함).toBe(99)
    expect(stats({ commits: daily('2026-11-02', 60) }).꾸준함).toBe(47)
    const everyOther = repeat(60, (index) => commit(addDays('2026-08-01', index * 2)))
    expect(stats({ commits: everyOther }).꾸준함).toBe(31)
    expect(stats({ commits: many(60) }).꾸준함).toBe(6)
  })

  it('중간에 하루 쉬어도 가장 긴 연속 기록을 쓴다', () => {
    const commits = [...daily('2026-10-01', 15), ...daily('2026-10-17', 5)]
    expect(stats({ commits }).꾸준함).toBe(26)
  })

  it('해결력은 fix 커밋과 최근 1년에 닫은 이슈를 더한다', () => {
    const commits = [
      ...many(325, { title: 'fix: 오류 수정' }),
      ...many(10, { title: 'feat: 추가' }),
    ]
    const issues = [
      ...repeat(50, () => closed('2026-05-01')),
      ...repeat(50, () => closed('2025-05-01')),
      ...repeat(50, () => closed(null)),
    ]
    expect(stats({ commits, issues }).해결력).toBe(50)
  })

  it('협동심은 리뷰와 최근 1년에 머지된 PR을 더한다', () => {
    const pullRequests = [
      ...repeat(75, () => merged('2026-05-01')),
      ...repeat(50, () => merged('2025-05-01')),
      ...repeat(50, () => merged(null)),
    ]
    expect(stats({ pullRequests, reviews: [{ year: 2026, count: 425 }] }).협동심).toBe(50)
  })

  it('지난해 리뷰는 최근 1년에 걸친 만큼만 센다', () => {
    const reviews = [
      { year: 2026, count: 0 },
      { year: 2025, count: 2000 },
      { year: 2024, count: 9000 },
    ]
    expect(stats({ reviews }, new Date(seoul('2026-01-01'))).협동심).toBe(99)
    expect(stats({ reviews }, new Date(seoul('2026-07-02'))).협동심).toBe(70)
    expect(stats({ reviews }).협동심).toBe(5)
  })

  it('잡식성은 10번 넘게 쓴 언어만 센다', () => {
    const commits = [
      ...many(10, { languages: ['Dart', 'Java'] }),
      ...many(9, { languages: ['PHP'] }),
    ]
    expect(stats({ commits }).잡식성).toBe(36)
  })

  it('청소력은 지운 줄 수로 오른다', () => {
    expect(stats({ commits: many(2, { deletions: 25_000 }) }).청소력).toBe(50)
  })

  it('종합 점수는 여섯 개의 평균이고, 가장 높은 능력치를 고른다', () => {
    const ability = measure({ commits: many(5000, { deletions: 20 }) })
    expect(ability.stats).toMatchObject({ 먹성: 70, 꾸준함: 6, 청소력: 70 })
    expect(ability).toMatchObject({ overall: 24, best: '먹성' })
  })
})

describe('유형', () => {
  const issues = repeat(400, () => closed('2026-05-01'))

  it.each<[string, Partial<Activity>]>([
    ['대식가', { commits: many(2000) }],
    ['성실왕', { commits: daily('2026-03-07', 300) }],
    ['해결사', { commits: many(100), issues }],
    ['협동왕', { commits: many(100), reviews: [{ year: 2026, count: 600 }] }],
    ['잡식가', { commits: many(100, { languages: ['Dart', 'Java', 'Go'] }) }],
    ['청소부', { commits: many(100, { deletions: 400 }) }],
  ])('가장 높은 능력치로 %s가 된다', (type, extra) => {
    expect(measure(extra).type).toBe(type)
  })

  it('1년 커밋이 100개보다 적으면 새싹이다', () => {
    expect(measure({ commits: many(99, { time: '03:00' }), issues }).type).toBe('새싹')
  })

  it('커밋 네 개 중 하나를 새벽에 하면 새벽형이다', () => {
    const at = (dawn: number) =>
      measure({
        commits: [...many(dawn, { time: '05:59' }), ...many(100 - dawn, { time: '06:00' })],
      })
    expect(at(25).type).toBe('새벽형')
    expect(at(24).type).toBe('대식가')
  })
})

it('어떤 기록이 와도 점수는 0~99 정수이고, 같은 기록이면 같은 결과다', () => {
  const record = fc.record({
    commits: fc.array(
      fc
        .tuple(fc.nat(800), fc.constantFrom('Zig', 'Perl'), fc.nat(1_000_000))
        .map(([offset, language, deletions]) =>
          commit(addDays('2025-01-01', offset), { languages: [language], deletions }),
        ),
      { maxLength: 150 },
    ),
    reviews: fc.array(
      fc.record({ year: fc.integer({ min: 2024, max: 2027 }), count: fc.nat(10_000) }),
      { maxLength: 4 },
    ),
  })
  fc.assert(
    fc.property(record, (extra) => {
      const ability = measure(extra)
      for (const score of [ability.overall, ...Object.values(ability.stats)]) {
        expect(Number.isInteger(score) && score >= 0 && score <= 99, `${score}`).toBe(true)
      }
      for (const name of STAT_NAMES) {
        expect(ability.stats[ability.best]).toBeGreaterThanOrEqual(ability.stats[name])
      }
      expect(measure(extra)).toEqual(ability)
    }),
  )
})
