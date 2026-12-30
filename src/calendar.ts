// 날짜 계산. 하루의 기준은 사용자가 사는 곳의 자정이다.

export const DEFAULT_TIME_ZONE = 'Asia/Seoul'

export interface LocalTime {
  /** YYYY-MM-DD */
  day: string
  hour: number
  /** 0이 일요일 */
  weekday: number
}

export type Clock = (date: string | Date) => LocalTime

export function createClock(timeZone: string = DEFAULT_TIME_ZONE): Clock {
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone,
    calendar: 'gregory',
    numberingSystem: 'latn',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  })
  return (date) => {
    const parts = Object.fromEntries(
      format.formatToParts(new Date(date)).map(({ type, value }) => [type, value]),
    )
    const day = `${parts.year}-${parts.month}-${parts.day}`
    return { day, hour: Number(parts.hour), weekday: new Date(day).getUTCDay() }
  }
}

const DAY = 86_400_000

/** from에서 to까지 지난 날 수. to가 더 이르면 음수다. */
export function daysBetween(from: string, to: string): number {
  return (Date.parse(to) - Date.parse(from)) / DAY
}

export function addDays(day: string, count: number): string {
  return new Date(Date.parse(day) + count * DAY).toISOString().slice(0, 10)
}
