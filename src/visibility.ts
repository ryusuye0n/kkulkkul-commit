// 카드와 농장을 프로필에 보일지 정한다. 카드는 따로 끄지 않으면, 농장은 따로 켜야 보인다.
import type { Settings } from './settings.ts'

export interface Visibility {
  card: boolean
  farm: boolean
}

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

export function readVisibility(
  { card, farm }: Settings,
  warn: (message: string) => void,
): Visibility {
  const read = (name: string, text: string | undefined, fallback: boolean) => {
    if (text === undefined) return fallback
    const key = text.toLowerCase()
    const isOn = Object.hasOwn(SWITCH, key) ? SWITCH[key] : undefined
    if (isOn === undefined) warn(`${name}은 켜기나 끄기로 적는다: ${text}`)
    return isOn ?? fallback
  }
  return { card: read('카드 설정', card, true), farm: read('농장', farm, false) }
}
