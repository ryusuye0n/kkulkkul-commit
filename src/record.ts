// 도감 사이트가 읽는 기록 파일을 만들고 읽는다. 사이트는 남의 레포에 있는 파일도 읽으므로 모든 값을 검사한다.
import type { CardData } from './card.ts'
import type { FarmPig } from './farm.ts'
import { MAX_PIGS } from './farm-layout.ts'
import { PIGS, type Pig } from './pigs.ts'
import type { Settings } from './settings.ts'
import { PIG_STATES } from './state.ts'
import { type Ability, STAT_NAMES } from './stats.ts'
import type { Visibility } from './visibility.ts'

export const RECORD_FILE = 'dex.json'
const VERSION = 1
const TEXT_LIMIT = 300

export interface DexRecord {
  login: string
  settings: Settings
  visible: Visibility
  farm: FarmPig[]
  /** 지금 농장에 나오는 돼지 slug */
  picked: string[]
  /** 따로 고르지 않았을 때 농장에 나올 돼지 slug */
  auto: string[]
  card: CardData
}

const clip = (text: string) => text.slice(0, TEXT_LIMIT)

/** 읽을 때의 한도에 맞춘다. 넘치는 값을 그대로 적으면 사이트가 기록을 열지 못한다. */
export function clipSettings({ pigs, ...texts }: Settings): Settings {
  const clipped = Object.fromEntries(
    Object.entries(texts).map(([name, text]) => [name, text === undefined ? text : clip(text)]),
  )
  return { ...clipped, ...(pigs && { pigs: pigs.slice(0, PIGS.length).map(clip) }) }
}

export function formatRecord({ farm, card, settings, ...rest }: DexRecord): string {
  const pigs = farm.map(({ pig, value, metOn, state, together }) => [
    pig.slug,
    [metOn, value, state, together.commits, together.bestDay],
  ])
  const { pig, state: _state, metCount: _metCount, name, intro, ...others } = card
  const texts = { name: clip(name), intro: intro === undefined ? intro : clip(intro) }
  // 한 마리가 한 줄이어야 바뀐 돼지만 커밋에 남는다.
  const lines = pigs.map((entry) => `    ${JSON.stringify(entry)}`).join(',\n')
  const head = JSON.stringify({
    version: VERSION,
    ...rest,
    settings: clipSettings(settings),
    card: { ...others, ...texts, pig: pig.slug },
  })
  return `${head.slice(0, -1)},\n  "pigs": [\n${lines}\n  ]\n}`
}

type Json = Record<string, unknown>

class RecordError extends Error {}

function check(condition: unknown, name: string): asserts condition {
  if (!condition) throw new RecordError(`기록 파일의 ${name} 값이 이상하다`)
}

function readObject(value: unknown, name: string): Json {
  check(typeof value === 'object' && value !== null && !Array.isArray(value), name)
  return value as Json
}

function readText(value: unknown, name: string): string {
  check(typeof value === 'string' && value.length <= TEXT_LIMIT, name)
  return value
}

const readOptional = (value: unknown, name: string) =>
  value === undefined ? undefined : readText(value, name)

function readCount(value: unknown, name: string): number {
  check(typeof value === 'number' && Number.isFinite(value) && value >= 0, name)
  return value
}

function readFlag(value: unknown, name: string): boolean {
  check(typeof value === 'boolean', name)
  return value
}

function readOneOf<T extends string>(value: unknown, list: readonly T[], name: string): T {
  const found = list.find((item) => item === value)
  check(found !== undefined, name)
  return found
}

function readList<T>(value: unknown, read: (item: unknown) => T, name: string): T[] {
  check(Array.isArray(value) && value.length <= PIGS.length, name)
  return value.map(read)
}

const readDay = (value: unknown) => {
  check(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value), '만난 날')
  return value
}

const TYPES = [
  '새싹',
  '새벽형',
  '대식가',
  '성실왕',
  '해결사',
  '협동왕',
  '잡식가',
  '청소부',
] as const

function readAbility(value: unknown): Ability {
  const { stats, overall, best, type } = readObject(value, '능력치')
  const scores = readObject(stats, '능력치')
  return {
    stats: Object.fromEntries(
      STAT_NAMES.map((name) => [name, readCount(scores[name], name)]),
    ) as Ability['stats'],
    overall: readCount(overall, '종합'),
    best: readOneOf(best, STAT_NAMES, '가장 높은 능력치'),
    type: readOneOf(type, TYPES, '유형'),
  }
}

const SETTING_NAMES = [
  'pig',
  'name',
  'intro',
  'card',
  'farm',
  'background',
  'width',
  'height',
  'max',
  'rest',
] as const

function readSettings(value: unknown): Settings {
  const source = readObject(value, '설정')
  const settings: Settings = {}
  for (const name of SETTING_NAMES) {
    const text = readOptional(source[name], '설정')
    if (text !== undefined) settings[name] = text
  }
  if (source.pigs !== undefined) {
    settings.pigs = readList(source.pigs, (item) => readText(item, '설정'), '설정')
  }
  return settings
}

function readPig(pig: Pig, value: unknown): FarmPig {
  check(Array.isArray(value), pig.name)
  const [metOn, count, state, commits, bestDay] = value
  const amount = readCount(count, pig.name)
  return {
    pig,
    value: amount,
    remaining: metOn === null ? Math.max(0, pig.need - amount) : 0,
    metOn: metOn === null ? null : readDay(metOn),
    state: readOneOf(state, PIG_STATES, pig.name),
    together: { commits: readCount(commits, pig.name), bestDay: readCount(bestDay, pig.name) },
  }
}

export function parseRecord(text: string): DexRecord {
  const source = readObject(JSON.parse(text), '전체')
  check(source.version === VERSION, '버전')
  check(Array.isArray(source.pigs), '돼지')
  const values = new Map(source.pigs.map((entry) => (Array.isArray(entry) ? entry : [])) as [])
  const farm = PIGS.map((pig) => readPig(pig, values.get(pig.slug as never)))
  const slugs = farm.map(({ pig }) => pig.slug)
  const readSlugs = (value: unknown) => {
    const list = readList(value, (item) => readOneOf(item, slugs, '농장'), '농장')
    check(list.length >= 1 && list.length <= MAX_PIGS, '농장')
    return [...new Set(list)]
  }
  const visible = readObject(source.visible, '표시')
  const card = readObject(source.card, '카드')
  const lead = farm.find(({ pig }) => pig.slug === card.pig)
  check(lead, '대표 돼지')
  const login = readText(source.login, '아이디')
  return {
    login,
    settings: readSettings(source.settings),
    visible: { card: readFlag(visible.card, '표시'), farm: readFlag(visible.farm, '표시') },
    farm,
    picked: readSlugs(source.picked),
    auto: readSlugs(source.auto),
    card: {
      ability: readAbility(card.ability),
      pig: lead.pig,
      state: lead.state,
      metCount: farm.filter(({ metOn }) => metOn !== null).length,
      name: readText(card.name, '이름'),
      intro: readOptional(card.intro, '소개'),
    },
  }
}
