import { describe, expect, it } from 'vitest'
import { findPig, PIGS } from '../src/pigs.ts'

describe('돼지 목록', () => {
  it('분류별 수가 시안과 같다', () => {
    const count = (kind: string) => PIGS.filter((pig) => pig.kind === kind).length
    expect(PIGS).toHaveLength(66)
    expect([count('습관'), count('언어'), count('방치'), count('희귀')]).toEqual([18, 40, 4, 4])
  })

  it('이름과 파일 이름이 겹치지 않고, 파일 이름은 주소에 쓸 수 있는 글자다', () => {
    expect(new Set(PIGS.map((pig) => pig.name)).size).toBe(66)
    expect(new Set(PIGS.map((pig) => pig.slug)).size).toBe(66)
    for (const pig of PIGS) expect(pig.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  })

  it.each([
    ['JavaScript', 700],
    ['Kotlin', 500],
    ['Rust', 300],
    ['Lua', 150],
    ['Zig', 50],
  ])('%s 돼지는 커밋 %i개가 필요하다', (language, need) => {
    expect(PIGS.find((pig) => pig.language === language)?.need).toBe(need)
  })

  it.each([
    ['Kotlin', 'kotlin'],
    ['kotlin 돼지', 'kotlin'],
    ['흑돼지', 'black'],
    ['C++', 'cpp'],
    ['wild-boar', 'wild-boar'],
  ])('%s(으)로 적어도 찾는다', (name, slug) => {
    expect(findPig(name)?.slug).toBe(slug)
  })

  it('없는 이름은 찾지 않는다', () => {
    expect(findPig('고양이')).toBeUndefined()
  })
})
