// 풍경 없이, 정해 준 너비와 높이 안을 돼지들이 알아서 돌아다니게 한다.
import { PIG_WIDTH, type Slot } from './farm-layout.ts'
import { list, SPEED, STEP, STRIDE, toggle } from './farm-motion.ts'
import type { Settings } from './settings.ts'

/** 돌아다닐 공간의 크기. README에 보이는 크기(px)와 같다. */
export interface Space {
  width: number
  height: number
}

export const SPACE_LIMITS = {
  width: { min: 200, max: 1000, usual: 800 },
  height: { min: 130, max: 600, usual: 200 },
} as const
const LABELS = { width: '너비', height: '높이' } as const

export function readSpace(settings: Settings, warn: (message: string) => void): Space {
  const read = (name: keyof Space) => {
    const text = settings[name]
    const { min, max, usual } = SPACE_LIMITS[name]
    if (text === undefined) return usual
    const size = /^(\d+)(px)?$/.exec(text)?.[1]
    if (size && Number(size) >= min && Number(size) <= max) return Number(size)
    warn(`${LABELS[name]}는 ${min}부터 ${max} 사이의 숫자로 적는다: ${text}`)
    return size ? Math.min(max, Math.max(min, Number(size))) : usual
  }
  return { width: read('width'), height: read('height') }
}

/** 그림 좌표 2칸이 화면의 1px이다. */
export const UNIT = 2
/** 모자와 말풍선, 그림자, zZ가 잘리지 않게 비우는 여백 */
const ROOM = { top: 48, bottom: 192, side: 28 }
/** 한 바퀴에 들르는 곳의 수 */
const VISITS = 9
/** 자리를 고를 때 견주어 보는 곳의 수 */
const TRIES = 24

export interface Point {
  x: number
  y: number
}

/** 같은 돼지는 다시 그려도 같은 길로 다니도록 이름으로 정하는 난수 */
function createDice(name: string): () => number {
  let seed = 2166136261
  for (const letter of name) seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619)
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let value = Math.imul(seed ^ (seed >>> 15), seed | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 2 ** 32
  }
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

export interface Roamer {
  slot: Slot
  /** 처음 자리에서 출발해 처음 자리로 돌아오는 길 */
  path: Point[]
}

/** 돼지마다 처음 설 자리와 돌아다닐 길을 정한다. */
export function planRoam(names: readonly string[], { width, height }: Space): Roamer[] {
  const area = {
    left: ROOM.side,
    top: ROOM.top,
    width: width * UNIT - PIG_WIDTH - ROOM.side * 2,
    height: height * UNIT - ROOM.top - ROOM.bottom,
  }
  const snap = (value: number) => Math.round(value / STEP) * STEP
  const starts: Point[] = []
  return names.map((name, index) => {
    const dice = createDice(name)
    const pick = (): Point => ({
      x: area.left + snap(dice() * area.width),
      y: area.top + snap(dice() * area.height),
    })
    // 앞에 선 돼지들과 가장 먼 곳에 세워야 자는 돼지끼리 겹치지 않는다.
    const room = (point: Point) => Math.min(...starts.map((start) => distance(start, point)))
    const start =
      names.length === 1
        ? { x: area.left + snap(area.width / 2), y: area.top + snap(area.height / 2) }
        : Array.from({ length: TRIES }, pick).reduce((best, point) =>
            starts.length > 0 && room(point) > room(best) ? point : best,
          )
    starts.push(start)
    const path = [start]
    while (path.length < VISITS) path.push(pick())
    return {
      slot: {
        ...start,
        scale: 1,
        facing: index % 2 === 0 ? 'right' : 'left',
        reach: { left: 0, right: 0 },
      },
      path: [...path, start],
    }
  })
}

/** 발걸음은 모두가 함께 쓰는 짧은 반복이고, 걷는 동안에만 --walk가 1이 된다. */
export const ROAM_STYLE = [
  '@keyframes bob{50%{transform:translateY(calc(var(--walk)*4px))}}',
  '@keyframes lift{50%{transform:translateY(calc(var(--walk)*-1px))}}',
  `g[class^=bob]{animation:bob ${STRIDE * 2}s step-end infinite}`,
  `g[class^=front]{animation:lift ${STRIDE * 2}s step-end infinite}`,
  `g[class^=back]{animation:lift ${STRIDE * 2}s -${STRIDE}s step-end infinite}`,
].join('')

/** 돌아다니는 돼지 한 마리의 움직임. 요소의 class는 walkStyle과 같다. */
export function roamStyle({ slot, path }: Roamer, index: number, flipsLettering: boolean): string {
  const home = slot.facing === 'left' ? -1 : 1
  const stops = path.map((point, stop) => {
    const next = path[stop + 1]
    return {
      x: point.x - slot.x,
      y: point.y - slot.y,
      // 돼지마다 쉬는 시간이 달라야 함께 출발하지 않는다.
      rest: 0.6 + ((index * 7 + stop * 5) % 11) * 0.3,
      walk: next ? distance(point, next) / SPEED : 0,
      heading: next ? Math.sign(next.x - point.x) : 0,
    }
  })
  const total = stops.reduce((sum, { rest, walk }) => sum + rest + walk, 0)
  const walks: number[] = []
  const turns: number[] = []
  let moves = ''
  let time = 0
  let direction = home
  for (const { x, y, rest, walk, heading } of stops) {
    const at = `transform:translate(${x}px,${y}px)`
    moves += `${list([time], total)}{${at}}`
    time += rest
    if (walk === 0) continue
    const steps = Math.max(1, Math.round((walk * SPEED) / STEP))
    moves += `${list([time], total)}{${at};animation-timing-function:steps(${steps})}`
    if (heading !== 0 && heading !== direction) {
      turns.push(time)
      direction = heading
    }
    walks.push(time, time + walk)
    time += walk
  }
  const seconds = Number(total.toFixed(2))
  const facing = (side: number) => `transform:scaleX(${side})`
  const styles = [
    `@keyframes move${index}{${moves}to{transform:translate(0px,0px)}}`,
    toggle(`walk${index}`, '--walk:0', '--walk:1', walks, total),
    `.move${index}{animation:move${index} ${seconds}s linear infinite,walk${index} ${seconds}s step-end infinite}`,
    toggle(`turn${index}`, facing(home), facing(-home), turns, total),
    `.turn${index}{animation:turn${index} ${seconds}s step-end infinite}`,
  ]
  if (flipsLettering) {
    const [off, on] = home === 1 ? [0, 1] : [1, 0]
    styles.push(
      toggle(`text${index}`, `opacity:${off}`, `opacity:${on}`, turns, total),
      `.text${index}{animation:text${index} ${seconds}s step-end infinite}`,
    )
  }
  return styles.join('')
}
