// 돼지 상태에 따라 어떤 그림을 어떤 자세로 보여 줄지 정한다. 카드와 농장이 같이 쓴다.
import { findPig, type Pig } from './pigs.ts'
import type { SpriteOptions } from './sprite.ts'
import type { PigState } from './state.ts'

const MEAT: Partial<Record<PigState, string>> = {
  삼겹살: 'samgyeopsal',
  돈가스: 'donkatsu',
  햄: 'ham',
}
/** 엎드리면 다리 길이만큼 내려와 땅에 닿는다. */
const LEG_ROWS = 3

export interface Pose {
  shown: Pig
  lying: SpriteOptions['lying']
  /** 아래로 내릴 도트 수 */
  drop: number
}

export function poseOf(pig: Pig, state: PigState): Pose {
  const meat = MEAT[state]
  const shown = (meat && findPig(meat)) || pig
  const lying = state === '낮잠' ? 'closed' : state === '배고픔' ? 'open' : undefined
  // 미니피그와 햄은 엎드린 그림이 없다.
  return { shown, lying, drop: lying && typeof shown.body !== 'string' ? LEG_ROWS : 0 }
}
