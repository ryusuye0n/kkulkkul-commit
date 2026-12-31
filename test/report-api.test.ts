import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { POST } from '../api/report.ts'

const SITE = 'https://site.test'
const OWNER = 204673419
type Answer = () => Response
const login = vi.fn<Answer>()
const user = vi.fn<Answer>()
const redis = vi.fn<(commands: string[][]) => Response>()
const fetcher = vi.fn(async (url: string, init: RequestInit) => {
  if (url === 'https://github.com/login/oauth/access_token') return login()
  if (url === 'https://api.github.com/user') return user()
  return redis(JSON.parse(String(init.body)))
})

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-30T14:59:59Z') })
  vi.stubGlobal('fetch', fetcher)
  vi.stubEnv('KV_REST_API_URL', 'https://redis.test')
  vi.stubEnv('KV_REST_API_TOKEN', 'token')
  login.mockImplementation(() => Response.json({ access_token: 'mine' }))
  user.mockImplementation(() => Response.json({ id: OWNER, login: 'me' }))
  redis.mockImplementation(([, ...people]) => {
    const counts = people.map((_, index) => (index === 179 ? null : String(index * 10)))
    return Response.json([{ result: counts }, ...people.map((_, result) => ({ result }))])
  })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

const look = ({ origin = SITE, body = '{"code":"a","verifier":"b"}' } = {}) =>
  POST(
    new Request(`${SITE}/api/report`, {
      method: 'POST',
      headers: { host: 'site.test', origin },
      body,
    }),
  )

describe('이용 통계 보기', () => {
  it('주인에게 최근 30일을 오늘부터 돌려준다', async () => {
    const response = await look()
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    const text = await response.text()
    expect(text).not.toContain('mine')
    const { days } = JSON.parse(text) as { days: Record<string, unknown>[] }
    expect(days).toHaveLength(30)
    expect(days[0]).toEqual({
      day: '2026-12-30',
      visit: { people: 0, count: 0 },
      open: { people: 1, count: 10 },
      try: { people: 2, count: 20 },
      install: { people: 3, count: 30 },
      save: { people: 4, count: 40 },
      copy: { people: 5, count: 50 },
    })
    expect(days[29]).toMatchObject({
      day: '2026-12-01',
      visit: { people: 174, count: 1740 },
      copy: { people: 179, count: 0 },
    })
    const [counts, first] = redis.mock.lastCall?.[0] ?? []
    expect(counts?.slice(0, 3)).toEqual([
      'MGET',
      'stats:2026-12-30:visit:count',
      'stats:2026-12-30:open:count',
    ])
    expect(first).toEqual(['PFCOUNT', 'stats:2026-12-30:visit:people'])
    expect(fetcher).toHaveBeenCalledWith('https://api.github.com/user', {
      headers: expect.objectContaining({ authorization: 'Bearer mine' }),
    })
  })

  it.each<[string, Answer]>([
    ['다른 계정', () => Response.json({ id: 1, login: 'ryusuye0n' })],
    ['글자로 된 번호', () => Response.json({ id: String(OWNER) })],
    ['번호 없음', () => Response.json({})],
    ['실패한 답', () => Response.json({ id: OWNER }, { status: 401 })],
    ['깨진 답', () => new Response('<html>')],
  ])('%s이면 저장소를 읽지도 않는다', async (_, answer) => {
    user.mockImplementation(answer)
    const response = await look()
    expect(response.status).toBe(403)
    expect(await response.text()).toBe('')
    expect(redis).not.toHaveBeenCalled()
  })

  it('로그인 코드가 틀리면 누구인지 묻지도 않는다', async () => {
    expect((await look({ body: '{}' })).status).toBe(401)
    login.mockImplementation(() => Response.json({ error: 'bad_verification_code' }))
    expect((await look()).status).toBe(401)
    expect(user).not.toHaveBeenCalled()
  })

  it('다른 사이트의 요청은 받지 않는다', async () => {
    expect((await look({ origin: 'https://evil.test' })).status).toBe(403)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('저장소가 없거나 실패하면 알린다', async () => {
    redis.mockImplementation(() => new Response(null, { status: 500 }))
    expect((await look()).status).toBe(502)
    vi.stubEnv('KV_REST_API_URL', '')
    expect((await look()).status).toBe(503)
  })
})
