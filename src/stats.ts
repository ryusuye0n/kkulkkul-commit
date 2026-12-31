// 최근 1년의 기록으로 능력치 6개, 종합 점수, 유형을 계산한다.
import type { Activity } from './activity.ts'
import { type Clock, daysBetween } from './calendar.ts'
import { isDawn, isFix, LANGUAGE_MINIMUM } from './progress.ts'

export const STAT_NAMES = ['먹성', '꾸준함', '해결력', '협동심', '잡식성', '청소력'] as const
export type StatName = (typeof STAT_NAMES)[number]
export type Stats = Readonly<Record<StatName, number>>

export type DeveloperType =
  '새싹' | '새벽형' | '대식가' | '성실왕' | '해결사' | '협동왕' | '잡식가' | '청소부'

export interface Ability {
  stats: Stats
  overall: number
  /** 가장 높은 능력치. 같으면 앞에 있는 것이다. */
  best: StatName
  type: DeveloperType
}

const YEAR = 365
const HIGHEST = 99
/** 1년 커밋이 이보다 적으면 새싹이다. */
const SPROUT_COMMITS = 100
/** 새벽 커밋이 이만큼 되면 새벽형이다. */
const DAWN_SHARE = 0.25

/** 99점이 되는 양. 처음에는 빨리 오르고 뒤로 갈수록 천천히 오른다. */
const FULL = {
  commits: 50_000,
  days: 350,
  streak: 150,
  solved: 1500,
  teamwork: 2000,
  languages: 15,
  deletions: 200_000,
}

const TYPE_OF: Readonly<Record<StatName, DeveloperType>> = {
  먹성: '대식가',
  꾸준함: '성실왕',
  해결력: '해결사',
  협동심: '협동왕',
  잡식성: '잡식가',
  청소력: '청소부',
}

const share = (value: number, full: number) => Math.sqrt(Math.min(value / full, 1))
const toScore = (value: number) => Math.round(value * HIGHEST)

function longestStreak(days: readonly string[]): number {
  let longest = 0
  let current = 0
  for (const [index, day] of days.entries()) {
    const previous = days[index - 1]
    current = previous !== undefined && daysBetween(previous, day) === 1 ? current + 1 : 1
    longest = Math.max(longest, current)
  }
  return longest
}

/** 리뷰는 해마다 합계만 있어서, 지난해 것은 최근 1년에 걸친 만큼만 나눠 센다. */
function recentReviews({ reviews }: Activity, today: string): number {
  const year = Number(today.slice(0, 4))
  const passed = daysBetween(`${year}-01-01`, today)
  return reviews.reduce((sum, review) => {
    if (review.year === year) return sum + review.count
    if (review.year === year - 1) return sum + review.count * (1 - passed / YEAR)
    return sum
  }, 0)
}

export function measureAbility(activity: Activity, clock: Clock, now: Date): Ability {
  const today = clock(now).day
  const isRecent = (day: string) => daysBetween(day, today) < YEAR
  const happenedRecently = (date: string | null) => date !== null && isRecent(clock(date).day)

  const commits = activity.commits
    .map((commit) => ({ ...commit, ...clock(commit.date) }))
    .filter(({ day }) => isRecent(day))
  const days = [...new Set(commits.map(({ day }) => day))]
  const uses = new Map<string, number>()
  for (const language of commits.flatMap(({ languages }) => languages)) {
    uses.set(language, (uses.get(language) ?? 0) + 1)
  }

  const solved =
    commits.filter(({ title }) => isFix(title)).length +
    activity.issues.filter(({ closedAt }) => happenedRecently(closedAt)).length
  const teamwork =
    recentReviews(activity, today) +
    activity.pullRequests.filter(({ mergedAt }) => happenedRecently(mergedAt)).length
  const languages = [...uses.values()].filter((count) => count >= LANGUAGE_MINIMUM).length
  const deletions = commits.reduce((sum, commit) => sum + commit.deletions, 0)

  const stats: Stats = {
    먹성: toScore(share(commits.length, FULL.commits)),
    꾸준함: toScore(
      share(days.length, FULL.days) * 0.7 + share(longestStreak(days), FULL.streak) * 0.3,
    ),
    해결력: toScore(share(solved, FULL.solved)),
    협동심: toScore(share(teamwork, FULL.teamwork)),
    잡식성: toScore(share(languages, FULL.languages)),
    청소력: toScore(share(deletions, FULL.deletions)),
  }
  const best = STAT_NAMES.reduce((top, name) => (stats[name] > stats[top] ? name : top))
  const total = STAT_NAMES.reduce((sum, name) => sum + stats[name], 0)
  const dawn = commits.filter(({ hour }) => isDawn(hour)).length

  let type = TYPE_OF[best]
  if (commits.length < SPROUT_COMMITS) type = '새싹'
  else if (dawn >= commits.length * DAWN_SHARE) type = '새벽형'
  return { stats, overall: Math.round(total / STAT_NAMES.length), best, type }
}
