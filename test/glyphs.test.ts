import { describe, expect, it } from 'vitest'
import { measureText, type TextOptions, textToSvg } from '../src/glyphs.ts'
import { PIGS } from '../src/pigs.ts'

const FONTS = ['do-hyeon', 'plex-sans-kr'] as const
const draw = (text: string, options: Partial<TextOptions> = {}) =>
  textToSvg(text, { x: 0, y: 0, font: 'do-hyeon', size: 44, color: '#000', ...options })
const placeOf = (svg: string) => /translate\(([^)]+)\)/.exec(svg)?.[1]
const outlineOf = (svg: string) => / d="([^"]+)"/.exec(svg)?.[1]

describe('글씨', () => {
  it.each(FONTS)('%s로 돼지 정보를 모두 쓸 수 있다', (font) => {
    const used = new Set(PIGS.flatMap((pig) => [...pig.name, ...pig.goal, ...pig.weakness]))
    for (const char of used) expect(measureText(char, font, 20), char).toBeGreaterThan(0)
  })

  // 너비와 밑선은 Figma 시안에서 잰 값이다.
  it.each([
    ['84', 'do-hyeon', 78, 86, 72],
    ['새벽형', 'do-hyeon', 26, 60, 24],
    ['18/66', 'do-hyeon', 24, 58, 22],
    ['돼지 농장주', 'do-hyeon', 44, 183, 41],
    ['도감', 'plex-sans-kr', 16, 29, 17],
    ['커밋으로 돼지 키우는 중', 'plex-sans-kr', 17, 164, 19],
  ] as const)('%s의 너비와 높이가 Figma와 같다', (text, font, size, width, baseline) => {
    expect(Math.ceil(measureText(text, font, size))).toBe(width)
    expect(placeOf(draw(text, { font, size, y: 100, x: 50 }))).toBe(`50 ${100 + baseline}`)
  })

  it('가운데와 오른쪽 맞춤은 글자 너비만큼 옮긴다', () => {
    expect(placeOf(draw('돼지 농장주', { x: 240, align: 'center' }))).toBe('148.5 41')
    const width = measureText('돼지', 'do-hyeon', 44)
    const left = Math.round((100 - width) * 100) / 100
    expect(placeOf(draw('돼지', { x: 100, align: 'right' }))).toBe(`${left} 41`)
  })

  it('영어는 글자 짝에 맞춰 자간을 좁힌다', () => {
    const width = (text: string) => measureText(text, 'plex-sans-kr', 100)
    expect(width('AV')).toBeLessThan(width('A') + width('V'))
    expect(width('돼지')).toBeCloseTo(width('돼') + width('지'))
  })

  it('이모지처럼 없는 글자는 건너뛴다', () => {
    expect(draw('돼🐷지')).toBe(draw('돼지'))
    expect(draw('🐷')).toBe('')
    expect(draw('   ')).toBe('')
  })

  it('Do Hyeon에 없는 글자는 Plex로 그린다', () => {
    expect(outlineOf(draw('뷀'))).toBe(outlineOf(draw('뷀', { font: 'plex-sans-kr' })))
    expect(outlineOf(draw('돼'))).not.toBe(outlineOf(draw('돼', { font: 'plex-sans-kr' })))
  })

  it('풀어 쓴 한글도 합쳐서 그린다', () => {
    expect(draw('돼지'.normalize('NFD'))).toBe(draw('돼지'))
  })
})
