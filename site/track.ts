// 이용 통계에 무슨 일이 있었는지만 보낸다. 아이디나 고른 것은 보내지 않는다.
export type SiteEvent = 'visit' | 'open' | 'try' | 'save' | 'copy'

const sent = new Set<SiteEvent>()

/** 한 번 들어와서 같은 일을 여러 번 해도 한 번만 보낸다. */
export function track(event: SiteEvent) {
  if (sent.has(event)) return
  sent.add(event)
  navigator.sendBeacon('./api/stats', event)
}
