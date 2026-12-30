// 사용자가 pigs.yml에 적은 설정을 읽는다. `이름: 값` 한 줄짜리만 다룬다.

export interface Settings {
  /** 카드에 나올 대표 돼지 */
  pig?: string
  name?: string
  intro?: string
}

const KEYS: Readonly<Record<string, keyof Settings>> = {
  '대표 돼지': 'pig',
  이름: 'name',
  '한 줄 소개': 'intro',
}

function readValue(text: string): string {
  const quoted = /^(["'])(.*?)\1\s*(#.*)?$/.exec(text)
  // 따옴표가 없으면 빈칸 뒤의 #부터 설명이다. C#처럼 붙어 있는 #은 값이다.
  return (quoted?.[2] ?? text.replace(/(^|\s)#.*$/, '')).trim()
}

export function parseSettings(text: string): Settings {
  const settings: Settings = {}
  for (const line of text.split(/\r?\n/)) {
    const match = /^([^#\s][^:]*):(?:\s+(.*))?$/.exec(line)
    const key = match?.[1]?.trim() ?? ''
    if (!Object.hasOwn(KEYS, key)) continue
    const value = readValue(match?.[2] ?? '')
    if (value) settings[KEYS[key] as keyof Settings] = value
  }
  return settings
}
