// 사용자가 pigs.yml에 적은 설정을 읽는다. `이름: 값` 한 줄과, 아래에 `- 값`을 늘어놓은 목록만 다룬다.

export interface Settings {
  /** 카드에 나올 대표 돼지 */
  pig?: string
  name?: string
  intro?: string
  /** 카드와 농장을 보일지. 적힌 그대로 둔다. */
  card?: string
  farm?: string
  /** 농장 배경의 계절이나 없음 */
  background?: string
  /** 배경이 없음일 때 돼지가 돌아다닐 공간 */
  width?: string
  height?: string
  /** 농장에 나올 최대 마릿수 */
  max?: string
  /** 농장에 꼭 나올 돼지 */
  pigs?: string[]
  /** 남은 자리를 채우는 방법 */
  rest?: string
}

const KEYS: Readonly<Record<string, Exclude<keyof Settings, 'pigs'>>> = {
  '대표 돼지': 'pig',
  이름: 'name',
  '한 줄 소개': 'intro',
  카드: 'card',
  농장: 'farm',
  배경: 'background',
  너비: 'width',
  높이: 'height',
  최대: 'max',
  나머지: 'rest',
}
const LIST_KEY = '돼지'

function readValue(text: string): string {
  const quoted = /^(["'])(.*?)\1\s*(#.*)?$/.exec(text)
  // 따옴표가 없으면 빈칸 뒤의 #부터 설명이다. C#처럼 붙어 있는 #은 값이다.
  return (quoted?.[2] ?? text.replace(/(^|\s)#.*$/, '')).trim()
}

/** `Kotlin, Go`나 `[Kotlin, Go]`처럼 한 줄에 적은 목록 */
const readInlineList = (value: string) =>
  value
    .replace(/^\[(.*)\]$/, '$1')
    .split(',')
    .map((item) => readValue(item.trim()))
    .filter(Boolean)

export function parseSettings(text: string): Settings {
  const settings: Settings = {}
  const pigs: string[] = []
  let inList = false
  for (const line of text.split(/\r?\n/)) {
    const item = /^\s*-\s+(.*)$/.exec(line)?.[1]
    if (item !== undefined) {
      const value = readValue(item)
      if (inList && value) pigs.push(value)
      continue
    }
    const match = /^([^#\s][^:]*):(?:\s+(.*))?$/.exec(line)
    if (!match) continue
    const key = match[1]?.trim() ?? ''
    const value = readValue(match[2] ?? '')
    inList = key === LIST_KEY
    if (inList) pigs.push(...readInlineList(value))
    else if (value && Object.hasOwn(KEYS, key)) {
      settings[KEYS[key] as (typeof KEYS)[string]] = value
    }
  }
  if (pigs.length > 0) settings.pigs = pigs
  return settings
}

/** 다시 읽었을 때 같은 값이 되도록 필요할 때만 따옴표를 붙인다. */
function writeValue(value: string): string {
  const text = value.replace(/\s+/g, ' ').trim()
  const candidates = [text, `"${text}"`, `'${text}'`]
  return candidates.find((candidate) => readValue(candidate) === text) ?? text.replaceAll('#', '')
}

/** parseSettings로 읽을 수 있는 pigs.yml 내용을 만든다. */
export function formatSettings(settings: Settings): string {
  const lines = Object.entries(KEYS).flatMap(([key, name]) => {
    const value = settings[name]
    return value === undefined ? [] : [`${key}: ${writeValue(value)}`]
  })
  const pigs = (settings.pigs ?? []).map((pig) => `  - ${writeValue(pig)}`)
  if (pigs.length > 0) lines.push(`${LIST_KEY}:`, ...pigs)
  return `${lines.join('\n')}\n`
}
