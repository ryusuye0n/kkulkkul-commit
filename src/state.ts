// 지금 돼지가 어떤 상태인지 정한다.
import type { Activity } from './activity.ts'
import { type Clock, daysBetween } from './calendar.ts'
import type { Pig } from './pigs.ts'

export type Neglect = '배고픔' | '삼겹살' | '돈가스' | '햄'
export const PIG_STATES = ['산책', '낮잠', '배고픔', '삼겹살', '돈가스', '햄'] as const
export type PigState = (typeof PIG_STATES)[number]

const NEGLECT: readonly (readonly [days: number, state: Neglect])[] = [
  [30, '햄'],
  [21, '돈가스'],
  [14, '삼겹살'],
  [7, '배고픔'],
]
const NAP_DAYS = 7

/** 돼지를 주면 상태를 돌려주는 함수를 만든다. */
export function createStateOf(
  { commits }: Pick<Activity, 'commits'>,
  clock: Clock,
  now: Date,
): (pig: Pick<Pig, 'language'>) => PigState {
  const today = clock(now).day
  const daysSince = (language?: string) => {
    const last = commits.findLast(({ languages }) => !language || languages.includes(language))
    return last ? daysBetween(clock(last.date).day, today) : Number.POSITIVE_INFINITY
  }

  // 커밋이 하나도 없으면 아직 시작하지 않은 것이라 방치로 보지 않는다.
  const idle = commits.length === 0 ? 0 : daysSince()
  const neglect = NEGLECT.find(([days]) => idle >= days)?.[1]
  return ({ language }) => {
    if (neglect) return neglect
    return language && daysSince(language) >= NAP_DAYS ? '낮잠' : '산책'
  }
}
