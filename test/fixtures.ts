import type { Activity, Commit } from '../src/activity.ts'
import { addDays } from '../src/calendar.ts'
import type { FarmPig } from '../src/farm.ts'
import type { Pig } from '../src/pigs.ts'

/** 한국 시간으로 적은 시각을 ISO 문자열로 바꾼다. */
export const seoul = (day: string, time = '12:00') =>
  new Date(`${day}T${time}:00+09:00`).toISOString()

let count = 0
export const commit = (day: string, extra: Partial<Commit> & { time?: string } = {}): Commit => {
  const { time, ...rest } = extra
  return {
    oid: `c${count++}`,
    date: seoul(day, time),
    title: '작업',
    additions: 100,
    deletions: 0,
    repository: 0,
    languages: [],
    editsReadme: false,
    resolvesConflict: false,
    ...rest,
  }
}

export const repeat = <T>(times: number, make: (index: number) => T): T[] =>
  Array.from({ length: times }, (_, index) => make(index))

/** start부터 하루에 하나씩 커밋한다. */
export const daily = (start: string, days: number) =>
  repeat(days, (index) => commit(addDays(start, index)))

export const activity = (extra: Partial<Activity> = {}): Activity => ({
  login: 'me',
  commits: [],
  issues: [],
  pullRequests: [],
  reviews: [],
  stars: 0,
  botCommits: { bots: 0, total: 0 },
  skippedRepositories: 0,
  ...extra,
})

/** 따로 적지 않으면 아직 못 만난 돼지다. */
export const pigEntry = (pig: Pig, extra: Partial<FarmPig> = {}): FarmPig => ({
  pig,
  value: 0,
  remaining: extra.metOn ? 0 : pig.need - (extra.value ?? 0),
  metOn: null,
  state: '산책',
  together: { commits: 0, bestDay: 0 },
  ...extra,
})
