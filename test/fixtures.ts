import type { Activity, Commit } from '../src/activity.ts'
import { addDays } from '../src/calendar.ts'
import type { FarmPig } from '../src/farm.ts'
import { PIGS, type Pig } from '../src/pigs.ts'
import type { DexRecord } from '../src/record.ts'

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

const MET: Record<string, string> = {
  basic: '2025-09-08',
  ghost: '2026-03-10',
  scholar: '2026-11-10',
  spotted: '2026-10-28',
  dart: '2026-11-16',
  ham: '2025-10-08',
}

/** 여섯 마리를 만났고 Dart를 가장 많이 쓴 사람의 기록 */
export const dexRecord = (extra: Partial<DexRecord> = {}): DexRecord => {
  const farm = PIGS.map((pig) => {
    const metOn = MET[pig.slug]
    if (metOn) {
      const together = { commits: 30, bestDay: 5 }
      const state = pig.slug === 'dart' ? '낮잠' : '산책'
      return pigEntry(pig, { metOn, together, state, value: pig.need })
    }
    return pigEntry(pig, pig.slug === 'kotlin' ? { value: 27 } : {})
  })
  const lead = farm.find(({ pig }) => pig.slug === 'dart')
  if (!lead) throw new Error('Dart 돼지가 없다')
  return {
    login: 'me',
    settings: { farm: '켜기', name: '농장주' },
    visible: { card: true, farm: true },
    farm,
    picked: ['basic', 'scholar', 'dart'],
    auto: ['basic', 'scholar', 'dart'],
    card: {
      ability: {
        stats: { 먹성: 61, 꾸준함: 48, 해결력: 48, 협동심: 49, 잡식성: 68, 청소력: 37 },
        overall: 52,
        best: '잡식성',
        type: '잡식가',
      },
      pig: lead.pig,
      state: lead.state,
      metCount: Object.keys(MET).length,
      name: '농장주',
      intro: undefined,
    },
    ...extra,
  }
}
