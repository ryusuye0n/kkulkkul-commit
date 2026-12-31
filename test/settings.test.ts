import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { formatSettings, parseSettings, type Settings } from '../src/settings.ts'

describe('pigs.yml 설정', () => {
  it('대표 돼지, 이름, 한 줄 소개를 읽는다', () => {
    const text = '대표 돼지: Kotlin\n이름: 돼지 농장주\n한 줄 소개: 커밋으로 돼지 키우는 중\n'
    const expected = { pig: 'Kotlin', name: '돼지 농장주', intro: '커밋으로 돼지 키우는 중' }
    expect(parseSettings(text)).toEqual(expected)
    expect(parseSettings(text.replaceAll('\n', '\r\n'))).toEqual(expected)
  })

  it('비어 있거나 모르는 설정은 무시한다', () => {
    const text = [
      '# 이름: 설명',
      '이름:',
      '한 줄 소개:   ',
      'constructor: x',
      '  이름: 들여쓴 값',
      '이름:붙여 씀',
      '  - Dart',
      '모르는 목록:',
      '  - Dart',
      '돼지:',
      '  -',
      '  - # 설명',
      '그냥 글',
    ]
    expect(parseSettings(text.join('\n'))).toEqual({})
    expect(parseSettings('')).toEqual({})
    expect(parseSettings('- Dart')).toEqual({})
  })

  it.each([
    ['C#', 'C#'],
    ['C# # 요즘 쓰는 언어', 'C#'],
    ['Dart   # 설명', 'Dart'],
    ['# 설명만 있음', undefined],
    ['"황금 # 돼지" # 설명', '황금 # 돼지'],
    ["'돼지: 왕'  ", '돼지: 왕'],
    ['"닫지 않음', '"닫지 않음'],
    ['"가" 나', '"가" 나'],
    ['나 "가"', '나 "가"'],
    ['시간: 새벽', '시간: 새벽'],
  ])('값 %s → %s', (value, expected) => {
    expect(parseSettings(`이름 : ${value}`).name).toBe(expected)
  })

  it('농장 설정을 읽는다', () => {
    const text = [
      '농장: 켜기 # 설명',
      '최대: 8',
      '돼지: # 꼭 나올 돼지',
      '  - Kotlin',
      '',
      '  # 설명',
      '- C#   # 요즘 쓰는 언어',
      '나머지: 최근에 쓴 언어',
      '  - Dart',
    ]
    expect(parseSettings(text.join('\n'))).toEqual({
      farm: '켜기',
      max: '8',
      pigs: ['Kotlin', 'C#'],
      rest: '최근에 쓴 언어',
    })
  })

  it.each([
    ['Kotlin', ['Kotlin']],
    ['Kotlin, "C#",, Go', ['Kotlin', 'C#', 'Go']],
    ['[Kotlin, Go] # 설명', ['Kotlin', 'Go']],
    ['[]', undefined],
  ])('한 줄로 적은 돼지 %s', (value, expected) => {
    expect(parseSettings(`돼지: ${value}`).pigs).toEqual(expected)
  })
})

describe('설정 쓰기', () => {
  it('정해진 순서로 적고, 안 적은 값은 뺀다', () => {
    expect(
      formatSettings({
        pigs: ['유령 돼지', 'C# 돼지'],
        rest: '비워두기',
        max: '2',
        farm: '켜기',
        card: '끄기',
        name: '황금 # 돼지',
      }),
    ).toBe(
      '이름: "황금 # 돼지"\n카드: 끄기\n농장: 켜기\n최대: 2\n나머지: 비워두기\n돼지:\n  - 유령 돼지\n  - C# 돼지\n',
    )
    expect(formatSettings({ intro: '가\n나' })).toBe('한 줄 소개: 가 나\n')
  })

  it('쓴 것을 다시 읽으면 같은 설정이다', () => {
    const word = fc
      .array(fc.constantFrom('돼지', 'a', ' ', '#', '"', "'", ':', '-', ','), {
        minLength: 1,
        maxLength: 8,
      })
      .map((parts) => parts.join('').replace(/\s+/g, ' ').trim())
      // 두 따옴표와 설명 표시가 섞이면 이 형식으로는 적을 수 없다.
      .filter((text) => text !== '' && !(/["']/.test(text) && text.includes('#')))
    const settings = fc.record(
      {
        pig: word,
        name: word,
        intro: word,
        card: word,
        farm: word,
        background: word,
        width: word,
        height: word,
        max: word,
        rest: word,
        pigs: fc.array(word, { minLength: 1, maxLength: 4 }),
      },
      { requiredKeys: [] },
    )
    fc.assert(
      fc.property(settings, (value) => {
        expect(parseSettings(formatSettings(value as Settings))).toEqual(value)
      }),
    )
  })
})
