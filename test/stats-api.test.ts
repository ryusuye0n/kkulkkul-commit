import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { POST } from '../api/stats.ts'

const SITE = 'https://site.test'
const fetcher = vi.fn<(url: string, init: RequestInit) => Promise<Response>>()
beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-30T14:59:59Z') })
  vi.stubGlobal('fetch', fetcher)
  vi.stubEnv('KV_REST_API_URL', 'https://redis.test')
  vi.stubEnv('KV_REST_API_TOKEN', 'token')
  fetcher.mockImplementation(async () => Response.json([]))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  fetcher.mockReset()
})

const send = (event: string, extra: Record<string, string> = {}) =>
  POST(
    new Request(`${SITE}/api/stats`, {
      method: 'POST',
      headers: {
        host: 'site.test',
        origin: SITE,
        'x-forwarded-for': '203.0.113.7',
        'user-agent': 'Chrome',
        ...extra,
      },
      body: event,
    }),
  )
const commands = () => JSON.parse(String(fetcher.mock.lastCall?.[1].body)) as (string | number)[][]
/** 보낸 사람을 가리키는 익명 값 */
const person = async (extra?: Record<string, string>) => {
  await send('visit', extra)
  return commands()[0]?.[2]
}

describe('이용 통계 세기', () => {
  it.each(['visit', 'open', 'try', 'save', 'copy'])('%s를 사람과 횟수로 센다', async (event) => {
    expect((await send(event)).status).toBe(204)
    const [url, init] = fetcher.mock.lastCall ?? []
    expect(url).toBe('https://redis.test/pipeline')
    expect(init).toMatchObject({
      method: 'POST',
      headers: { authorization: 'Bearer token', 'content-type': 'application/json' },
    })
    const key = `stats:2026-12-30:${event}`
    expect(commands()).toEqual([
      ['PFADD', `${key}:people`, expect.stringMatching(/^[\w-]{43}$/)],
      ['INCR', `${key}:count`],
      ['EXPIRE', `${key}:people`, 34_560_000],
      ['EXPIRE', `${key}:count`, 34_560_000],
    ])
  })

  it('같은 날 같은 사람만 같은 값이고, IP와 브라우저 이름은 보내지 않는다', async () => {
    const me = await person()
    expect(String(fetcher.mock.lastCall?.[1].body)).not.toMatch(/203\.0\.113\.7|Chrome/)
    expect(await person()).toBe(me)
    expect(await person({ 'x-forwarded-for': '203.0.113.7, 10.0.0.1' })).toBe(me)
    expect(await person({ 'x-forwarded-for': '203.0.113.8' })).not.toBe(me)
    expect(await person({ 'user-agent': 'Safari' })).not.toBe(me)
    vi.stubEnv('KV_REST_API_TOKEN', 'other')
    expect(await person()).not.toBe(me)
    vi.stubEnv('KV_REST_API_TOKEN', 'token')
    // 한국 시간으로 자정이 지나면 날짜와 값이 바뀐다.
    vi.setSystemTime(new Date('2026-12-30T15:00:00Z'))
    expect(await person()).not.toBe(me)
    expect(commands()[1]).toEqual(['INCR', 'stats:2026-12-31:visit:count'])
  })

  it('IP나 브라우저 이름이 없어도 센다', async () => {
    const request = new Request(SITE, {
      method: 'POST',
      headers: { host: 'site.test', origin: SITE },
      body: 'visit',
    })
    expect((await POST(request)).status).toBe(204)
    expect(fetcher).toHaveBeenCalledOnce()
  })

  it.each([
    ['다른 사이트', 'visit', { origin: 'https://evil.test' }, 403],
    ['모르는 일', 'visits', {}, 400],
    ['빈 내용', '', {}, 400],
    ['검색 로봇', 'visit', { 'user-agent': 'Googlebot/2.1' }, 204],
  ])('%s은 세지 않는다', async (_, event, extra, status) => {
    expect((await send(event, extra as Record<string, string>)).status).toBe(status)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it.each(['KV_REST_API_URL', 'KV_REST_API_TOKEN'])('%s이 없으면 조용히 넘어간다', async (name) => {
    vi.stubEnv(name, '')
    expect((await send('visit')).status).toBe(204)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('저장소가 실패하면 알린다', async () => {
    fetcher.mockResolvedValueOnce(new Response(null, { status: 500 }))
    expect((await send('visit')).status).toBe(502)
    fetcher.mockRejectedValueOnce(new Error('끊김'))
    expect((await send('visit')).status).toBe(502)
  })
})
