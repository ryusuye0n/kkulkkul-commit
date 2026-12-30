// 돼지 도감 페이지와 돼지별 카드 페이지를 만든다. 링크는 모두 결과 폴더 안의 파일을 가리킨다.
import type { FarmPig } from './farm.ts'
import { describeMeeting, drawPigCard, drawTile, PIG_CARD_WIDTH } from './pig-card.ts'
import type { Kind } from './pigs.ts'

export const DEX_FILE = 'DEX.md'

const KINDS: readonly Kind[] = ['습관', '언어', '방치', '희귀']

const tilePath = (slug: string) => `tiles/${slug}.svg`
const pagePath = (slug: string) => `pigs/${slug}.md`

const describe = (entry: FarmPig) =>
  `${entry.pig.name}, ${entry.pig.goal}, ${describeMeeting(entry)}`

/** 칸 사이에 줄바꿈이나 띄어쓰기가 있으면 셋째 칸이 다음 줄로 밀린다. */
function listTiles(entries: readonly FarmPig[]): string {
  return entries
    .map((entry) => {
      const { slug } = entry.pig
      return `<a href="${pagePath(slug)}"><img src="${tilePath(slug)}" width="33%" alt="${describe(entry)}"></a>`
    })
    .join('')
}

function drawDex(farm: readonly FarmPig[], login: string): string {
  const met = farm.filter((entry) => entry.metOn !== null)
  const unmet = farm.filter((entry) => entry.metOn === null)
  const groups = KINDS.flatMap((kind) => {
    const entries = unmet.filter((entry) => entry.pig.kind === kind)
    if (entries.length === 0) return []
    const summary = `<summary><b>${kind} 돼지 ${entries.length}마리</b></summary>`
    return [`<details>\n${summary}\n<br>\n${listTiles(entries)}\n</details>`]
  })
  return [
    '# 돼지 도감',
    `${farm.length}마리 중 ${met.length}마리를 모았어요. 돼지를 누르면 카드가 나와요.`,
    `[← 프로필로](https://github.com/${login})`,
    ...(met.length > 0 ? [`## 모은 돼지 ${met.length}`, listTiles(met)] : []),
    ...(unmet.length > 0 ? [`## 아직 못 모은 돼지 ${unmet.length}`, ...groups] : []),
  ].join('\n\n')
}

function drawPage(entry: FarmPig): string {
  const { slug, name } = entry.pig
  return [
    `# ${name}`,
    `<img src="${slug}.svg" width="${PIG_CARD_WIDTH}" alt="${describe(entry)}">`,
    `[← 도감으로](../${DEX_FILE})`,
  ].join('\n\n')
}

/** 결과 폴더에 넣을 도감 파일. 경로 → 내용 */
export function buildDex(farm: readonly FarmPig[], login: string): Map<string, string> {
  const files = new Map([[DEX_FILE, drawDex(farm, login)]])
  for (const entry of farm) {
    const { slug } = entry.pig
    files.set(tilePath(slug), drawTile(entry))
    files.set(pagePath(slug), drawPage(entry))
    files.set(`pigs/${slug}.svg`, drawPigCard(entry))
  }
  return files
}
