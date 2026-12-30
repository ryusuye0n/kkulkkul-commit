import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { addDays } from '../src/calendar.ts'
import { buildFarm, type FarmPig, metDays } from '../src/farm.ts'
import { PIGS } from '../src/pigs.ts'
import { activity, commit, daily, seoul } from './fixtures.ts'

const now = new Date(seoul('2026-06-30'))
const get = (farm: FarmPig[], slug: string) => farm.find((entry) => entry.pig.slug === slug)

describe('농장', () => {
  it('돼지마다 진행도, 만난 날, 상태를 한데 모은다', () => {
    const farm = buildFarm(activity({ commits: daily('2026-06-25', 6) }), { now })
    expect(farm.map((entry) => entry.pig)).toEqual(PIGS)
    expect(get(farm, 'basic')).toMatchObject({
      value: 6,
      remaining: 0,
      metOn: '2026-06-25',
      state: '산책',
    })
    expect(get(farm, 'piggy-bank')).toMatchObject({ value: 6, remaining: 24, metOn: null })
  })

  it('조건이 다시 모자라도 한 번 만난 돼지는 처음 만난 날 그대로 남는다', () => {
    const farm = buildFarm(activity({ stars: 3 }), { now, met: { unicorn: '2025-05-05' } })
    expect(get(farm, 'unicorn')).toMatchObject({ value: 3, remaining: 0, metOn: '2025-05-05' })
    const again = buildFarm(activity({ stars: 300 }), { now, met: { unicorn: '2025-05-05' } })
    expect(get(again, 'unicorn')?.metOn).toBe('2025-05-05')
  })

  it('언어 돼지는 그 언어 커밋을, 나머지는 만난 날부터의 커밋을 함께한 것으로 센다', () => {
    const go = { languages: ['Go'] }
    const commits = [
      commit('2026-06-01', go),
      commit('2026-06-02', go),
      commit('2026-06-02', go),
      commit('2026-06-02'),
      commit('2026-06-03'),
    ]
    const met = { ninja: '2026-06-02', unicorn: '2026-06-04' }
    const farm = buildFarm(activity({ commits }), { now, met })
    const together = (slug: string) => get(farm, slug)?.together
    expect(together('basic')).toEqual({ commits: 5, bestDay: 3 })
    expect(together('go')).toEqual({ commits: 3, bestDay: 2 })
    expect(together('ninja')).toEqual({ commits: 4, bestDay: 3 })
    expect(together('unicorn')).toEqual({ commits: 0, bestDay: 0 })
    expect(together('golden')).toEqual({ commits: 0, bestDay: 0 })
  })

  it('저장할 값에는 만난 돼지만 들어간다', () => {
    const farm = buildFarm(activity({ commits: [commit('2026-06-30')], stars: 100 }), { now })
    expect(metDays(farm)).toEqual({ basic: '2026-06-30', unicorn: '2026-06-30' })
  })

  it('시간대를 바꾸면 날짜도 바뀐다', () => {
    const commits = [commit('2026-06-30', { time: '01:00' })]
    const farm = buildFarm(activity({ commits }), { now, timeZone: 'America/New_York' })
    expect(get(farm, 'basic')?.metOn).toBe('2026-06-29')
  })

  it('어떤 기록이 와도 만난 돼지만 남은 양이 0이고, 저장한 값으로 다시 계산해도 같다', () => {
    const record = fc
      .array(fc.tuple(fc.nat(900), fc.constantFrom('Zig', 'Perl', 'Dart'), fc.nat(30)), {
        maxLength: 120,
      })
      .map((list) =>
        activity({
          commits: list
            .toSorted(([a], [b]) => a - b)
            .map(([offset, language, additions]) =>
              commit(addDays('2024-01-01', offset), { languages: [language], additions }),
            ),
        }),
      )
    fc.assert(
      fc.property(record, (input) => {
        const farm = buildFarm(input, { now })
        for (const { metOn, remaining } of farm) expect(remaining === 0).toBe(metOn !== null)
        expect(buildFarm(input, { now, met: metDays(farm) })).toEqual(farm)
      }),
      { numRuns: 50 },
    )
  })
})
