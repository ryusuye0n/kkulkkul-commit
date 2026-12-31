// 농장 이미지 안에서 도는 움직임을 CSS로 만든다. README 이미지에서는 스크립트를 쓸 수 없다.
import { FARM_HEIGHT, FARM_WIDTH, type Slot } from './farm-layout.ts'
import type { Season } from './farm-scenery.ts'

/** 1초에 걷는 거리와 한 번에 움직이는 거리(px) */
export const SPEED = 56
export const STEP = 4
/** 발을 바꾸는 시간(초) */
export const STRIDE = 0.15

interface Segment {
  from: number
  to: number
  seconds: number
}

/** 제자리 → 바라보는 쪽 끝 → 반대쪽 끝 → 제자리. 사이마다 잠깐 쉰다. */
export function planWalk({ facing, reach }: Slot, index: number): Segment[] {
  const direction = facing === 'left' ? -1 : 1
  // STEP의 배수로 맞춰야 한 걸음이 늘 같은 크기다.
  const floor = (distance: number) => Math.floor(distance / STEP) * STEP
  const [ahead, behind] =
    facing === 'left'
      ? [floor(reach.left), floor(reach.right)]
      : [floor(reach.right), floor(reach.left)]
  const stops = [0, ahead * direction, -behind * direction, 0]
  return stops.flatMap((from, stop) => {
    // 돼지마다 쉬는 시간이 달라야 줄 맞춰 걷지 않는다.
    const rest = { from, to: from, seconds: 1 + ((index * 7 + stop * 5) % 11) * 0.3 }
    const to = stops[stop + 1]
    if (to === undefined || to === from) return [rest]
    return [rest, { from, to, seconds: Math.abs(to - from) / SPEED }]
  })
}

export const list = (times: readonly number[], total: number) =>
  times.map((time) => `${Number(((time / total) * 100).toFixed(2))}%`).join()

/** 켜지는 때와 꺼지는 때를 번갈아 적은 목록으로 두 모습을 오가게 한다. */
export function toggle(
  name: string,
  off: string,
  on: string,
  turns: readonly number[],
  total: number,
) {
  const pick = (rest: number) => turns.filter((_, index) => index % 2 === rest)
  return `@keyframes ${name}{${list([0, ...pick(1)], total)}{${off}}${list(pick(0), total)}{${on}}}`
}

/** 걷는 돼지 한 마리의 움직임. 요소의 class는 이름 뒤에 번호를 붙인 것이다. */
export function walkStyle(slot: Slot, index: number, flipsLettering: boolean): string {
  const segments = planWalk(slot, index)
  const total = segments.reduce((sum, { seconds }) => sum + seconds, 0)
  const home = slot.facing === 'left' ? -1 : 1
  const moves: string[] = []
  const turns: number[] = []
  /** 두 쌍의 다리가 번갈아 들린다. */
  const lifts: [number[], number[]] = [[], []]
  let time = 0
  let direction = home
  for (const { from, to, seconds } of segments) {
    const steps = Math.abs(to - from) / STEP
    const timing = steps ? `;animation-timing-function:steps(${steps})` : ''
    moves.push(`${list([time], total)}{transform:translateX(${from}px)${timing}}`)
    if (steps) {
      const heading = Math.sign(to - from)
      if (heading !== direction) turns.push(time)
      direction = heading
      const strides = Math.max(2, Math.round(seconds / STRIDE / 2) * 2)
      for (let stride = 0; stride < strides; stride++) {
        const start = time + (seconds * stride) / strides
        lifts[stride % 2 === 0 ? 0 : 1].push(start, start + seconds / strides)
      }
    }
    time += seconds
  }
  moves.push('to{transform:translateX(0px)}')

  const facing = (side: number) => `transform:scaleX(${side})`
  const run = (name: string, timing: string) =>
    `.${name}${index}{animation:${name}${index} ${Number(total.toFixed(2))}s ${timing} infinite}`
  const still = 'transform:none'
  return [
    `@keyframes move${index}{${moves.join('')}}${run('move', 'linear')}`,
    toggle(`turn${index}`, facing(home), facing(-home), turns, total) + run('turn', 'step-end'),
    toggle(`bob${index}`, still, 'transform:translateY(4px)', lifts[0], total) +
      run('bob', 'step-end'),
    toggle(`front${index}`, still, 'transform:translateY(-1px)', lifts[0], total) +
      run('front', 'step-end'),
    toggle(`back${index}`, still, 'transform:translateY(-1px)', lifts[1], total) +
      run('back', 'step-end'),
    flipsLettering
      ? toggle(
          `text${index}`,
          `opacity:${home === 1 ? 0 : 1}`,
          `opacity:${home === 1 ? 1 : 0}`,
          turns,
          total,
        ) + run('text', 'step-end')
      : '',
  ].join('')
}

export const SLEEP_STYLE =
  '@keyframes sleep{50%{transform:translateY(-8px)}}.sleep{animation:sleep 2.4s steps(2) infinite}'

interface Falling {
  count: number
  colors: readonly string[]
  /** 세 개마다 하나씩 큰 조각 */
  big: readonly [width: number, height: number]
}

const FALLING: Partial<Record<Season, Falling>> = {
  봄: { count: 22, colors: ['#f28fb0', '#ffc6d6', '#ffffff'], big: [16, 8] },
  가을: { count: 22, colors: ['#e27338', '#f0b048', '#b93f2f'], big: [16, 8] },
  겨울: { count: 44, colors: ['#ffffff', '#e2ecf8'], big: [16, 16] },
}
/** 한 번 떨어지는 동안 옆으로 밀리는 거리 */
const DRIFT = 120
/** 빠르기가 다른 네 겹의 한 바퀴 시간(초) */
const FALL_SECONDS = [13, 10, 8.4, 7]

/** 꽃잎, 낙엽, 눈. 끝나는 순간이 시작과 똑같아서 끊기지 않고 이어진다. */
export function drawFalling(season: Season): { style: string; body: string } {
  const falling = FALLING[season]
  if (!falling) return { style: '', body: '' }
  const { count, colors, big } = falling
  const layers = FALL_SECONDS.map((_, layer) => {
    const paths = colors.map(() => '')
    for (let index = layer; index < count; index += FALL_SECONDS.length) {
      const x = (index * 346) % FARM_WIDTH
      const y = (index * 194) % FARM_HEIGHT
      const [width, height] = index % 3 === 0 ? big : [8, 8]
      for (const [left, top] of [
        [x, y],
        [x - DRIFT, y - FARM_HEIGHT],
      ] as const) {
        // 오른쪽으로 나간 조각은 왼쪽에서 다시 들어온다.
        for (const at of left + width + DRIFT > FARM_WIDTH ? [left, left - FARM_WIDTH] : [left]) {
          paths[index % colors.length] += `M${at} ${top}h${width}v${height}h-${width}z`
        }
      }
    }
    return `<g class="fall${layer}">${paths
      .map((path, index) => (path ? `<path fill="${colors[index]}" d="${path}"/>` : ''))
      .join('')}</g>`
  })
  return {
    style:
      `@keyframes fall{to{transform:translate(${DRIFT}px,${FARM_HEIGHT}px)}}` +
      FALL_SECONDS.map(
        (seconds, layer) => `.fall${layer}{animation:fall ${seconds}s steps(184) infinite}`,
      ).join(''),
    body: layers.join(''),
  }
}
