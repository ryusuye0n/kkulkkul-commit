// 활동 기록과 설정을 합쳐 카드에 넣을 내용을 고른다.
import type { Activity } from './activity.ts'
import { createClock } from './calendar.ts'
import type { CardData } from './card.ts'
import type { FarmPig } from './farm.ts'
import { textToSvg } from './glyphs.ts'
import { findPig } from './pigs.ts'
import type { Settings } from './settings.ts'
import { measureAbility } from './stats.ts'

export interface ProfileOptions {
  settings?: Settings
  now?: Date
  timeZone?: string
  warn?: (message: string) => void
}

/** 이모지만 있어서 그릴 글자가 없으면 적지 않은 것으로 본다. */
const drawable = (text?: string) =>
  text && textToSvg(text, { x: 0, y: 0, font: 'plex-sans-kr', size: 17, color: '' })
    ? text
    : undefined

/** 직접 고른 돼지, 가장 많이 쓴 언어 돼지, 기본 돼지 순서로 찾는다. */
function pickPig(
  farm: readonly FarmPig[],
  wanted: string | undefined,
  warn: (message: string) => void,
): FarmPig {
  if (wanted) {
    const slug = findPig(wanted)?.slug
    const chosen = farm.find((entry) => entry.pig.slug === slug)
    if (chosen && chosen.metOn !== null) return chosen
    warn(
      chosen
        ? `${chosen.pig.name}는 아직 만나지 못해서 대표 돼지로 쓸 수 없다`
        : `대표 돼지를 찾지 못했다: ${wanted}`,
    )
  }
  const languages = farm.filter((entry) => entry.pig.language && entry.metOn !== null)
  const [favorite] = languages.sort((a, b) => b.value - a.value)
  const basic = favorite ?? farm.find((entry) => entry.pig.slug === 'basic')
  if (!basic) throw new Error('기본 돼지가 없다')
  return basic
}

export function buildCard(
  activity: Activity,
  farm: readonly FarmPig[],
  { settings = {}, now = new Date(), timeZone, warn = console.warn }: ProfileOptions = {},
): CardData {
  const { pig, state } = pickPig(farm, settings.pig, warn)
  return {
    ability: measureAbility(activity, createClock(timeZone), now),
    pig,
    state,
    metCount: farm.filter((entry) => entry.metOn !== null).length,
    name: drawable(settings.name) ?? activity.login,
    intro: drawable(settings.intro),
  }
}
