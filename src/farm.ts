// 활동 기록과 지난번까지 만난 돼지를 합쳐 지금의 돼지 66종을 만든다.
import type { Activity } from './activity.ts'
import { createClock } from './calendar.ts'
import { PIGS, type Pig } from './pigs.ts'
import { measureProgress } from './progress.ts'
import { createStateOf, type PigState } from './state.ts'

/** 돼지 slug → 만난 날. 다음 실행까지 남겨 두는 값이다. */
export type MetDays = Readonly<Record<string, string>>

export interface FarmPig {
  pig: Pig
  value: number
  /** 조건까지 남은 양. 만난 돼지는 0이다. */
  remaining: number
  metOn: string | null
  state: PigState
  together: Together
}

/** 돼지와 함께한 기록. 언어 돼지는 그 언어 커밋을, 나머지는 만난 날부터의 커밋을 센다. */
export interface Together {
  commits: number
  /** 하루에 가장 많이 커밋한 수 */
  bestDay: number
}

export interface FarmOptions {
  met?: MetDays
  now?: Date
  timeZone?: string
}

function countTogether(
  commits: readonly { day: string; languages: readonly string[] }[],
  { language }: Pig,
  metOn: string | null,
): Together {
  const days = new Map<string, number>()
  for (const { day, languages } of commits) {
    const isTogether = language ? languages.includes(language) : metOn !== null && day >= metOn
    if (isTogether) days.set(day, (days.get(day) ?? 0) + 1)
  }
  const counts = [...days.values()]
  return {
    commits: counts.reduce((sum, count) => sum + count, 0),
    bestDay: Math.max(0, ...counts),
  }
}

export function buildFarm(
  activity: Activity,
  { met = {}, now = new Date(), timeZone }: FarmOptions = {},
): FarmPig[] {
  const clock = createClock(timeZone)
  const progress = measureProgress(activity, clock, now)
  const stateOf = createStateOf(activity, clock, now)
  const commits = activity.commits.map(({ date, languages }) => ({
    day: clock(date).day,
    languages,
  }))
  return PIGS.map((pig) => {
    const { value, metOn: found } = progress.get(pig.slug) ?? { value: 0, metOn: null }
    // 레포를 지우거나 비율이 내려가도 한 번 만난 돼지는 떠나지 않는다.
    const known = Object.hasOwn(met, pig.slug) ? met[pig.slug] : undefined
    const metOn = known ?? found
    return {
      pig,
      value,
      remaining: metOn === null ? pig.need - value : 0,
      metOn,
      state: stateOf(pig),
      together: countTogether(commits, pig, metOn),
    }
  })
}

export function metDays(farm: readonly FarmPig[]): MetDays {
  return Object.fromEntries(
    farm.flatMap(({ pig, metOn }) => (metOn === null ? [] : [[pig.slug, metOn]])),
  )
}
