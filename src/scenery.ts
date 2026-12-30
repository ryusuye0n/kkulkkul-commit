// 돼지 뒤에 깔리는 풍경. 좌표 한 칸이 도트 하나이고, Figma 시안의 배경 컴포넌트와 같다.
import type { Scene } from './pigs.ts'

export const SCENERY_WIDTH = 42
export const SCENERY_HEIGHT = 33

type Box = readonly [x: number, y: number, width?: number, height?: number]

const HORIZON = 20

const CLOUDS: readonly Box[] = [
  [5, 4, 4],
  [3, 5, 9, 2],
  [33, 7, 4],
  [30, 8, 9, 2],
]
const HILLS: readonly Box[] = [
  [0, 14, 9],
  [36, 14, 6],
  [0, 15, 12],
  [33, 15, 9],
  [0, 16, 15],
  [31, 16, 11],
  [0, 17, 17],
  [28, 17, 14],
  [0, 18, SCENERY_WIDTH, 2],
]
const GRASS: readonly Box[] = [
  [0, HORIZON, SCENERY_WIDTH],
  [37, 23, 1, 2],
  [39, 23, 1, 2],
  [2, 24, 1, 2],
  [4, 24, 1, 2],
  [10, 28, 21, 2],
  [35, 29, 1, 2],
  [37, 29, 1, 2],
  [5, 30, 1, 2],
  [7, 30, 1, 2],
]
/** 봄 꽃잎, 가을 낙엽, 겨울 눈 */
const FALLING: readonly Box[] = [
  [3, 2],
  [25, 2],
  [15, 3],
  [37, 3],
  [20, 8],
  [9, 11],
  [28, 12],
  [40, 13],
  [5, 16],
  [39, 20],
  [33, 26],
  [2, 28],
]
const STARS: readonly Box[] = [
  [17, 3],
  [33, 3],
  [4, 4],
  [25, 6],
  [11, 9],
  [38, 12],
]
const MOON: readonly Box[] = [
  [33, 4, 5],
  [32, 5, 7, 3],
  [33, 8, 5],
]
const BIG_STARS: readonly Box[] = [
  [35, 5],
  [34, 6, 3],
  [35, 7],
  [6, 6],
  [5, 7, 3],
  [6, 8],
]

interface Colors {
  sky: string
  hills: string
  ground: string
  grass: string
  clouds?: string
  lights?: readonly [color: string, boxes: readonly Box[]]
}

const COLORS: Readonly<Record<Scene | '안개', Colors>> = {
  봄: {
    sky: '#fbd9de',
    hills: '#cfe3ae',
    ground: '#98cb79',
    grass: '#7fb663',
    clouds: '#fff3ee',
    lights: ['#f28fb0', FALLING],
  },
  여름: {
    sky: '#8fd3f0',
    hills: '#9bd69a',
    ground: '#6cc05e',
    grass: '#4fa548',
    clouds: '#ffffff',
  },
  가을: {
    sky: '#fbcf9c',
    hills: '#e0a660',
    ground: '#d8b45f',
    grass: '#b58c3f',
    clouds: '#fff0d8',
    lights: ['#d9602f', FALLING],
  },
  겨울: {
    sky: '#7c90c4',
    hills: '#b9c8e6',
    ground: '#ecf2fb',
    grass: '#c3d1e6',
    clouds: '#a9b9e0',
    lights: ['#ffffff', FALLING],
  },
  밤: {
    sky: '#2f3a6b',
    hills: '#43568a',
    ground: '#4f7f74',
    grass: '#3d665d',
    lights: ['#ffe9a3', [...STARS, ...MOON]],
  },
  별밤: {
    sky: '#54429a',
    hills: '#7762bd',
    ground: '#9a84d8',
    grass: '#7a64bb',
    lights: ['#ffe27a', [...STARS, ...BIG_STARS]],
  },
  안개: {
    sky: '#d5dae2',
    hills: '#c3cad5',
    ground: '#b2bbc8',
    grass: '#9fa9b8',
    clouds: '#e2e6ec',
  },
}

function fill(color: string, boxes: readonly Box[]): string {
  const path = boxes.map(
    ([x, y, width = 1, height = 1]) => `M${x} ${y}h${width}v${height}h-${width}z`,
  )
  return `<path fill="${color}" d="${path.join('')}"/>`
}

/** 안개는 아직 못 만난 돼지의 풍경이다. */
export function drawScenery(scene: Scene | '안개'): string {
  const { sky, hills, ground, grass, clouds, lights } = COLORS[scene]
  return [
    fill(sky, [[0, 0, SCENERY_WIDTH, HORIZON]]),
    clouds ? fill(clouds, CLOUDS) : '',
    fill(hills, HILLS),
    fill(ground, [[0, HORIZON, SCENERY_WIDTH, SCENERY_HEIGHT - HORIZON]]),
    fill(grass, GRASS),
    lights ? fill(...lights) : '',
  ].join('')
}
