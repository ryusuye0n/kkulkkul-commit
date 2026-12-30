// Galmuri 비트맵 글꼴(BDF)에서 카드에 쓸 글자만 뽑아 src/data에 넣는다.
// README 이미지 안에서는 외부 글꼴을 불러올 수 없어서, 글자를 도트 그림으로 그리기 위한 데이터다.
//
//   npm run build:glyphs

import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const SYMBOLS = '·…←→↑↓▸▾★☆♥♡“”‘’–—×°%'

function isIncluded(code: number): boolean {
  const ascii = code >= 0x20 && code <= 0x7e
  const jamo = code >= 0x3131 && code <= 0x3163
  const hangul = code >= 0xac00 && code <= 0xd7a3
  return ascii || jamo || hangul || SYMBOLS.includes(String.fromCodePoint(code))
}

// 글자 하나를 "너비,도트 너비,도트 높이,x,y,16진수 줄..." 문자열로 줄여 담는다.
function parse(bdf: string): { ascent: number; glyphs: Record<string, string> } {
  const ascent = Number(/^FONT_ASCENT (\d+)$/m.exec(bdf)?.[1])
  const glyphs: Record<string, string> = {}
  for (const block of bdf.split('STARTCHAR ').slice(1)) {
    const code = Number(/^ENCODING (\d+)$/m.exec(block)?.[1])
    if (!isIncluded(code)) continue
    const advance = /^DWIDTH (\d+)/m.exec(block)?.[1]
    const box = /^BBX (\S+) (\S+) (\S+) (\S+)$/m.exec(block)?.slice(1)
    const rows = block.slice(block.indexOf('BITMAP') + 6, block.indexOf('ENDCHAR')).trim()
    if (advance === undefined || box === undefined) throw new Error(`읽을 수 없는 글자: ${code}`)
    glyphs[String.fromCodePoint(code)] = [
      advance,
      ...box,
      ...rows.split(/\s+/).filter((row) => row !== ''),
    ].join(',')
  }
  return { ascent, glyphs }
}

for (const size of [11, 14]) {
  const source = fileURLToPath(
    new URL(`../node_modules/galmuri/dist/Galmuri${size}.bdf`, import.meta.url),
  )
  const target = fileURLToPath(
    new URL(`../src/data/galmuri${size}.generated.json`, import.meta.url),
  )
  const data = parse(readFileSync(source, 'utf8').replaceAll('\r\n', '\n'))
  writeFileSync(target, `${JSON.stringify(data)}\n`)
  console.log(`Galmuri${size}: ${Object.keys(data.glyphs).length}자`)
}
