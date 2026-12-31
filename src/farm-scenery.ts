// 계절마다 바뀌는 농장 풍경. 한 칸은 8px이고, 좌표와 색은 Figma 시안의 농장 구역과 같다.

export const SEASONS = ['봄', '여름', '가을', '겨울'] as const
export type Season = (typeof SEASONS)[number]
/** 풍경 없이 돼지만 나오는 배경 */
export const NO_SCENERY = '없음'
export const BACKGROUNDS = [...SEASONS, NO_SCENERY] as const
export type Background = (typeof BACKGROUNDS)[number]

export const FARM_COLUMNS = 170
export const FARM_ROWS = 92

type Box = readonly [x: number, y: number, width: number, height: number]
type Layer = readonly [color: string, ...boxes: Box[]]

/** 언덕은 두 칸 너비 기둥 85개의 윗선이다. */
const HILL_WIDTH = 2
const BACK_HILL = [
  22, 21, 20, 19, 18, 18, 17, 17, 17, 17, 18, 18, 19, 19, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20,
  20, 20, 20, 20, 21, 21, 22, 23, 24, 25, 26, 26, 27, 28, 28, 28, 28, 27, 27, 26, 26, 25, 24, 23,
  23, 22, 22, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 20, 20, 19, 19, 18, 17, 17, 17, 16, 17,
  17, 17, 18, 19, 20, 21, 22, 23, 23, 24, 25, 25, 26,
]
const FRONT_HILL = [
  27, 27, 28, 28, 28, 28, 28, 28, 29, 29, 29, 29, 30, 30, 30, 30, 31, 31, 31, 31, 32, 32, 32, 32,
  32, 33, 33, 33, 33, 33, 33, 33, 33, 33, 33, 33, 33, 33, 32, 32, 32, 32, 32, 32, 31, 31, 31, 31,
  30, 30, 30, 30, 29, 29, 29, 29, 28, 28, 28, 28, 28, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27,
  27, 27, 27, 28, 28, 28, 28, 28, 29, 29, 29, 29, 30,
]
const HORIZON = 36

const SUN: readonly Box[] = [
  [118, 6, 10, 10],
  [116, 8, 14, 6],
]
const CLOUDS: readonly Box[] = [
  [48, 8, 14, 3],
  [51, 6, 7, 2],
  [84, 14, 14, 3],
  [87, 12, 7, 2],
  [146, 11, 14, 3],
  [149, 9, 7, 2],
]
const POSTS = Array.from({ length: 10 }, (_, index) => 40 + index * 9)
const RAILS: readonly Box[] = [
  [38, 33, 90, 2],
  [38, 37, 90, 2],
]
const ROOF: readonly Box[] = [
  [20, 10, 4, 1.05],
  [17.5, 11, 9, 1.05],
  [15, 12, 14, 1.05],
  [12.5, 13, 19, 1.05],
  [10, 14, 24, 1.05],
  [7.5, 15, 29, 1.05],
  [5, 16, 34, 1.05],
]
const PATH: readonly Box[] = [
  [16, 40, 12, 3.05],
  [15, 43, 14, 3.05],
  [16, 46, 16, 3.05],
  [19, 49, 17, 3.05],
  [24, 52, 16, 3.05],
  [29, 55, 13, 3.05],
  [34, 58, 8, 3.05],
]
const PUDDLE: readonly Box[] = [
  [118, 70, 28, 8],
  [114, 72, 36, 5],
  [122, 68, 18, 12],
]
/** 풀이나 눈더미가 나는 자리 */
const TUFTS = [
  [60, 48],
  [96, 52],
  [70, 84],
  [156, 56],
  [104, 86],
  [48, 70],
  [160, 84],
] as const

const TREE_TOP: readonly Box[] = [
  [134, 10, 20, 10],
  [137, 6, 14, 18],
  [131, 13, 26, 6],
]
const TREE_LIGHT: readonly Box[] = [
  [138, 8, 6, 3],
  [134, 13, 5, 2],
  [147, 15, 4, 2],
]
const FRUIT: readonly Box[] = [
  [141, 17, 2, 2],
  [150, 12, 2, 2],
  [136, 17, 2, 2],
]

const roundTree = (trunk: string, top: string, light: string, shade: string): Layer[] => [
  [trunk, [142, 20, 4, 18]],
  [top, ...TREE_TOP],
  [light, ...TREE_LIGHT],
  [shade, [137, 22, 14, 2]],
]

const fence = (post: string, shade: string): Layer[] => [
  [post, ...POSTS.map((x): Box => [x, 31, 3, 10])],
  [shade, ...POSTS.map((x): Box => [x + 2, 31, 1, 10])],
  [post, ...RAILS],
]

const barn = (roof: string, inside: string): Layer[] => [
  [roof, ...ROOF],
  ['#c95a48', [7, 17, 30, 23]],
  ['#a84438', [7, 17, 30, 2]],
  ['#b04c3e', ...[12, 18, 24, 30].map((x): Box => [x, 19, 0.6, 21])],
  ['#fff6e4', [15, 24, 14, 16], [19, 12, 6, 4]],
  [inside, [17, 26, 10, 14], [20, 13, 4, 2]],
]

const puddle = (edge: string, water: string, shine: string): Layer[] => [
  [edge, ...PUDDLE],
  [water, [122, 71, 20, 5]],
  [shine, [125, 72, 7, 1]],
]

const grass = (color: string): Layer => [
  color,
  ...TUFTS.flatMap(([x, y]): Box[] => [
    [x, y, 1, 2],
    [x + 2, y - 1, 1, 3],
    [x + 4, y, 1, 2],
  ]),
]

const flower = (x: number, y: number, color: string): Layer[] => [
  [color, [x, y, 3, 1], [x + 1, y - 1, 1, 3]],
  ['#f0a030', [x + 1, y, 1, 1]],
]
const tulip = (x: number, color: string): Layer[] => [
  ['#5b9640', [x + 1, 40, 1, 4]],
  [color, [x, 37, 3, 4]],
]
const sunflower = (x: number): Layer[] => [
  ['#2f7a35', [x + 2, 34, 1, 10], [x + 3, 38, 2, 1]],
  ['#ffcf3d', [x, 29, 5, 5], [x + 1, 28, 3, 7]],
  ['#7a4a24', [x + 1, 30, 3, 3]],
]
const pumpkin = (x: number, y: number): Layer[] => [
  ['#ec8a32', [x, y, 10, 5], [x + 1, y - 1, 8, 7]],
  ['#f5ab52', [x + 4, y - 1, 2, 7]],
  ['#c4651f', [x, y + 4, 10, 1]],
  ['#5e8a3c', [x + 4, y - 3, 2, 2]],
]
/** 눈 쌓인 전나무 한 층 */
const firTier = (x: number, y: number, width: number, height: number): Layer[] => [
  ['#2f6b5a', [x, y, width, height]],
  ['#235246', [x, y + height - 2, width, 2]],
  ['#ffffff', [x + 1, y, width - 2, 2]],
]

interface SeasonScene {
  sky: string
  skyTop: string
  stars?: readonly Box[]
  sun: string
  clouds: string
  backHill: string
  frontHill: string
  ground: readonly [main: string, edge: string, front: string]
  tree: readonly Layer[]
  fence: readonly Layer[]
  barn: readonly Layer[]
  path: string
  puddle: readonly Layer[]
  props: readonly Layer[]
  /** 돼지 발밑 그림자 */
  shadow: string
  /** 낮잠 자는 돼지의 zZ */
  sleep: string
}

const SCENES: Readonly<Record<Season, SeasonScene>> = {
  봄: {
    sky: '#fde9dc',
    skyTop: '#f9d0cf',
    sun: '#fff6e0',
    clouds: '#fffaf6',
    backHill: '#cfe0ae',
    frontHill: '#afd092',
    ground: ['#93c574', '#7db162', '#a0cf80'],
    tree: roundTree('#7a4f38', '#f2a0ba', '#ffc6d6', '#d97f9d'),
    fence: fence('#fffaf0', '#dfcdb2'),
    barn: barn('#7b3a33', '#5b3230'),
    path: '#e2c795',
    puddle: puddle('#a5785a', '#8a5f46', '#c49a7c'),
    props: [
      grass('#74a85a'),
      ...flower(151, 46, '#ffffff'),
      ...flower(155, 48, '#ffb3c6'),
      ...flower(5, 74, '#ffffff'),
      ...flower(9, 76, '#ffd98a'),
      ...flower(83, 88, '#ffffff'),
      ...flower(87, 87, '#ffb3c6'),
      ...flower(127, 56, '#ffffff'),
      ...tulip(50, '#ef5d7e'),
      ...tulip(56, '#ffd24a'),
      ...tulip(62, '#ef5d7e'),
      ...tulip(104, '#ffd24a'),
      ...tulip(110, '#ef5d7e'),
      ...tulip(116, '#ffffff'),
    ],
    shadow: '#76a95c',
    sleep: '#ffffff',
  },
  여름: {
    sky: '#a6def6',
    skyTop: '#63bdea',
    sun: '#ffe27a',
    clouds: '#ffffff',
    backHill: '#8dd08c',
    frontHill: '#66b86c',
    ground: ['#5db052', '#46963f', '#6cc05e'],
    tree: [...roundTree('#6f4836', '#3f9d46', '#6cc558', '#2b7a37'), ['#e5503f', ...FRUIT]],
    fence: fence('#fffaf0', '#cfdccb'),
    barn: barn('#7b3a33', '#5b3230'),
    path: '#e6cd93',
    puddle: [
      ...puddle('#8fd8ee', '#4fb3dc', '#d8f4fb'),
      // 오리
      ['#ffd24a', [134, 69, 7, 3], [139, 66, 4, 4]],
      ['#f0903a', [143, 68, 2, 1]],
      ['#2b1d24', [141, 67, 1, 1]],
    ],
    props: [
      grass('#3f8f3d'),
      ...[46, 55, 64, 100, 109, 118].flatMap(sunflower),
      // 수박
      ['#2f8a42', [5, 78, 11, 5], [6, 77, 9, 1]],
      ['#1c5c2b', [7, 77, 1, 6], [10, 77, 1, 6], [13, 77, 1, 6]],
    ],
    shadow: '#458f40',
    sleep: '#ffffff',
  },
  가을: {
    sky: '#fbd3a0',
    skyTop: '#f2a978',
    sun: '#fff0c2',
    clouds: '#ffeeda',
    backHill: '#e0a85e',
    frontHill: '#cb8748',
    ground: ['#cda652', '#a9823a', '#dab868'],
    tree: [...roundTree('#5f3d2f', '#dd6a35', '#f3a548', '#b34a2b'), ['#ffe08a', ...FRUIT]],
    fence: fence('#fff3dc', '#d9bf98'),
    barn: barn('#7b3a33', '#5b3230'),
    path: '#f0d9a4',
    puddle: [
      ...puddle('#c4562f', '#e28a3a', '#f2c057'),
      ['#e27338', [118, 71, 3, 2], [131, 75, 3, 2]],
      ['#f0b048', [127, 69, 3, 2], [143, 73, 3, 2]],
      ['#b93f2f', [137, 70, 3, 2], [121, 77, 3, 2]],
    ],
    props: [grass('#a47c38'), ...pumpkin(32, 37), ...pumpkin(41, 42), ...pumpkin(4, 78)],
    shadow: '#a8843c',
    sleep: '#ffffff',
  },
  겨울: {
    sky: '#5f72a6',
    skyTop: '#3b4a7c',
    stars: [
      [45, 5, 1, 1],
      [62, 12, 1, 1],
      [78, 4, 1, 1],
      [100, 8, 1, 1],
      [112, 16, 1, 1],
      [52, 19, 1, 1],
      [90, 18, 1, 1],
    ],
    sun: '#fff6d2',
    clouds: '#8a9ac6',
    backHill: '#93a6cd',
    frontHill: '#b7c6e2',
    ground: ['#dbe6f4', '#b4c5de', '#eaf1fa'],
    tree: [
      ['#5f4336', [142, 20, 4, 18]],
      ...firTier(136, 3, 16, 7),
      ...firTier(133, 9, 22, 7),
      ...firTier(130, 15, 28, 8),
      ...firTier(127, 22, 34, 8),
      ['#2f6b5a', [141, 0, 6, 3]],
      ['#ffffff', [142, 0, 4, 1]],
      ['#ffd24a', [138, 12, 2, 2], [143, 26, 2, 2]],
      ['#e5605a', [149, 18, 2, 2], [135, 19, 2, 2]],
      ['#8fd3f5', [153, 26, 2, 2]],
    ],
    fence: [
      ...fence('#9a705a', '#75503f'),
      ['#ffffff', ...POSTS.map((x): Box => [x, 30, 3, 1]), [38, 32.5, 90, 0.75]],
    ],
    barn: [
      ...barn('#ffffff', '#ffcf6b'),
      ['#cfdcee', [5, 16, 34, 1]],
      ['#f2a94a', [17, 35, 10, 5]],
      ['#4f9a5a', [20, 31, 4, 1], [19, 28, 1, 3], [24, 28, 1, 3], [20, 27, 4, 1]],
      ['#e5484d', [21, 31, 2, 2]],
    ],
    path: '#c3cfe2',
    puddle: puddle('#a9d6ea', '#83bfdc', '#e6f7fd'),
    props: [
      ['#cbd9ec', ...TUFTS.map(([x, y]): Box => [x, y, 6, 2])],
      ['#ffffff', ...TUFTS.map(([x, y]): Box => [x + 1, y - 1, 4, 1])],
      // 눈사람
      ['#ffffff', [4, 74, 12, 9], [5, 73, 10, 1], [6, 66, 8, 8]],
      ['#b4c5de', [4, 82, 12, 1]],
      ['#e5484d', [5, 73, 10, 2], [12, 75, 2, 4]],
      ['#2b1d24', [8, 68, 1, 1], [11, 68, 1, 1], [6, 65, 8, 1], [7, 61, 6, 4]],
      ['#f0903a', [9, 70, 4, 1]],
      ['#6f4836', [2, 75, 2, 1], [16, 74, 3, 1]],
    ],
    shadow: '#b4c5de',
    sleep: '#2b1d24',
  },
}

/** 배경이 투명하면 GitHub의 밝은 화면과 어두운 화면에서 모두 보이는 색을 쓴다. */
export const farmColors = (background: Background): Pick<SeasonScene, 'shadow' | 'sleep'> =>
  background === NO_SCENERY ? { shadow: '#8b949e59', sleep: '#8b949e' } : SCENES[background]

const hill = (color: string, tops: readonly number[], bottom: number): Layer => [
  color,
  ...tops.map((top, index): Box => [index * HILL_WIDTH, top, HILL_WIDTH, bottom - top]),
]

const drawLayer = ([color, ...boxes]: Layer) =>
  `<path fill="${color}" d="${boxes
    .map(([x, y, width, height]) => `M${x} ${y}h${width}v${height}h-${width}z`)
    .join('')}"/>`

export function drawFarmScenery(season: Season): string {
  const scene = SCENES[season]
  const [ground, edge, front] = scene.ground
  const layers: Layer[] = [
    [scene.sky, [0, 0, FARM_COLUMNS, 40]],
    [scene.skyTop, [0, 0, FARM_COLUMNS, 9]],
    [scene.sun, ...(scene.stars ?? []), ...SUN],
    [scene.clouds, ...CLOUDS],
    hill(scene.backHill, BACK_HILL, 38),
    hill(scene.frontHill, FRONT_HILL, 37),
    [ground, [0, HORIZON, FARM_COLUMNS, FARM_ROWS - HORIZON]],
    [edge, [0, HORIZON, FARM_COLUMNS, 2]],
    [front, [0, 62, FARM_COLUMNS, 30]],
    ...scene.tree,
    ...scene.fence,
    ...scene.barn,
    [scene.path, ...PATH],
    ...scene.puddle,
    ...scene.props,
  ]
  return layers.map(drawLayer).join('')
}

/** YYYY-MM-DD가 속한 계절 */
export function seasonOf(day: string): Season {
  const month = Number(day.slice(5, 7))
  if (month >= 3 && month <= 5) return '봄'
  if (month >= 6 && month <= 8) return '여름'
  return month >= 9 && month <= 11 ? '가을' : '겨울'
}

/** 직접 고른 배경. 안 골랐거나 날짜를 따르면 undefined다. */
export function readBackground(
  text: string | undefined,
  warn: (message: string) => void,
): Background | undefined {
  if (text === undefined || text === '날짜') return undefined
  const background = BACKGROUNDS.find((name) => name === text)
  if (!background) warn(`배경은 봄, 여름, 가을, 겨울, 없음, 날짜 중에서 적는다: ${text}`)
  return background
}
