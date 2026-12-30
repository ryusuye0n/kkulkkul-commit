import { describe, expect, it } from 'vitest'
import { measureText, textToSvg } from '../src/glyphs.ts'
import { PIGS } from '../src/pigs.ts'

describe('도트 글씨', () => {
  it.each([11, 14] as const)('Galmuri%i로 돼지 정보를 모두 쓸 수 있다', (size) => {
    const used = new Set(PIGS.flatMap((pig) => [...pig.name, ...pig.goal, ...pig.weakness]))
    for (const char of used) expect(measureText(char, size), char).toBeGreaterThan(0)
  })

  it('이모지처럼 없는 글자는 건너뛴다', () => {
    expect(measureText('돼지🐷', 11)).toBe(measureText('돼지', 11))
    expect(textToSvg('🐷', { x: 0, y: 0, size: 11, color: '#000' })).toBe('')
  })

  it('풀어 쓴 한글도 합쳐서 그린다', () => {
    expect(measureText('돼지'.normalize('NFD'), 11)).toBe(measureText('돼지', 11))
  })

  it('가운데와 오른쪽 맞춤은 글자 너비만큼 옮긴다', () => {
    const width = measureText('돼지', 11, 2)
    const at = (align: 'center' | 'right') =>
      textToSvg('돼지', { x: 100, y: 0, size: 11, color: '#000', scale: 2, align })
    expect(at('right')).toContain(`translate(${100 - width} 0)`)
    expect(at('center')).toContain(`translate(${Math.round(100 - width / 2)} 0)`)
  })
})
