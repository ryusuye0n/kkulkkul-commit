// 사이트에서 고른 것을 들고 있다가 pigs.yml 설정으로 바꾼다. 건드리지 않은 설정은 그대로 둔다.
import { MAX_PIGS } from '../src/farm-layout.ts'
import { readBackground, type Season } from '../src/farm-scenery.ts'
import { PIGS } from '../src/pigs.ts'
import type { DexRecord } from '../src/record.ts'
import { formatSettings, type Settings } from '../src/settings.ts'
import type { Visibility } from '../src/visibility.ts'

export interface Plan {
  visible: Visibility
  /** 능력치 카드에 나올 돼지 slug */
  lead: string
  /** 농장에 나올 돼지 slug */
  pigs: readonly string[]
  /** 농장 배경. 없으면 날짜를 따라 바뀐다. */
  background?: Season
  /** 그대로 두었는지, 알아서 고르게 했는지, 직접 골랐는지 */
  choice: 'kept' | 'auto' | 'picked'
}

export const startPlan = ({ visible, card, picked, settings }: DexRecord): Plan => ({
  visible,
  lead: card.pig.slug,
  pigs: picked,
  background: readBackground(settings.background, () => {}),
  choice: 'kept',
})

/** 지금 농장을 알아서 고르고 있는지 */
export const isAuto = ({ settings }: DexRecord, { choice }: Plan): boolean =>
  choice === 'auto' || (choice === 'kept' && !settings.pigs && !settings.max && !settings.rest)

/** 바꿀 수 없으면 그 이유를 돌려준다. */
export function togglePig(plan: Plan, slug: string): Plan | string {
  const isIn = plan.pigs.includes(slug)
  if (isIn && plan.pigs.length === 1) return '농장에 한 마리는 있어야 해요'
  if (!isIn && plan.pigs.length >= MAX_PIGS) {
    return `농장에는 ${MAX_PIGS}마리까지 나와요. 한 마리를 먼저 빼 주세요`
  }
  const pigs = isIn ? plan.pigs.filter((pig) => pig !== slug) : [...plan.pigs, slug]
  return { ...plan, pigs, choice: 'picked' }
}

export const pickAutomatically = ({ auto }: DexRecord, plan: Plan): Plan => ({
  ...plan,
  pigs: auto,
  choice: 'auto',
})

export const toggleVisible = (plan: Plan, name: keyof Visibility): Plan => ({
  ...plan,
  visible: { ...plan.visible, [name]: !plan.visible[name] },
})

const nameOf = (slug: string) => PIGS.find((pig) => pig.slug === slug)?.name ?? slug

function farmSettings({ settings }: DexRecord, { choice, pigs }: Plan): Settings {
  if (choice === 'auto') return {}
  if (choice === 'kept') {
    const { max, rest, pigs } = settings
    return { max, rest, pigs }
  }
  return {
    max: String(pigs.length),
    rest: '비워두기',
    pigs: PIGS.filter(({ slug }) => pigs.includes(slug)).map(({ name }) => name),
  }
}

export function toSettings(record: DexRecord, plan: Plan): Settings {
  const { pig, name, intro } = record.settings
  return {
    pig: plan.lead === record.card.pig.slug ? pig : nameOf(plan.lead),
    name,
    intro,
    card: plan.visible.card ? '켜기' : '끄기',
    farm: plan.visible.farm ? '켜기' : '끄기',
    background: plan.background,
    ...farmSettings(record, plan),
  }
}

export const toYaml = (record: DexRecord, plan: Plan): string =>
  formatSettings(toSettings(record, plan))

export const isChanged = (record: DexRecord, plan: Plan): boolean =>
  toYaml(record, plan) !== toYaml(record, startPlan(record))
