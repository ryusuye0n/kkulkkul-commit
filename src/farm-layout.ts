// 마릿수마다 돼지가 설 자리와 걸어 다닐 수 있는 폭을 정한다.

export const FARM_WIDTH = 1360
export const FARM_HEIGHT = 736
export const MAX_PIGS = 10
/** 돼지 한 마리가 차지하는 너비와, 위에서 발까지의 높이 */
export const PIG_WIDTH = 232
const FOOT = 184
/** 모자를 뺀 몸의 높이. 발 위치가 이보다 가까우면 앞뒤로 겹친다. */
const BODY = 144
/** 7마리부터는 자리가 좁아 돼지를 줄인다. */
const CROWDED = 7
const CROWDED_SCALE = 0.85

/** 발이 닿는 곳. left면 왼쪽을 보고 선다. */
type Place = readonly [x: number, foot: number, facing?: 'left']

/** 1, 3, 6, 10마리는 Figma 시안의 좌표이고 나머지는 그 사이에 맞췄다. 뒤에서 앞 순서다. */
const LAYOUTS: Readonly<Record<number, readonly Place[]>> = {
  1: [[680, 570]],
  2: [
    [440, 540],
    [920, 600, 'left'],
  ],
  3: [
    [700, 470],
    [400, 610],
    [960, 630],
  ],
  4: [
    [560, 450],
    [1010, 456, 'left'],
    [360, 640, 'left'],
    [800, 670],
  ],
  5: [
    [560, 450],
    [1010, 456, 'left'],
    [310, 640, 'left'],
    [650, 680],
    [1000, 690],
  ],
  6: [
    [470, 450],
    [800, 470, 'left'],
    [1170, 468],
    [300, 600, 'left'],
    [580, 680],
    [900, 690],
  ],
  7: [
    [590, 436],
    [950, 444, 'left'],
    [330, 572, 'left'],
    [745, 578],
    [1130, 572],
    [520, 708],
    [960, 712],
  ],
  8: [
    [440, 436],
    [745, 444, 'left'],
    [1000, 436],
    [330, 572, 'left'],
    [745, 578],
    [1150, 572],
    [540, 708],
    [960, 712],
  ],
  9: [
    [440, 436],
    [745, 444, 'left'],
    [1000, 436],
    [320, 572, 'left'],
    [620, 578],
    [1130, 572],
    [470, 708],
    [850, 712],
    [1200, 706],
  ],
  10: [
    [440, 436],
    [745, 444, 'left'],
    [1000, 436],
    [285, 572, 'left'],
    [590, 578],
    [895, 572],
    [1200, 578],
    [440, 708],
    [745, 712],
    [1050, 706],
  ],
}

export interface Slot {
  /** 돼지 칸의 왼쪽 위 */
  x: number
  y: number
  scale: number
  facing: 'left' | 'right'
  /** 자리에서 왼쪽과 오른쪽으로 걸어갈 수 있는 거리 */
  reach: { left: number; right: number }
}

const EDGE = { left: 168, right: FARM_WIDTH - 8 }
const GAP = 4
const LONGEST = 300

export function layOut(count: number): Slot[] {
  const places = LAYOUTS[count]
  if (!places) throw new Error(`농장에는 1~${MAX_PIGS}마리만 나온다: ${count}`)
  const scale = count >= CROWDED ? CROWDED_SCALE : 1
  const width = PIG_WIDTH * scale
  return places.map(([x, foot, facing]): Slot => {
    // 앞뒤로도 가까운 돼지와는 사이를 반씩 나눠 써서, 서로 언제 걷든 부딪히지 않는다.
    const others = places
      .filter(([, otherFoot]) => Math.abs(otherFoot - foot) < BODY * scale)
      .map(([otherX]) => otherX)
    const start = others
      .filter((otherX) => x - otherX >= width)
      .map((otherX) => (otherX + x) / 2 + GAP)
    const end = others
      .filter((otherX) => otherX - x >= width)
      .map((otherX) => (x + otherX) / 2 - GAP)
    const left = x - width / 2
    return {
      x: left,
      y: foot - FOOT * scale,
      scale,
      facing: facing ?? 'right',
      reach: {
        left: Math.min(LONGEST, left - Math.max(EDGE.left, ...start)),
        right: Math.min(LONGEST, Math.min(EDGE.right, ...end) - left - width),
      },
    }
  })
}
