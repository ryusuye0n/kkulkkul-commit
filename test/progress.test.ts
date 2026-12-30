import { describe, expect, it } from 'vitest'
import type { Activity } from '../src/activity.ts'
import { addDays, createClock } from '../src/calendar.ts'
import { PIGS } from '../src/pigs.ts'
import { measureProgress } from '../src/progress.ts'
import { activity, commit, daily, repeat, seoul } from './fixtures.ts'

const TODAY = '2026-06-30'
const measure = (slug: string, record: Partial<Activity>, today = TODAY) =>
  measureProgress(activity(record), createClock(), new Date(seoul(today))).get(slug)
const commits = (...list: ReturnType<typeof commit>[]) => ({ commits: list })
const titled = (...titles: string[]) => ({
  commits: titles.map((title) => commit('2026-06-01', { title })),
})

describe('획득 판정', () => {
  it('기록이 없으면 66종 모두 0이고 아무도 만나지 못한다', () => {
    const all = measureProgress(activity(), createClock(), new Date())
    expect([...all.keys()]).toEqual(PIGS.map((pig) => pig.slug))
    for (const progress of all.values()) expect(progress).toEqual({ value: 0, metOn: null })
  })

  it('첫 커밋을 한 날 기본 돼지를 만난다', () => {
    expect(measure('basic', { commits: daily('2026-06-01', 3) })).toEqual({
      value: 3,
      metOn: '2026-06-01',
    })
  })

  it('언어 돼지는 필요한 개수를 채운 날 만난다', () => {
    const zig = (times: number) => ({
      commits: repeat(times, (i) => commit(addDays('2026-01-01', i), { languages: ['Zig', 'C'] })),
    })
    expect(measure('zig', zig(49))).toEqual({ value: 49, metOn: null })
    expect(measure('zig', zig(51))).toEqual({ value: 51, metOn: '2026-02-19' })
    expect(measure('c', zig(51))).toEqual({ value: 51, metOn: null })
  })

  describe('비율', () => {
    const dawn = (times: number, day = '2026-06-01') =>
      repeat(times, () => commit(day, { time: '05:59' }))
    const noon = (times: number, day = '2026-06-02') => repeat(times, () => commit(day))

    it('커밋이 100개보다 적어도 100개를 기준으로 센다', () => {
      expect(measure('black', { commits: dawn(49) })).toEqual({ value: 49, metOn: null })
      expect(measure('black', { commits: dawn(50) })).toEqual({ value: 50, metOn: '2026-06-01' })
    })

    it('새벽은 0시부터 6시 전까지다', () => {
      const times = ['23:59', '00:00', '05:59', '06:00']
      const list = times.map((time) => commit('2026-06-01', { time }))
      expect(measure('black', { commits: list })?.value).toBe(2)
    })

    it('최근 100개만 보고, 예전에 넘긴 적이 있으면 만난 날을 남긴다', () => {
      expect(measure('black', { commits: [...dawn(60), ...noon(70)] })).toEqual({
        value: 30,
        metOn: '2026-06-01',
      })
      expect(measure('black', { commits: [...dawn(40), ...noon(60), ...dawn(40)] })?.value).toBe(40)
    })

    it('주말은 토요일과 일요일이다', () => {
      const week = daily('2026-06-01', 7)
      expect(measure('vacation', { commits: week })?.value).toBe(2)
      const weekend = repeat(70, (i) => commit(i % 2 ? '2026-06-06' : '2026-06-07'))
      expect(measure('vacation', { commits: weekend })?.metOn).toBe('2026-06-06')
    })

    it('봇 비율도 100개를 기준으로 한다', () => {
      const robot = (bots: number, total: number) =>
        measure('robot', { botCommits: { bots, total } })
      expect(robot(1, 1)).toEqual({ value: 1, metOn: null })
      expect(robot(50, 100)).toEqual({ value: 50, metOn: TODAY })
    })
  })

  describe('커밋 제목', () => {
    it.each([
      'fix: 오류',
      'Fix(api): 오류',
      '[fix] 오류',
      'fixed typo',
      'bugfix: 오류',
      '🐛 :: 오류 수정',
      ':bug: 오류 수정',
      '🚑 급한 수정',
      'hotfix: 오류',
    ])('%s는 fix 커밋이다', (title) => {
      expect(measure('bandage', titled(title))?.value).toBe(1)
    })

    it.each(['feat: fix 버튼 추가', 'fixture 추가', '오류 fix', 'prefix 변경', 'feat: 🐛 이모지'])(
      '%s는 fix 커밋이 아니다',
      (title) => {
        expect(measure('bandage', titled(title))?.value).toBe(0)
      },
    )

    it('hotfix만 소방관 돼지에 센다', () => {
      const list = [
        'hotfix: a',
        '[Hotfix] b',
        '🚑 c',
        ':ambulance: d',
        'fix: e',
        '🐛 f',
        'a hotfix',
        'feat: 🚑 이모지',
      ]
      expect(measure('firefighter', titled(...list))?.value).toBe(4)
    })

    it('제목이 점 하나일 때만 닌자 돼지다', () => {
      expect(measure('ninja', titled('.', ' . ', '..', '...', '끝.'))?.value).toBe(2)
    })

    it('금요일 저녁 6시부터 한 배포만 폭탄 돼지다', () => {
      const deploy = (day: string, time: string, title = '배포') => commit(day, { time, title })
      expect(measure('bomb', commits(deploy('2026-06-05', '18:00')))).toEqual({
        value: 1,
        metOn: '2026-06-05',
      })
      const others = [
        deploy('2026-06-05', '17:59'),
        deploy('2026-06-04', '20:00'),
        deploy('2026-06-05', '20:00', '작업'),
      ]
      expect(measure('bomb', commits(...others))?.value).toBe(0)
      const words = ['Deploy v2', 'release 1.0', '릴리즈', '릴리스 노트', 'undeployed']
      const friday = words.map((title) => deploy('2026-06-05', '23:00', title))
      expect(measure('bomb', commits(...friday))?.value).toBe(4)
    })
  })

  describe('연속과 휴식', () => {
    it('가장 길게 이어진 날을 센다', () => {
      const list = [...daily('2026-01-01', 30), ...daily('2026-03-01', 4)]
      expect(measure('piggy-bank', { commits: list })).toEqual({ value: 30, metOn: '2026-01-30' })
      expect(measure('golden', { commits: list })).toEqual({ value: 30, metOn: null })
      expect(measure('piggy-bank', { commits: daily('2026-01-01', 29) })?.metOn).toBeNull()
    })

    it('하루에 여러 번 커밋해도 하루로 센다', () => {
      const list = repeat(5, () => commit('2026-06-01'))
      expect(measure('piggy-bank', { commits: list })?.value).toBe(1)
    })

    it('한국 시간 자정으로 날을 나눈다', () => {
      const list = [
        commit('2026-06-01', { time: '23:59' }),
        commit('2026-06-02', { time: '00:01' }),
      ]
      expect(measure('piggy-bank', { commits: list })?.value).toBe(2)
    })

    it.each([
      ['samgyeopsal', 14],
      ['donkatsu', 21],
      ['ham', 30],
      ['fossil', 365],
    ])('%s는 %i일을 쉰 날 만난다', (slug, days) => {
      const rested = (count: number) =>
        measure(slug, commits(commit('2025-01-01')), addDays('2025-01-01', count))
      expect(rested(days - 1)).toEqual({ value: days - 1, metOn: null })
      expect(rested(days)).toEqual({ value: days, metOn: addDays('2025-01-01', days) })
      expect(rested(days + 5)).toEqual({ value: days + 5, metOn: addDays('2025-01-01', days) })
    })

    it('예전에 쉰 기록으로도 만난다', () => {
      const list = [commit('2026-05-01'), commit('2026-05-20'), ...daily('2026-06-20', 11)]
      expect(measure('samgyeopsal', { commits: list })).toEqual({
        value: 31,
        metOn: '2026-05-15',
      })
    })

    it('미래로 적힌 커밋은 오늘 한 것으로 본다', () => {
      const list = [commit('2026-06-29'), commit('2030-01-01')]
      expect(measure('ham', { commits: list })?.value).toBe(1)
      expect(measure('piggy-bank', { commits: list })?.value).toBe(2)
    })
  })

  it('10줄 이하로 바꾼 커밋만 미니피그에 세고, 빈 커밋은 뺀다', () => {
    const change = (additions: number, deletions: number) =>
      commit('2026-06-01', { additions, deletions })
    expect(
      measure('mini', commits(change(4, 6), change(1, 0), change(5, 6), change(0, 0)))?.value,
    ).toBe(2)
  })

  it('지운 줄은 날짜순으로 더한다', () => {
    const list = [
      commit('2026-06-01', { deletions: 6000 }),
      commit('2026-06-02', { deletions: 3999 }),
      commit('2026-06-03', { deletions: 1 }),
    ]
    expect(measure('cleaner', { commits: list })).toEqual({ value: 10_000, metOn: '2026-06-03' })
  })

  it('같은 레포를 1년 넘게 쉬었다가 커밋하면 좀비 돼지다', () => {
    const list = (gap: number, repository = 0) =>
      commits(commit('2025-01-01'), commit(addDays('2025-01-01', gap), { repository }))
    expect(measure('zombie', list(364))?.value).toBe(0)
    expect(measure('zombie', list(365))).toEqual({ value: 1, metOn: '2026-01-01' })
    expect(measure('zombie', list(400, 1))?.value).toBe(0)
  })

  it('README 수정과 충돌 해결을 센다', () => {
    const list = [
      commit('2026-06-01', { editsReadme: true }),
      commit('2026-06-01', { editsReadme: true, resolvesConflict: true }),
      commit('2026-06-01'),
    ]
    expect(measure('scholar', { commits: list })?.value).toBe(2)
    expect(measure('conflict', { commits: list })?.value).toBe(1)
  })

  it('10번 넘게 커밋한 언어만 얼룩돼지에 센다', () => {
    const use = (language: string, times: number, day: string) =>
      repeat(times, () => commit(day, { languages: [language] }))
    const four = ['Go', 'C', 'Lua', 'R'].flatMap((name) => use(name, 10, '2026-06-01'))
    expect(measure('spotted', { commits: [...four, ...use('PHP', 9, '2026-06-02')] })).toEqual({
      value: 4,
      metOn: null,
    })
    expect(measure('spotted', { commits: [...four, ...use('PHP', 10, '2026-06-02')] })).toEqual({
      value: 5,
      metOn: '2026-06-02',
    })
  })

  describe('이슈, PR, 스타', () => {
    const issue = (created: string, closed: string | null = null) => ({
      createdAt: seoul(created),
      closedAt: closed && seoul(closed),
    })
    const pr = (extra = {}) => ({
      createdAt: seoul('2026-06-01'),
      mergedAt: seoul('2026-06-03'),
      forcePushes: 0,
      isOwnRepository: false,
      stars: 100,
      ...extra,
    })

    it('커밋하지 않은 날 쓴 이슈만 유령 돼지에 센다', () => {
      const issues = [issue('2026-06-01'), issue('2026-06-02')]
      expect(measure('ghost', { issues, commits: [commit('2026-06-01')] })?.value).toBe(1)
    })

    it('순서가 섞여 있어도 조건을 채운 날을 맞게 찾는다', () => {
      const days = ['05', '01', '04', '02', '03', '06']
      const issues = days.map((day) => issue(`2026-06-${day}`))
      expect(measure('ghost', { issues })).toEqual({ value: 6, metOn: '2026-06-05' })
    })

    it('1년 묵은 이슈를 닫으면 날개 돼지를 만난다', () => {
      const close = (days: number) =>
        measure('winged', { issues: [issue('2025-01-01', addDays('2025-01-01', days))] })
      expect(close(364)?.value).toBe(0)
      expect(close(365)).toEqual({ value: 1, metOn: '2026-01-01' })
      expect(measure('winged', { issues: [issue('2020-01-01')] })?.value).toBe(0)
    })

    it('스타 100개 이상인 남의 레포에 머지되면 우주 돼지를 만난다', () => {
      expect(measure('space', { pullRequests: [pr()] })).toEqual({ value: 1, metOn: '2026-06-03' })
      const others = [pr({ stars: 99 }), pr({ isOwnRepository: true }), pr({ mergedAt: null })]
      expect(measure('space', { pullRequests: others })?.value).toBe(0)
    })

    it('강제 푸시는 PR마다 더한다', () => {
      const pullRequests = [
        pr({ forcePushes: 20 }),
        pr({ forcePushes: 10, createdAt: seoul('2026-06-09') }),
      ]
      expect(measure('wild-boar', { pullRequests })).toEqual({ value: 30, metOn: '2026-06-09' })
    })

    it('날짜 기록이 없는 리뷰와 스타는 확인한 날 만난 것으로 본다', () => {
      const reviews = [
        { year: 2025, count: 60 },
        { year: 2026, count: 40 },
      ]
      expect(measure('detective', { reviews })).toEqual({ value: 100, metOn: TODAY })
      expect(measure('unicorn', { stars: 99 })).toEqual({ value: 99, metOn: null })
      expect(measure('unicorn', { stars: 100 })?.metOn).toBe(TODAY)
    })
  })
})
