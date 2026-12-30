// 도감 칸과 돼지별 카드를 그린다. 좌표는 Figma 시안의 0번 구역과 같다.
import type { FarmPig } from './farm.ts'
import { measureText, type TextOptions, textToSvg } from './glyphs.ts'
import { PIGS } from './pigs.ts'
import { drawScenery, SCENERY_WIDTH } from './scenery.ts'
import { colorsOf, drawPig, INK, pixelsToSvg } from './sprite.ts'

const FOG = '#a9b2c0'
const SILHOUETTE = '#67738a'
const HOPE = '#b8325a'

const count = (value: number) => value.toLocaleString('en-US')

export function describeMeeting({ pig, metOn, remaining }: FarmPig): string {
  if (metOn !== null) {
    const [year, month, day] = metOn.split('-').map(Number)
    return `${year}년 ${month}월 ${day}일에 만남`
  }
  if (pig.slug === 'fossil') return '안 모으는 게 좋아요'
  // 비율끼리의 차이는 %p로 적는다.
  return `${count(remaining)}${pig.unit === '%' ? '%p' : pig.unit} 남음`
}

/** 풍경 앞에 돼지를 세운다. 못 만난 돼지는 안개 속 그림자로만 보인다. */
function drawScene({ pig, metOn }: FarmPig, x: number, y: number, width: number): string {
  const isMet = metOn !== null
  const sprite = pixelsToSvg(drawPig(pig), isMet ? undefined : SILHOUETTE)
  return [
    `<g transform="translate(${x} ${y}) scale(${width / SCENERY_WIDTH})" shape-rendering="crispEdges">`,
    drawScenery(isMet ? pig.scene : '안개'),
    `<g transform="translate(7 6)">${sprite}</g></g>`,
  ].join('')
}

/** Figma는 글상자 너비를 올림해서, 오른쪽에 맞춘 글자가 그만큼 왼쪽에서 시작한다. */
function text(content: string, y: number, { align, ...options }: Omit<TextOptions, 'y'>): string {
  const width = Math.ceil(measureText(content, options.font, options.size))
  const x = align === 'right' ? options.x - width : options.x
  return textToSvg(content, { ...options, x, y })
}

const open = (width: number, height: number, title: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img"><title>${title}</title>`

/** 도감에서 한 줄에 셋씩 놓이도록 오른쪽과 아래에 빈칸을 함께 그린다. */
const GAP = 18
export const TILE_WIDTH = 334 + GAP
export const TILE_HEIGHT = 362 + GAP

export function drawTile(entry: FarmPig): string {
  const { pig, metOn } = entry
  const meeting = describeMeeting(entry)
  const note = { x: 17, font: 'plex-sans-kr' } as const
  return [
    open(TILE_WIDTH, TILE_HEIGHT, `${pig.name} · ${pig.goal} · ${meeting}`),
    '<clipPath id="tile"><rect width="334" height="362" rx="6"/></clipPath>',
    '<g clip-path="url(#tile)"><rect width="334" height="362" fill="#fffdf8"/>',
    drawScene(entry, 1, 1, 332),
    '</g><rect x=".5" y=".5" width="333" height="361" rx="5.5" fill="none" stroke="#e3d6cc"/>',
    text(pig.name, 274, { x: 17, font: 'do-hyeon', size: 22, color: INK }),
    text(pig.goal, 305, { ...note, size: 14, color: '#6b5049' }),
    text(meeting, 329, { ...note, size: 13, color: metOn === null ? HOPE : '#85757c' }),
    '</svg>',
  ].join('')
}

export const PIG_CARD_WIDTH = 424
export const PIG_CARD_HEIGHT = 645

const CARD_INK = '#3a2530'
const SOFT_INK = '#6b5049'
const PAPER = '#fff6e4'
const LEFT = 41.85
const INNER_WIDTH = 340.2
const RIGHT = LEFT + INNER_WIDTH
const BAR_CELLS = 10

function drawBar({ pig, value }: FarmPig): string {
  const filled = Math.floor((value / pig.need) * BAR_CELLS)
  return Array.from({ length: BAR_CELLS }, (_, index) => {
    const x = Math.round((LEFT + index * 17.55) * 100) / 100
    const color = index < filled ? '#e0567c' : '#e3d3bd'
    return `<rect x="${x}" y="419.6" width="13.5" height="13.5" fill="${color}"/>`
  }).join('')
}

const line = (y: number) =>
  `<rect x="${LEFT}" y="${y}" width="${INNER_WIDTH}" height="2.7" fill="#e3d0b4"/>`

function drawRecord(label: string, value: string, top: number): string {
  return (
    line(top) +
    text(label, top + 15.6, { x: LEFT, font: 'plex-sans-kr', size: 20.25, color: CARD_INK }) +
    text(value, top + 11.1, {
      x: RIGHT,
      font: 'do-hyeon',
      size: 29.7,
      color: CARD_INK,
      align: 'right',
    })
  )
}

export function drawPigCard(entry: FarmPig): string {
  const { pig, metOn, together } = entry
  const isMet = metOn !== null
  const [body] = colorsOf(pig)
  const meeting = describeMeeting(entry)
  const number = String(PIGS.indexOf(pig) + 1).padStart(3, '0')
  const total = String(PIGS.length).padStart(3, '0')
  const badge = Math.ceil(measureText(pig.kind, 'plex-sans-kr', 18.9)) + 21.6
  const small = { font: 'plex-sans-kr', size: 16.2, color: SOFT_INK } as const
  return [
    open(PIG_CARD_WIDTH, PIG_CARD_HEIGHT, `${pig.name} · ${pig.goal} · ${meeting}`),
    `<rect width="424" height="645" fill="${isMet ? body : FOG}"/>`,
    `<rect x="26.3" y="26.3" width="371.25" height="592.75" fill="${PAPER}" stroke="${CARD_INK}" stroke-width="4.05"/>`,
    text(pig.name, 41.8, { x: LEFT, font: 'do-hyeon', size: 36.45, color: CARD_INK }),
    `<rect x="${RIGHT - badge}" y="48.1" width="${badge}" height="33.4" fill="${CARD_INK}"/>`,
    text(pig.kind, 49.8, {
      x: RIGHT - badge + 10.8,
      font: 'plex-sans-kr',
      size: 18.9,
      color: PAPER,
    }),
    drawScene(entry, LEFT, 99.9, INNER_WIDTH),
    `<rect x="${LEFT + 2.025}" y="101.9" width="${INNER_WIDTH - 4.05}" height="263.25" fill="none" stroke="${CARD_INK}" stroke-width="4.05"/>`,
    text(pig.goal, 378, { x: LEFT, font: 'plex-sans-kr', size: 20.25, color: CARD_INK }),
    isMet ? '' : drawBar(entry),
    text(meeting, 413.4, {
      x: isMet ? LEFT : RIGHT,
      align: isMet ? 'left' : 'right',
      font: 'plex-sans-kr',
      size: 17.55,
      color: isMet ? '#86685f' : HOPE,
    }),
    drawRecord('함께한 커밋', isMet ? `${count(together.commits)}개` : '???', 450.2),
    drawRecord('가장 많이 먹은 날', isMet ? `하루 ${count(together.bestDay)}개` : '???', 510.2),
    line(570.1),
    text(`약점: ${pig.weakness}`, 581.3, { ...small, x: LEFT }),
    text(`${number}/${total}`, 581.3, { ...small, x: RIGHT, align: 'right' }),
    isMet
      ? '<path fill="#fff" fill-opacity=".192" d="M337.5 0h56.7L232.2 654.75h-56.7z"/><path fill="#fff" fill-opacity=".108" d="M405 0h8.1v18.9L256.5 654.75H243z"/>'
      : '',
    `<rect x="2.7" y="2.7" width="418.6" height="640" fill="none" stroke="${INK}" stroke-width="5.4"/>`,
    '</svg>',
  ].join('')
}
