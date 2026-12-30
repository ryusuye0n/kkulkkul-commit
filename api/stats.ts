// 사이트에서 하루에 몇 명이 무엇을 했는지 센다. IP와 GitHub 아이디는 저장하지 않는다.
// 사람 수는 Redis의 HyperLogLog로 세어서, 누가 썼는지 되돌려 알 수 없고 하루가 지나면 이어 볼 수도 없다.
import { createHmac } from 'node:crypto'
import { isSameSite } from './_github.ts'
import { countKey, dayBefore, EVENTS, peopleKey, readStore, run } from './_store.ts'

const KEEP_SECONDS = 400 * 24 * 60 * 60
const BOT = /bot|crawl|spider|preview/i
const headers = { 'cache-control': 'no-store' }

const empty = (status: number) => new Response(null, { status, headers })

/** 같은 날 같은 사람이면 같은 값이다. 날짜가 바뀌면 달라진다. */
function anonymize(request: Request, day: string, secret: string): string {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  const text = [day, ip, request.headers.get('user-agent')].join('|')
  return createHmac('sha256', secret).update(text).digest('base64url')
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameSite(request)) return empty(403)
  const text = await request.text()
  const event = EVENTS.find((name) => name === text)
  if (!event) return empty(400)
  const store = readStore()
  if (!store || BOT.test(request.headers.get('user-agent') ?? '')) return empty(204)
  const day = dayBefore(0)
  const people = peopleKey(day, event)
  const count = countKey(day, event)
  try {
    await run(store, [
      ['PFADD', people, anonymize(request, day, store.token)],
      ['INCR', count],
      ['EXPIRE', people, KEEP_SECONDS],
      ['EXPIRE', count, KEEP_SECONDS],
    ])
  } catch {
    return empty(502)
  }
  return empty(204)
}
