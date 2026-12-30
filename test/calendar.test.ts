import { describe, expect, it } from 'vitest'
import { addDays, createClock, daysBetween } from '../src/calendar.ts'

describe('날짜 계산', () => {
  it('기본은 한국 시간이고, 자정에 날이 바뀐다', () => {
    const clock = createClock()
    expect(clock('2026-01-01T14:59:59Z')).toEqual({ day: '2026-01-01', hour: 23, weekday: 4 })
    expect(clock('2026-01-01T15:00:00Z')).toEqual({ day: '2026-01-02', hour: 0, weekday: 5 })
  })

  it('다른 시간대를 고를 수 있다', () => {
    expect(createClock('America/New_York')('2026-01-01T03:00:00Z')).toEqual({
      day: '2025-12-31',
      hour: 22,
      weekday: 3,
    })
  })

  it('달과 해, 윤년을 넘겨도 날 수를 맞게 센다', () => {
    expect(daysBetween('2027-12-31', '2028-01-01')).toBe(1)
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2)
    expect(daysBetween('2026-01-02', '2026-01-01')).toBe(-1)
    expect(addDays('2028-02-28', 2)).toBe('2028-03-01')
  })
})
