// 설정을 보고 농장을 켤지, 어떤 돼지를 내보낼지 정한다.
import { createHash } from 'node:crypto'
import type { Activity } from './activity.ts'
import type { FarmPig } from './farm.ts'
import { MAX_PIGS } from './farm-layout.ts'
import { findPig } from './pigs.ts'
import type { Settings } from './settings.ts'

const DEFAULT_PIGS = 6

type Warn = (message: string) => void

const SWITCH: Readonly<Record<string, boolean>> = {
  켜기: true,
  켬: true,
  true: true,
  on: true,
  끄기: false,
  끔: false,
  false: false,
  off: false,
}

/** 따로 켜지 않으면 농장을 그리지 않는다. */
export function isFarmOn({ farm }: Settings, warn: Warn): boolean {
  if (farm === undefined) return false
  const key = farm.toLowerCase()
  const isOn = Object.hasOwn(SWITCH, key) ? SWITCH[key] : undefined
  if (isOn === undefined) warn(`농장은 켜기나 끄기로 적는다: ${farm}`)
  return isOn ?? false
}

function readMax({ max, pigs = [] }: Settings, warn: Warn): number {
  // 최대를 안 적었으면 고른 돼지는 다 나오게 한다.
  const fallback = Math.min(MAX_PIGS, Math.max(DEFAULT_PIGS, pigs.length))
  if (max === undefined) return fallback
  const count = /^(\d+)(마리)?$/.exec(max)?.[1]
  if (count && Number(count) >= 1 && Number(count) <= MAX_PIGS) return Number(count)
  warn(`농장의 최대는 1부터 ${MAX_PIGS}까지 적는다: ${max}`)
  return fallback
}

function findChosen(met: readonly FarmPig[], names: readonly string[], warn: Warn): FarmPig[] {
  return names.flatMap((name) => {
    const pig = findPig(name)
    const entry = met.find((candidate) => candidate.pig === pig)
    if (entry) return [entry]
    warn(
      pig
        ? `${pig.name}는 아직 만나지 못해서 농장에 나올 수 없다`
        : `농장에 내보낼 돼지를 찾지 못했다: ${name}`,
    )
    return []
  })
}

/** 최근에 쓴 언어의 돼지가 먼저, 그다음은 최근에 만난 돼지 */
function byRecent(met: readonly FarmPig[], { commits }: Activity): FarmPig[] {
  const lastUsed = new Map<string, string>()
  for (const { date, languages } of commits) {
    for (const language of languages) lastUsed.set(language, date)
  }
  const usedOn = ({ pig }: FarmPig) => Date.parse(lastUsed.get(pig.language ?? '') ?? '') || 0
  return [...met].sort(
    (a, b) => usedOn(b) - usedOn(a) || (b.metOn ?? '').localeCompare(a.metOn ?? ''),
  )
}

/** 하루 동안은 같은 돼지가 나와야 새로 그릴 때마다 커밋이 쌓이지 않는다. */
function byLot(met: readonly FarmPig[], day: string): FarmPig[] {
  const lot = ({ pig }: FarmPig) => createHash('sha256').update(`${day} ${pig.slug}`).digest('hex')
  return [...met].sort((a, b) => lot(a).localeCompare(lot(b)))
}

export interface PickOptions {
  settings: Settings
  /** 오늘 날짜(YYYY-MM-DD) */
  day: string
  warn: Warn
}

export function pickFarmPigs(
  activity: Activity,
  farm: readonly FarmPig[],
  { settings, day, warn }: PickOptions,
): FarmPig[] {
  const met = farm.filter(({ metOn }) => metOn !== null)
  const chosen = findChosen(met, settings.pigs ?? [], warn)
  const rest = settings.rest?.replaceAll(' ', '') ?? '최근에쓴언어'
  let others: FarmPig[] = []
  if (rest === '랜덤') others = byLot(met, day)
  else if (rest !== '비워두기') {
    if (rest !== '최근에쓴언어')
      warn(`나머지는 최근에 쓴 언어, 랜덤, 비워두기 중에서 적는다: ${settings.rest}`)
    others = byRecent(met, activity)
  }
  const candidates = [...new Set([...chosen, ...others])]
  const picked = new Set(candidates.slice(0, readMax(settings, warn)))
  // 순서가 바뀌어도 돼지가 자리를 옮기지 않게 도감 순서로 세운다.
  const pigs = farm.filter((entry) => picked.has(entry))
  // 아직 아무도 못 만났으면 기본 돼지가 농장을 지킨다.
  return pigs.length > 0 ? pigs : farm.filter(({ pig }) => pig.slug === 'basic')
}
