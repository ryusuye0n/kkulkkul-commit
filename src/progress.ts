// 돼지마다 얼마나 모았는지, 언제 만났는지 계산한다.
import type { Activity, Commit } from './activity.ts'
import { addDays, type Clock, daysBetween, type LocalTime } from './calendar.ts'
import { PIGS } from './pigs.ts'

export interface Progress {
  /** 지금까지 채운 양. 단위는 돼지의 unit과 같다. */
  value: number
  /** 조건을 처음 채운 날. 아직이면 null이다. */
  metOn: string | null
}

type LocalCommit = Commit & LocalTime

/** 비율은 커밋 하나로 100%가 되지 않게 항상 100개를 기준으로 센다. */
const RATIO_WINDOW = 100
/** 이만큼 커밋한 언어만 제대로 쓴 것으로 본다. */
export const LANGUAGE_MINIMUM = 10
/** 우주 돼지에서 이만큼 스타를 받은 레포를 오픈소스로 본다. */
const OPEN_SOURCE_STARS = 100
const YEAR = 365

// 제목 앞의 이모지, 괄호 같은 기호는 건너뛴다.
const FIX = /^[^\p{L}\p{N}]*(bug|hot)?fix(es|ed)?(?![\p{L}\p{N}])|^(🐛|🚑|:bug:|:ambulance:)/iu
const HOTFIX = /^[^\p{L}\p{N}]*hotfix(?![\p{L}\p{N}])|^(🚑|:ambulance:)/iu
export const isFix = (title: string): boolean => FIX.test(title)
export const isDawn = (hour: number): boolean => hour < 6

const DEPLOY = /\b(deploy|release)|배포|릴리[즈스]/i

/** 날짜순으로 더해 가다가 need에 닿은 날을 찾는다. */
function accumulate(steps: readonly { day: string; amount: number }[], need: number): Progress {
  let value = 0
  let metOn: string | null = null
  for (const { day, amount } of steps.toSorted((a, b) => a.day.localeCompare(b.day))) {
    value += amount
    if (value >= need) metOn ??= day
  }
  return { value, metOn }
}

function countDays(days: readonly string[], need: number): Progress {
  return accumulate(
    days.map((day) => ({ day, amount: 1 })),
    need,
  )
}

/** 최근 커밋 100개 중 조건에 맞는 비율. 예전에 한 번이라도 넘겼으면 그날 만난 것이다. */
function ratio(
  commits: readonly LocalCommit[],
  matches: (commit: LocalCommit) => boolean,
  need: number,
): Progress {
  let value = 0
  let metOn: string | null = null
  const hits = commits.map(matches)
  for (const [index, commit] of commits.entries()) {
    if (hits[index]) value++
    if (hits[index - RATIO_WINDOW]) value--
    if (value >= need) metOn ??= commit.day
  }
  return { value, metOn }
}

/** 가장 길게 이어서 커밋한 날 수 */
function streak(days: readonly string[], need: number): Progress {
  let value = 0
  let current = 0
  let metOn: string | null = null
  for (const [index, day] of days.entries()) {
    const previous = days[index - 1]
    current = previous !== undefined && daysBetween(previous, day) === 1 ? current + 1 : 1
    value = Math.max(value, current)
    if (current >= need) metOn ??= day
  }
  return { value, metOn }
}

/** 가장 오래 커밋을 쉰 날 수. 지금 쉬고 있는 날도 센다. */
function rest(days: readonly string[], today: string, need: number): Progress {
  let value = 0
  let metOn: string | null = null
  for (const [index, day] of days.entries()) {
    const gap = daysBetween(day, days[index + 1] ?? today)
    value = Math.max(value, gap)
    if (gap >= need) metOn ??= addDays(day, need)
  }
  return { value, metOn }
}

/** 언제 채웠는지 기록이 없는 값은 처음 확인한 오늘을 만난 날로 본다. */
function snapshot(value: number, today: string, need: number): Progress {
  return { value, metOn: value >= need ? today : null }
}

function languageDays(commits: readonly LocalCommit[]): Map<string, string[]> {
  const days = new Map<string, string[]>()
  for (const { day, languages } of commits) {
    for (const language of languages) {
      const list = days.get(language)
      if (list) list.push(day)
      else days.set(language, [day])
    }
  }
  return days
}

/** 같은 레포에 1년 넘게 쉬었다가 다시 커밋한 날들 */
function revivals(commits: readonly LocalCommit[]): string[] {
  const last = new Map<number, string>()
  return commits.flatMap(({ repository, day }) => {
    const previous = last.get(repository)
    last.set(repository, day)
    return previous !== undefined && daysBetween(previous, day) >= YEAR ? [day] : []
  })
}

export function measureProgress(
  activity: Activity,
  clock: Clock,
  now: Date,
): ReadonlyMap<string, Progress> {
  const today = clock(now).day
  // 컴퓨터 시계가 틀려 미래로 적힌 커밋은 오늘 한 것으로 본다.
  const commits = activity.commits.map((commit): LocalCommit => {
    const local = clock(commit.date)
    return { ...commit, ...local, day: daysBetween(local.day, today) < 0 ? today : local.day }
  })
  const commitDays = [...new Set(commits.map((commit) => commit.day))].sort()
  const committed = new Set(commitDays)
  const byLanguage = languageDays(commits)
  const daysOf = (matches: (commit: LocalCommit) => boolean) =>
    commits.filter(matches).map((commit) => commit.day)
  const { issues, pullRequests, botCommits } = activity

  const habits: Record<string, (need: number) => Progress> = {
    basic: (need) =>
      countDays(
        daysOf(() => true),
        need,
      ),
    black: (need) => ratio(commits, (commit) => isDawn(commit.hour), need),
    bandage: (need) => ratio(commits, (commit) => isFix(commit.title), need),
    'wild-boar': (need) =>
      accumulate(
        pullRequests.map((pr) => ({ day: clock(pr.createdAt).day, amount: pr.forcePushes })),
        need,
      ),
    'piggy-bank': (need) => streak(commitDays, need),
    mini: (need) =>
      countDays(
        daysOf(({ additions, deletions }) => {
          const changed = additions + deletions
          return changed > 0 && changed <= 10
        }),
        need,
      ),
    zombie: (need) => countDays(revivals(commits), need),
    ghost: (need) =>
      countDays(
        issues.map((issue) => clock(issue.createdAt).day).filter((day) => !committed.has(day)),
        need,
      ),
    ninja: (need) =>
      countDays(
        daysOf((commit) => commit.title.trim() === '.'),
        need,
      ),
    firefighter: (need) =>
      countDays(
        daysOf((commit) => HOTFIX.test(commit.title)),
        need,
      ),
    detective: (need) =>
      snapshot(
        activity.reviews.reduce((sum, { count }) => sum + count, 0),
        today,
        need,
      ),
    cleaner: (need) =>
      accumulate(
        commits.map((commit) => ({ day: commit.day, amount: commit.deletions })),
        need,
      ),
    scholar: (need) =>
      countDays(
        daysOf((commit) => commit.editsReadme),
        need,
      ),
    robot: (need) =>
      snapshot(
        Math.floor((botCommits.bots / Math.max(botCommits.total, RATIO_WINDOW)) * 100),
        today,
        need,
      ),
    vacation: (need) => ratio(commits, ({ weekday }) => weekday === 0 || weekday === 6, need),
    bomb: (need) =>
      countDays(
        daysOf(({ weekday, hour, title }) => weekday === 5 && hour >= 18 && DEPLOY.test(title)),
        need,
      ),
    conflict: (need) =>
      countDays(
        daysOf((commit) => commit.resolvesConflict),
        need,
      ),
    spotted: (need) =>
      countDays(
        [...byLanguage.values()].flatMap((days) => days[LANGUAGE_MINIMUM - 1] ?? []),
        need,
      ),
    golden: (need) => streak(commitDays, need),
    unicorn: (need) => snapshot(activity.stars, today, need),
    winged: (need) =>
      countDays(
        issues.flatMap(({ createdAt, closedAt }) => {
          if (closedAt === null) return []
          const closed = clock(closedAt).day
          return daysBetween(clock(createdAt).day, closed) >= YEAR ? [closed] : []
        }),
        need,
      ),
    space: (need) =>
      countDays(
        pullRequests.flatMap(({ mergedAt, isOwnRepository, stars }) =>
          mergedAt !== null && !isOwnRepository && stars >= OPEN_SOURCE_STARS
            ? [clock(mergedAt).day]
            : [],
        ),
        need,
      ),
  }

  return new Map(
    PIGS.map((pig) => {
      if (pig.language) return [pig.slug, countDays(byLanguage.get(pig.language) ?? [], pig.need)]
      if (pig.kind === '방치') return [pig.slug, rest(commitDays, today, pig.need)]
      const measure = habits[pig.slug]
      if (!measure) throw new Error(`${pig.name}의 획득 조건이 없다`)
      return [pig.slug, measure(pig.need)]
    }),
  )
}
