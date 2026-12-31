import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { POST } from '../api/stats.ts'
import { WORKFLOW } from '../src/workflow.ts'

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
  it.each(['visit', 'open', 'try', 'install', 'save', 'copy'])(
    '%s를 사람과 횟수로 센다',
    async (event) => {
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
    },
  )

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

describe('돼지를 데려가면 알리기', () => {
  const HOOK = 'https://discord.test/hook'
  const PROFILE = 'https://raw.githubusercontent.com/me/me/HEAD/.github/workflows/kkulkkul.yml'
  type Answer = () => Promise<Response>
  const answer = ({
    isNew = 1,
    hook = async () => new Response(null, { status: 204 }),
    profile = async () => new Response(WORKFLOW),
  }: {
    isNew?: number
    hook?: Answer
    profile?: Answer
  } = {}) =>
    fetcher.mockImplementation(async (url) => {
      if (url === HOOK) return hook()
      if (url === PROFILE) return profile()
      return Response.json([{ result: isNew }, { result: 3 }])
    })
  const notices = () =>
    fetcher.mock.calls
      .filter(([url]) => url === HOOK)
      .map(([, init]) => JSON.parse(String(init.body)) as unknown)
  const notice = (who: string) => ({
    content: `🐷 ${who} 돼지를 데려갔어요! 오늘 3번째예요.`,
    allowed_mentions: { parse: [] },
  })
  beforeEach(() => {
    vi.stubEnv('DISCORD_WEBHOOK_URL', HOOK)
  })

  it('아이디와 오늘 몇 번째인지 알리고, 아이디는 저장하지 않는다', async () => {
    answer()
    expect((await send('install me')).status).toBe(204)
    expect(notices()).toEqual([notice('[me](<https://github.com/me>)님이')])
    expect(fetcher.mock.lastCall?.[1]).toMatchObject({
      method: 'POST',
      headers: { 'content-type': 'application/json' },
    })
    const [url, init] = fetcher.mock.calls[0] ?? []
    expect(url).toBe('https://redis.test/pipeline')
    expect(String(init?.body)).not.toContain('"me"')
  })

  it.each([
    ['꿀꿀커밋이 없으면', async () => new Response(null, { status: 404 })],
    ['다른 워크플로면', async () => new Response('name: 다른 것')],
    ['확인하지 못하면', () => Promise.reject(new Error('끊김'))],
  ])('프로필에 %s 아이디를 빼고 알린다', async (_, profile) => {
    answer({ profile })
    await send('install me')
    expect(notices()).toEqual([notice('누군가')])
  })

  it.each(['install', 'install ../evil', 'install @everyone', `install ${'a'.repeat(40)}`])(
    '%s처럼 아이디가 아니면 찾아보지도 않는다',
    async (body) => {
      answer()
      await send(body)
      expect(notices()).toEqual([notice('누군가')])
      expect(fetcher).toHaveBeenCalledTimes(2)
    },
  )

  it('같은 사람이 또 보내거나 다른 일이면 알리지 않는다', async () => {
    answer({ isNew: 0 })
    await send('install me')
    answer()
    await send('save')
    expect(notices()).toEqual([])
  })

  it('웹후크 주소가 없으면 세기만 한다', async () => {
    vi.stubEnv('DISCORD_WEBHOOK_URL', '')
    answer()
    expect((await send('install me')).status).toBe(204)
    expect(fetcher).toHaveBeenCalledOnce()
  })

  it.each([
    ['거절하면', async () => new Response(null, { status: 404 }), '디스코드가 404로 답했다'],
    ['끊기면', () => Promise.reject(new Error(HOOK)), '디스코드에 알리지 못했다'],
  ])('디스코드가 %s 주소 없이 기록만 남긴다', async (_, hook, message) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    answer({ hook })
    expect((await send('install me')).status).toBe(204)
    expect(log.mock.calls).toEqual([[message]])
    log.mockRestore()
  })
})
