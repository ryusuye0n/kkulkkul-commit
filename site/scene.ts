// 첫 화면, 저장 창, 통계 화면이 같이 쓰는 농장 배경과 간판 위의 돼지들.
import type { FarmPig } from '../src/farm.ts'
import { drawFarmScenery, FARM_COLUMNS, FARM_ROWS, type Season } from '../src/farm-scenery.ts'
import { findPig } from '../src/pigs.ts'
import { poseOf } from '../src/pose.ts'
import { drawPig, pixelsToSvg } from '../src/sprite.ts'

type Standing = Pick<FarmPig, 'pig' | 'state'>

export const drawStanding = ({ pig, state }: Standing): string => {
  const { shown, lying, drop } = poseOf(pig, state)
  return `<g transform="translate(0 ${drop})">${pixelsToSvg(drawPig(shown, { lying }))}</g>`
}

/** 화면을 가득 채우고, 넘치는 쪽을 잘라 낸다. */
export const drawBackdrop = (season: Season): string =>
  `<svg viewBox="0 0 ${FARM_COLUMNS} ${FARM_ROWS}" preserveAspectRatio="xMinYMin slice" shape-rendering="crispEdges">${drawFarmScenery(season)}</svg>`

export const drawCrowd = (pigs: readonly Standing[]): string =>
  pigs
    .map(
      (entry) =>
        `<svg viewBox="0 -3 27 25" shape-rendering="crispEdges">${drawStanding(entry)}</svg>`,
    )
    .join('')

export const pickCrowd = (slugs: readonly string[]): Standing[] =>
  slugs.flatMap((slug) => {
    const pig = findPig(slug)
    return pig ? [{ pig, state: '산책' as const }] : []
  })

export const GITHUB_MARK =
  '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg>'
