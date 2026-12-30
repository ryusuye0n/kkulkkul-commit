// 이용 통계에 무슨 일이 있었는지만 보낸다. 아이디나 고른 것은 보내지 않는다.
import { createClock } from '../src/calendar.ts'

export type SiteEvent = 'visit' | 'open' | 'try' | 'save' | 'copy'

// 아이디를 적거나 로그인하면 페이지가 새로 열려서, 이미 보낸 일을 이 탭에 적어 둔다.
const SENT = 'kkulkkul-sent'
let sent: string[] = []

/** 같은 탭에서 하루에 같은 일을 여러 번 해도 한 번만 보낸다. */
export function track(event: SiteEvent) {
  const mark = `${createClock()(new Date()).day} ${event}`
  try {
    sent = JSON.parse(sessionStorage.getItem(SENT) ?? '[]')
  } catch {
    // 저장을 막은 브라우저에서는 이 페이지에서 보낸 것만 기억한다.
  }
  if (sent.includes(mark)) return
  sent = [...sent, mark]
  try {
    sessionStorage.setItem(SENT, JSON.stringify(sent))
  } catch {}
  // sendBeacon은 Firefox에서 출처가 비어서 서버가 받지 않는다.
  fetch('./api/stats', { method: 'POST', body: event, keepalive: true }).catch(() => {})
}
