import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import worker from '../worker/login.ts'

const env = {
  SITE_ORIGIN: 'https://site.test',
  GITHUB_CLIENT_ID: 'client',
  GITHUB_CLIENT_SECRET: 'secret',
}
const fetcher = vi.fn<(url: string, init: RequestInit) => Promise<Response>>()
beforeEach(() => vi.stubGlobal('fetch', fetcher))
afterEach(() => {
  vi.unstubAllGlobals()
  fetcher.mockReset()
})

const ask = (body: string | undefined, { method = 'POST', origin = env.SITE_ORIGIN } = {}) =>
  worker.fetch(new Request('https://login.test/', { method, headers: { origin }, body }), env)
const good = JSON.stringify({ code: 'a1-_', verifier: 'v' })

describe('로그인 서버', () => {
  it('코드를 토큰으로 바꿔 토큰만 돌려준다', async () => {
    fetcher.mockResolvedValue(Response.json({ access_token: 't', refresh_token: 'r' }))
    const response = await ask(good)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ token: 't' })
    expect(response.headers.get('access-control-allow-origin')).toBe(env.SITE_ORIGIN)
    expect(response.headers.get('cache-control')).toBe('no-store')
    const [url, init] = fetcher.mock.lastCall ?? []
    expect(url).toBe('https://github.com/login/oauth/access_token')
    expect(init).toMatchObject({
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json' },
    })
    expect(JSON.parse(String(init?.body))).toEqual({
      client_id: 'client',
      client_secret: 'secret',
      code: 'a1-_',
      code_verifier: 'v',
    })
  })

  it('다른 사이트의 요청은 받지 않는다', async () => {
    const response = await ask(good, { origin: 'https://evil.test' })
    expect(response.status).toBe(403)
    expect(response.headers.has('access-control-allow-origin')).toBe(false)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('브라우저의 사전 확인에 답하고, POST만 받는다', async () => {
    const response = await ask(undefined, { method: 'OPTIONS' })
    expect(response.status).toBe(204)
    expect(Object.fromEntries(response.headers)).toMatchObject({
      'access-control-allow-origin': env.SITE_ORIGIN,
      'access-control-allow-headers': 'content-type',
      'access-control-allow-methods': 'POST',
      vary: 'origin',
    })
    expect((await ask(undefined, { method: 'GET' })).status).toBe(405)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it.each([
    '',
    '{}',
    '{"code":"a"}',
    '{"code":"a b","verifier":"v"}',
    '{"code":1,"verifier":"v"}',
    `{"code":"${'a'.repeat(201)}","verifier":"v"}`,
  ])('이상한 요청(%s)은 GitHub에 보내지 않는다', async (body) => {
    expect((await ask(body)).status).toBe(400)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('GitHub이 거절하거나 끊기면 비밀 없이 실패만 알린다', async () => {
    fetcher.mockResolvedValueOnce(Response.json({ error: 'bad_verification_code' }))
    fetcher.mockRejectedValueOnce(new Error('secret'))
    for (let count = 0; count < 2; count++) {
      const response = await ask(good)
      expect(response.status).toBe(400)
      expect(await response.json()).toEqual({ error: '로그인하지 못했다' })
    }
  })
})
