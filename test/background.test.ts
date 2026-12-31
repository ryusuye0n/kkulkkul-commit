import { describe, expect, it, vi } from 'vitest'
import { BACKGROUNDS, readBackground } from '../src/farm-scenery.ts'

describe('농장 배경 고르기', () => {
  it.each([...BACKGROUNDS])('%s을 고른다', (season) => {
    const warn = vi.fn()
    expect(readBackground(season, warn)).toBe(season)
    expect(warn).not.toHaveBeenCalled()
  })

  it('안 적거나 날짜라고 적으면 날짜를 따른다', () => {
    const warn = vi.fn()
    expect(readBackground(undefined, warn)).toBeUndefined()
    expect(readBackground('날짜', warn)).toBeUndefined()
    expect(warn).not.toHaveBeenCalled()
  })

  it('모르는 배경은 알리고 날짜를 따른다', () => {
    const warn = vi.fn()
    expect(readBackground('장마', warn)).toBeUndefined()
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      '배경은 봄, 여름, 가을, 겨울, 없음, 날짜 중에서 적는다: 장마',
    )
  })
})
