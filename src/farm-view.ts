// 돼지가 걸어 다니는 농장 그림을 만든다. 좌표는 Figma 시안의 농장 구역과 같다.
import type { FarmPig } from './farm.ts'
import { FARM_HEIGHT, FARM_WIDTH, layOut, PIG_WIDTH, type Slot } from './farm-layout.ts'
import { drawFalling, SLEEP_STYLE, walkStyle } from './farm-motion.ts'
import { planRoam, ROAM_STYLE, type Roamer, roamStyle, type Space, UNIT } from './farm-roam.ts'
import {
  type Background,
  drawFarmScenery,
  farmColors,
  NO_SCENERY,
  type Season,
} from './farm-scenery.ts'
import { textToSvg } from './glyphs.ts'
import type { Pig } from './pigs.ts'
import { poseOf } from './pose.ts'
import { drawPig, INK, type Pixels, pixelsToSvg, SPRITE_WIDTH } from './sprite.ts'

const CELL = 8

const SIGN =
  '<path fill="#6b4529" d="M128.5 140h95v53h-95z"/><path fill="#e0ab70" d="M132.5 144h87v45h-87z"/>' +
  textToSvg('도감', { x: 154.5, y: 149, font: 'do-hyeon', size: 28, color: '#3f2413' })

/** 도트와 달리 글자는 가장자리를 부드럽게 그린다. */
const smooth = (body: string) => `<g shape-rendering="auto">${body}</g>`

const BUBBLE = smooth(
  `<path fill="${INK}" d="M75.5 -46h81v46h-81z"/>${textToSvg('안 잠', { x: 93.5, y: -38, font: 'do-hyeon', size: 24, color: '#fff6e4' })}`,
)

/** 다리가 시작하는 줄. 이 아래의 맨다리만 걸을 때 움직인다. */
const LEG_TOP = 19
const MINI_LEG_TOP = 20

/** 돼지를 몸과 번갈아 드는 두 쌍의 다리로 나눈다. 소품이 덮은 다리는 몸에 붙여 같이 움직인다. */
export function splitLegs(pig: Pig): { body: Pixels; front: Pixels; back: Pixels } {
  const top = pig.body === 'mini' ? MINI_LEG_TOP : LEG_TOP
  const body = new Map(drawPig(pig))
  const legs = { front: new Map<string, string>(), back: new Map<string, string>() }
  for (const [key, color] of drawPig({ body: pig.body })) {
    const [x = 0, y = 0] = key.split(',').map(Number)
    if (y >= top) legs[x <= 7 || (x >= 12 && x <= 15) ? 'front' : 'back'].set(key, color)
  }
  for (const leg of [legs.front, legs.back]) {
    if ([...leg].every(([key, color]) => body.get(key) === color)) {
      for (const key of leg.keys()) body.delete(key)
    } else leg.clear()
  }
  return { body, ...legs }
}

/** 왼쪽을 볼 때 글자가 바로 보이도록 덮어 그릴 도트 */
function letteringPatch(pig: Pig): Pixels {
  const plain = drawPig(pig)
  return new Map(
    [...drawPig(pig, { flipLettering: true })].filter(([key, color]) => plain.get(key) !== color),
  )
}

function drawEntry(
  { pig, state }: FarmPig,
  slot: Slot,
  index: number,
  background: Background,
  roamer?: Roamer,
): { style: string; body: string } {
  const { shown, lying, drop } = poseOf(pig, state)
  const { shadow, sleep } = farmColors(background)
  const isLeft = slot.facing === 'left'
  // 햄은 접시에 담겨 있어서 걷지 못한다.
  const walks = state === '산책' && shown.body !== 'ham'
  const patch = pixelsToSvg(letteringPatch(shown))
  const lettering = patch ? `<g class="text${index}" opacity="${isLeft ? 1 : 0}">${patch}</g>` : ''
  let sprite: string
  if (walks) {
    const { body, front, back } = splitLegs(shown)
    sprite = `<g class="front${index}">${pixelsToSvg(front)}</g><g class="back${index}">${pixelsToSvg(back)}</g>${pixelsToSvg(body)}`
  } else {
    sprite = pixelsToSvg(drawPig(shown, { lying }))
  }
  const label =
    state === '낮잠'
      ? `<g class="sleep">${smooth(textToSvg('zZ', { x: isLeft ? -17 : 214, y: 10, font: 'do-hyeon', size: 36, color: sleep }))}</g>`
      : walks && pig.slug === 'black'
        ? BUBBLE
        : ''
  return {
    style: walks
      ? roamer
        ? roamStyle(roamer, index, patch !== '')
        : walkStyle(slot, index, patch !== '')
      : '',
    body: [
      `<g transform="translate(${slot.x} ${slot.y}) scale(${slot.scale})"><g class="move${index}">`,
      `<path fill="${shadow}" d="M36 168h16v-8h128v8h16v16h-16v8h-128v-8h-16z"/>`,
      `<g transform="translate(${PIG_WIDTH / 2} ${drop * CELL})">`,
      `<g class="turn${index}" transform="scale(${isLeft ? -1 : 1} 1)"><g class="bob${index}">`,
      `<g transform="scale(${CELL}) translate(${-SPRITE_WIDTH / 2} 0)">${sprite}${lettering}</g>`,
      `</g></g></g>${label}</g></g>`,
    ].join(''),
  }
}

const joinTitle = (farm: readonly FarmPig[]) =>
  `돼지 농장 · ${farm.map(({ pig, state }) => `${pig.name}(${state})`).join(', ')}`

const STILL = '@media(prefers-reduced-motion:reduce){*{animation:none!important}}'

export function drawFarm(farm: readonly FarmPig[], season: Season): string {
  const slots = layOut(farm.length)
  const pigs = farm.map((entry, index) => drawEntry(entry, slots[index] as Slot, index, season))
  const falling = drawFalling(season)
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${FARM_WIDTH}" height="${FARM_HEIGHT}" viewBox="0 0 ${FARM_WIDTH} ${FARM_HEIGHT}" role="img">`,
    `<title>${season} ${joinTitle(farm)}</title>`,
    `<style>${pigs.map(({ style }) => style).join('')}${SLEEP_STYLE}${falling.style}${STILL}</style>`,
    '<g shape-rendering="crispEdges">',
    `<g transform="scale(${CELL})">${drawFarmScenery(season)}</g></g>${SIGN}`,
    `<g shape-rendering="crispEdges">${pigs.map(({ body }) => body).join('')}${falling.body}</g>`,
    '</svg>',
  ].join('')
}

/** 풍경 없이 돼지만. 배경이 투명해서 GitHub의 밝은 화면과 어두운 화면에 모두 어울린다. */
export function drawPigsOnly(farm: readonly FarmPig[], space: Space): string {
  const roamers = planRoam(
    farm.map(({ pig }) => pig.slug),
    space,
  )
  const pigs = farm.map((entry, index) => {
    const roamer = roamers[index] as Roamer
    return { ...drawEntry(entry, roamer.slot, index, NO_SCENERY, roamer), y: roamer.slot.y }
  })
  // 아래에 있는 돼지가 앞에 보이도록 나중에 그린다.
  const bodies = pigs.toSorted((a, b) => a.y - b.y).map(({ body }) => body)
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${space.width}" height="${space.height}" viewBox="0 0 ${space.width * UNIT} ${space.height * UNIT}" role="img">`,
    `<title>${joinTitle(farm)}</title>`,
    `<style>${pigs.map(({ style }) => style).join('')}${ROAM_STYLE}${SLEEP_STYLE}${STILL}</style>`,
    `<g shape-rendering="crispEdges">${bodies.join('')}</g>`,
    '</svg>',
  ].join('')
}
