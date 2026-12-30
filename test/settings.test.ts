import { describe, expect, it } from 'vitest'
import { parseSettings } from '../src/settings.ts'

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
      '돼지:',
      '  - Dart',
      '그냥 글',
    ]
    expect(parseSettings(text.join('\n'))).toEqual({})
    expect(parseSettings('')).toEqual({})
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
})
