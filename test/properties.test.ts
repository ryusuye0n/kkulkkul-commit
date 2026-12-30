// 정해 둔 예시 대신 무작위 입력을 많이 넣어, 언제나 지켜져야 하는 규칙을 확인한다.
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { mapLimited } from '../src/activity.ts'
import { parseLog } from '../src/git-log.ts'
import { measureText, textToSvg } from '../src/glyphs.ts'
import { detectLanguage, languagesOf } from '../src/languages.ts'
import { PIGS } from '../src/pigs.ts'
import { runs } from '../src/sprite.ts'

const KNOWN = new Set(PIGS.flatMap((pig) => pig.language ?? []))
const cell = fc.tuple(fc.integer({ min: -9, max: 30 }), fc.integer({ min: -9, max: 30 }))
const cells = fc.uniqueArray(cell, { selector: String, maxLength: 120 })

function decode(path: string): string[] {
  return [...path.matchAll(/M(-?\d+) (-?\d+)h(\d+)v1h-(\d+)z/g)].flatMap(
    ([, x, y, width, back]) => {
      expect(width).toBe(back)
      return Array.from({ length: Number(width) }, (_, i) => `${Number(x) + i},${y}`)
    },
  )
}

describe('무작위 입력', () => {
  it('runs로 합친 path를 풀면 처음 도트가 겹침 없이 그대로 나온다', () => {
    fc.assert(
      fc.property(cells, (list) => {
        expect(decode(runs(list)).sort()).toEqual(list.map(String).sort())
      }),
    )
  })

  it('어떤 파일 이름이 와도 돼지가 있는 언어만 나온다', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'binary' }), (path) => {
        const language = detectLanguage(path)
        expect(language === undefined || KNOWN.has(language)).toBe(true)
      }),
    )
  })

  it('파일 순서가 달라도 커밋의 언어는 같다', () => {
    const file = fc.constantFrom('a.ts', 'b.py', 'c.css', 'd.md', 'e.ts')
    fc.assert(
      fc.property(fc.array(file), (files) => {
        expect(languagesOf(files.toReversed())).toEqual(languagesOf(files))
      }),
    )
  })

  it('글자를 이어 붙인 너비는 따로 잰 너비의 합이다', () => {
    const text = fc.string({ unit: fc.constantFrom('꿀', '돼', '지', 'A', ' ', '7', '🐷') })
    fc.assert(
      fc.property(text, text, (a, b) => {
        const width = (value: string) => measureText(value, 'do-hyeon', 20)
        expect(width(a + b)).toBeCloseTo(width(a) + width(b))
        expect(
          textToSvg(a, { x: 0, y: 0, font: 'do-hyeon', size: 20, color: '#000' }),
        ).not.toContain('NaN')
      }),
    )
  })

  it('git 기록은 파일 이름에 공백이나 한글이 있어도 그대로 읽는다', () => {
    const name = fc.stringMatching(/^[a-z가-힣 ./]{1,20}$/)
    const entry = fc.record({
      oid: fc.stringMatching(/^[0-9a-f]{40}$/),
      author: fc.stringMatching(/^[A-Za-z가-힣 ]{0,20}$/),
      files: fc.array(name, { maxLength: 5 }),
      parents: fc.constantFrom('', 'p1', 'p1 p2'),
    })
    fc.assert(
      fc.property(fc.array(entry, { maxLength: 8 }), (entries) => {
        const output = entries
          .map((e) =>
            [`\x1e${e.oid}\x1fdate\x1f${e.author}\x1fcommitter\x1f${e.parents}\n`, ...e.files].join(
              '\n',
            ),
          )
          .join('\n')
        expect(parseLog(output)).toEqual(
          entries.map((e) => ({
            oid: e.oid,
            date: 'date',
            author: e.author,
            committer: 'committer',
            isMerge: e.parents === 'p1 p2',
            files: e.files,
          })),
        )
      }),
    )
  })

  it('mapLimited는 개수와 상관없이 순서를 지킨다', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.integer()),
        fc.integer({ min: 1, max: 9 }),
        async (list, limit) => {
          expect(await mapLimited(list, limit, async (value) => value)).toEqual(list)
        },
      ),
    )
  })
})
