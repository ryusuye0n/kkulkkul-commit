// 프로필에 올리는 능력치 카드를 그린다. 좌표는 Figma 시안의 0-1 구역과 같다.
import { type Font, measureText, type TextOptions, textToSvg } from './glyphs.ts'
import { findPig, PIGS, type Pig } from './pigs.ts'
import { colorsOf, drawPig, INK, pixelsToSvg, runs, type SpriteOptions } from './sprite.ts'
import type { PigState } from './state.ts'
import { type Ability, type DeveloperType, STAT_NAMES, type StatName } from './stats.ts'

export const CARD_WIDTH = 480
export const CARD_HEIGHT = 704

export interface CardData {
  ability: Ability
  pig: Pig
  state: PigState
  metCount: number
  name: string
  intro?: string
}

// 테두리와 풍경은 8px 칸으로 그린다.
const CELL = 8
const COLUMNS = CARD_WIDTH / CELL
const ROWS = CARD_HEIGHT / CELL
/** 풍경과 글자 칸을 나누는 줄 */
const DIVIDER = 40
const HORIZON = 33

const SOFT_INK = '#6b5049'
const LABEL = '#5d434c'
const LINE = `fill="${INK}" fill-opacity=".3"`
const CENTER = CARD_WIDTH / 2
/** 점수와 도감 수를 맞추는 세로줄 */
const SCORE_CENTER = 364
const TEXT_WIDTH = 368

const PIG_CELL = 9
/** 엎드리면 다리 길이만큼 내려와 땅에 닿는다. */
const LEG_ROWS = 3

const INTROS: Readonly<Record<DeveloperType, string>> = {
  새싹: '이제 막 시작했어요',
  새벽형: '해가 지면 배고파져요',
  대식가: '커밋은 먹어도 배고파요',
  성실왕: '오늘도 출석했어요',
  해결사: '버그를 보면 못 참아요',
  협동왕: '같이 먹어야 맛있어요',
  잡식가: '아무 언어나 잘 먹어요',
  청소부: '코드를 지우면 행복해요',
}

type Test = (x: number, y: number) => boolean
type Box = readonly [x: number, y: number, width: number, height: number]

const EAR = [4, 6, 8, 9, 10, 11, 12, 13]
const CHIN = [3, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28]

/** 돼지 귀 두 개가 달리고 아래로 좁아지는 카드 모양 */
function isCard(x: number, y: number): boolean {
  if (y < 0 || y >= ROWS) return false
  const fromEdge = Math.min(x, COLUMNS - 1 - x)
  const ear = EAR[y]
  if (ear !== undefined) return fromEdge >= 6 && fromEdge < 6 + ear
  const chin = CHIN[y - (ROWS - CHIN.length)]
  return fromEdge >= (chin ?? (y < 10 ? 4 : 2))
}

const BORDER = 3

/** 테두리에서 depth칸 안쪽인지 */
function isInside(x: number, y: number, depth: number): boolean {
  for (let dx = -depth; dx <= depth; dx++) {
    const rest = depth - Math.abs(dx)
    if (!isCard(x + dx, y - rest) || !isCard(x + dx, y + rest)) return false
  }
  return true
}

function shape(test: Test): string {
  const cells: [number, number][] = []
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLUMNS; x++) if (test(x, y)) cells.push([x, y])
  }
  return runs(cells)
}

function boxes(...list: Box[]): Test {
  return (x, y) =>
    isInside(x, y, BORDER) &&
    list.some(([left, top, width, height]) => {
      return x >= left && x < left + width && y >= top && y < top + height
    })
}

const inside: Test = (x, y) => isInside(x, y, BORDER)
const hillTop = (x: number) => HORIZON - Math.round(3 + 2 * Math.sin(x / 7 + 1.2))

const drawShapes = () => ({
  card: shape(isCard),
  shade: shape((x, y) => isInside(x, y, 1)),
  body: shape((x, y) => isInside(x, y, 2)),
  paper: shape(inside),
  sky: shape((x, y) => inside(x, y) && y < DIVIDER),
  clouds: shape(boxes([8, 15, 8, 1], [10, 14, 4, 1], [30, 11, 8, 1], [32, 10, 4, 1])),
  hills: shape((x, y) => inside(x, y) && y >= hillTop(x) && y < HORIZON),
  ground: shape((x, y) => inside(x, y) && y >= HORIZON && y < DIVIDER),
  grass: shape(
    boxes(
      [5, 33, 50, 1],
      [8, 37, 23, 1],
      [37, 36, 1, 1],
      [39, 36, 1, 1],
      [50, 35, 1, 1],
      [52, 35, 1, 1],
      [45, 38, 1, 1],
      [47, 38, 1, 1],
    ),
  ),
  divider: shape((x, y) => inside(x, y) && y === DIVIDER),
  ears: shape(boxes([9, 5, 3, 1], [9, 6, 4, 2], [48, 5, 3, 1], [47, 6, 4, 2])),
})

/** 어느 돼지든 모양은 같고 색만 달라서 처음 그릴 때 한 번만 계산한다. */
let shapes: ReturnType<typeof drawShapes> | undefined

/** a에 b를 amount만큼 섞는다. */
export function mix(a: string, b: string, amount: number): string {
  const channel = (color: string, at: number) => Number.parseInt(color.slice(at, at + 2), 16)
  return `#${[1, 3, 5]
    .map((at) => Math.round(channel(a, at) + (channel(b, at) - channel(a, at)) * amount))
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')}`
}

/** 몸 색 → 시안에서 직접 고른 카드 색 */
const PICKED: Readonly<Record<string, { paper: string; shade?: string }>> = {
  '#b48cf2': { paper: '#f6effe' },
  '#ffd24a': { paper: '#fff8dd', shade: '#c98f12' },
  '#f7b6c6': { paper: '#fff2f5' },
}

const isPale = (color: string) =>
  [1, 3, 5].every((at) => Number.parseInt(color.slice(at, at + 2), 16) > 220)

function drawFrame(pig: Pig): string {
  const [own, bodyShade] = colorsOf(pig)
  // 몸이 하야면 하늘과 땅도 하얘서 안 보이므로 그림자 색을 섞는다.
  const body = isPale(own) ? mix(own, bodyShade, 0.6) : own
  const { shade, paper } = { shade: bodyShade, paper: mix('#ffffff', body, 0.15), ...PICKED[body] }
  const sky = mix(paper, body, 0.38)
  shapes ??= drawShapes()
  const colors: Record<keyof typeof shapes, string> = {
    card: INK,
    shade,
    body,
    paper,
    sky,
    clouds: mix(sky, '#ffffff', 0.6),
    hills: mix(paper, body, 0.62),
    ground: mix(body, paper, 0.12),
    grass: mix(body, shade, 0.45),
    divider: INK,
    ears: '#ec839c',
  }
  return Object.entries(shapes)
    .map(([name, path]) => `<path fill="${colors[name as keyof typeof colors]}" d="${path}"/>`)
    .join('')
}

const MEAT: Partial<Record<PigState, string>> = {
  삼겹살: 'samgyeopsal',
  돈가스: 'donkatsu',
  햄: 'ham',
}

function drawPose(pig: Pig, state: PigState): string {
  const meat = MEAT[state]
  const lying: SpriteOptions['lying'] =
    state === '낮잠' ? 'closed' : state === '배고픔' ? 'open' : undefined
  const shown = (meat && findPig(meat)) || pig
  // 미니피그와 햄은 엎드린 그림이 없다.
  const drop = lying && typeof shown.body !== 'string' ? LEG_ROWS * PIG_CELL : 0
  const pixels = pixelsToSvg(drawPig(shown, { lying }))
  return `<g transform="translate(52 ${89 + drop}) scale(${PIG_CELL})" shape-rendering="crispEdges">${pixels}</g>`
}

type Style = readonly [font: Font, size: number]

const title = (size: number): Style => ['do-hyeon', size]
const note = (size: number): Style => ['plex-sans-kr', size]

/** 가장 큰 글씨부터 넣어 보고, 제일 작은 글씨로도 넘치면 뒤를 자른다. */
function fitText(
  text: string,
  styles: readonly [Style, ...Style[]],
): { text: string; style: Style } {
  const style = styles.find((candidate) => measureText(text, ...candidate) <= TEXT_WIDTH)
  if (style) return { text, style }
  const smallest = styles.at(-1) ?? styles[0]
  const characters = [...text]
  while (measureText(`${characters.join('')}…`, ...smallest) > TEXT_WIDTH) characters.pop()
  return { text: `${characters.join('').trimEnd()}…`, style: smallest }
}

function write(text: string, [font, size]: Style, y: number, options: Partial<TextOptions> = {}) {
  return textToSvg(text, { x: CENTER, y, font, size, color: INK, align: 'center', ...options })
}

function drawStat(name: StatName, value: number, isBest: boolean, index: number) {
  const left = index < 3 ? 82 : 267
  const top = 440 + (index % 3) * 50
  const width = Math.ceil(measureText(name, ...title(24))) + 76
  const pill = isBest
    ? `<rect x="${left}" y="${top}" width="${width}" height="47" fill="${INK}"/>`
    : ''
  return (
    pill +
    write(String(value), title(36), top + 1, {
      x: left + 54,
      align: 'right',
      color: isBest ? '#ffd24a' : INK,
    }) +
    write(name, title(24), top + 8.5, {
      x: left + 66,
      align: 'left',
      color: isBest ? '#fffdf8' : LABEL,
    })
  )
}

const escapeXml = (text: string) =>
  text.replace(/[&<>]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char] ?? char)

export function drawCard({ ability, pig, state, metCount, name, intro }: CardData): string {
  const { stats, overall, best, type } = ability
  const heading = fitText(name, [title(44), title(36), title(28)])
  const line = fitText(intro ?? INTROS[type], [note(17), note(15)])
  // 글씨를 줄여도 가운데 높이는 그대로 둔다.
  const nameTop = 346 + ((44 - heading.style[1]) * 1.25) / 2
  const right = { x: SCORE_CENTER }
  const summary = STAT_NAMES.map((stat) => `${stat} ${stats[stat]}`).join(', ')
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}" role="img">`,
    `<title>${escapeXml(`${name} · 종합 ${overall} · ${type} · ${summary}`)}</title>`,
    `<g transform="scale(${CELL})" shape-rendering="crispEdges">${drawFrame(pig)}</g>`,
    drawPose(pig, state),
    write(String(overall), title(78), 98, right),
    write(type, title(26), 178, right),
    `<rect x="330" y="212" width="68" height="3" ${LINE}/>`,
    write('도감', note(16), 218, { ...right, color: SOFT_INK }),
    write(`${metCount}/${PIGS.length}`, title(24), 237, right),
    write(heading.text, heading.style, nameTop),
    write(line.text, line.style, 396, { color: SOFT_INK }),
    `<rect x="56" y="430" width="368" height="3" ${LINE}/>`,
    ...STAT_NAMES.map((stat, index) => drawStat(stat, stats[stat], stat === best, index)),
    `<rect x="239" y="444" width="3" height="140" ${LINE}/>`,
    '</svg>',
  ].join('')
}
