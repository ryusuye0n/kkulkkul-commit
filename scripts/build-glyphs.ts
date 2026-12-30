// 시안에 쓴 글꼴(Do Hyeon, IBM Plex Sans KR)에서 카드에 쓸 글자의 윤곽선만 뽑아 src/data에 넣는다.
// README 이미지 안에서는 외부 글꼴을 불러올 수 없어서, 글자를 path로 그리기 위한 데이터다.
//
//   npm run build:glyphs

import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import opentype from 'opentype.js'

const FONTS = {
  'do-hyeon': 'do-hyeon/400Regular/DoHyeon_400Regular.ttf',
  'plex-sans-kr': 'ibm-plex-sans-kr/500Medium/IBMPlexSansKR_500Medium.ttf',
}
const SYMBOLS = '·…←→↑↓▸▾★☆♥♡“”‘’–—×°'

function isIncluded(code: number): boolean {
  const ascii = code >= 0x20 && code <= 0x7e
  const jamo = code >= 0x3131 && code <= 0x3163
  const hangul = code >= 0xac00 && code <= 0xd7a3
  return ascii || jamo || hangul || SYMBOLS.includes(String.fromCodePoint(code))
}

/** 윤곽선을 시작점만 절대 좌표이고 나머지는 상대 좌표인 path로 줄인다. y는 아래로 갈수록 커진다. */
function outline(commands: opentype.PathCommand[]): string {
  let path = ''
  let x = 0
  let y = 0
  let start: [number, number] = [0, 0]
  const point = (px: number, py: number) => `${px - x} ${y - py}`
  for (const command of commands) {
    if (command.type === 'Z') {
      path += 'z'
      ;[x, y] = start
      continue
    }
    if (command.type === 'C') throw new Error('TrueType 글꼴만 읽을 수 있다')
    if (command.type === 'Q') {
      path += `q${point(command.x1, command.y1)} ${point(command.x, command.y)}`
    } else {
      path += `${command.type === 'M' ? 'm' : 'l'}${point(command.x, command.y)}`
    }
    ;[x, y] = [command.x, command.y]
    if (command.type === 'M') start = [x, y]
  }
  return path.replaceAll(' -', '-')
}

for (const [name, file] of Object.entries(FONTS)) {
  const source = new URL(`../node_modules/@expo-google-fonts/${file}`, import.meta.url)
  const font = opentype.parse(new Uint8Array(readFileSync(source)).buffer)
  const { cmap, hhea } = font.tables
  if (!cmap || !hhea) throw new Error(`읽을 수 없는 글꼴: ${file}`)
  const codes = Object.keys(cmap.glyphIndexMap).map(Number).filter(isIncluded)
  const glyphs = Object.fromEntries(
    codes.map((code) => {
      const char = String.fromCodePoint(code)
      const glyph = font.charToGlyph(char)
      return [char, `${glyph.advanceWidth} ${outline(glyph.path.commands)}`]
    }),
  )
  const latin = codes.filter((code) => code <= 0x7e).map((code) => String.fromCodePoint(code))
  const kerning: Record<string, number> = {}
  for (const left of latin) {
    for (const right of latin) {
      const value = font.getKerningValue(font.charToGlyph(left), font.charToGlyph(right))
      if (value) kerning[left + right] = value
    }
  }
  const { ascender, descender, lineGap } = hhea
  const data = { unitsPerEm: font.unitsPerEm, ascender, descender, lineGap, kerning, glyphs }
  const target = new URL(`../src/data/${name}.generated.json`, import.meta.url)
  writeFileSync(fileURLToPath(target), `${JSON.stringify(data)}\n`)
  console.log(`${name}: ${codes.length}자, 자간 ${Object.keys(kerning).length}쌍`)
}
