import { describe, expect, it, vi } from 'vitest'
import { readVisibility } from '../src/visibility.ts'

describe('카드와 농장 보이기', () => {
  it('안 적으면 카드만 보인다', () => {
    const warn = vi.fn()
    expect(readVisibility({}, warn)).toEqual({ card: true, farm: false })
    expect(warn).not.toHaveBeenCalled()
  })

  it.each([
    ['켜기', true],
    ['켬', true],
    ['ON', true],
    ['true', true],
    ['끄기', false],
    ['끔', false],
    ['off', false],
    ['False', false],
  ])('%s → %s', (text, expected) => {
    const warn = vi.fn()
    expect(readVisibility({ card: text, farm: text }, warn)).toEqual({
      card: expected,
      farm: expected,
    })
    expect(warn).not.toHaveBeenCalled()
  })

  it.each(['아마도', 'constructor'])('모르는 값(%s)은 알리고 기본값을 쓴다', (text) => {
    const warn = vi.fn()
    expect(readVisibility({ card: text, farm: text }, warn)).toEqual({ card: true, farm: false })
    expect(warn.mock.calls.flat()).toEqual([
      `카드 설정은 켜기나 끄기로 적는다: ${text}`,
      `농장은 켜기나 끄기로 적는다: ${text}`,
    ])
  })
})
