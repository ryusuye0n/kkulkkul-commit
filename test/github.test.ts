import { describe, expect, it, vi } from 'vitest'
import { createClient } from '../src/github.ts'

const ok = (body: unknown) => new Response(JSON.stringify(body))

function setup(...responses: (Response | Error)[]) {
  const fetch = vi.fn(async (_url: unknown, _init?: RequestInit) => {
    const next = responses.shift()
    if (!next || next instanceof Error) throw next ?? new Error('응답이 더 없다')
    return next
  })
  const wait = vi.fn(async (_milliseconds: number) => {})
  return { fetch, wait, query: createClient({ token: 'test-token', fetch, wait }) }
}

describe('GitHub 요청', () => {
  it('서버 오류와 연결 오류는 다시 시도한다', async () => {
    const { query, fetch } = setup(
      new Response('', { status: 502 }),
      new Error('연결 끊김'),
      ok({ data: { value: 1 } }),
    )
    await expect(query('q', {})).resolves.toEqual({ value: 1 })
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  it('요청 제한에 걸리면 알려 준 시간만큼 기다린다', async () => {
    const limited = new Response('', { status: 403, headers: { 'retry-after': '7' } })
    const { query, wait } = setup(limited, ok({ data: { value: 1 } }))
    await query('q', {})
    expect(wait.mock.calls).toEqual([[7000], [1000]])
  })

  it('다시 시도할 때마다 두 배씩 더 기다린다', async () => {
    const { query, wait } = setup()
    await expect(query('q', {})).rejects.toThrow('연결하지 못했다 (응답이 더 없다)')
    expect(wait.mock.calls).toEqual([[1000], [2000], [4000]])
  })

  it('기다리라는 시간이 너무 길면 1분만 기다린다', async () => {
    const limited = new Response('', { status: 429, headers: { 'retry-after': '9999' } })
    const { query, wait } = setup(limited, ok({ data: { value: 1 } }))
    await query('q', {})
    expect(wait).toHaveBeenCalledWith(60_000)
  })

  it('시간을 알려 주지 않은 429도 다시 시도하지만, 권한 문제인 403은 바로 실패한다', async () => {
    const limited = setup(new Response('', { status: 429 }), ok({ data: { value: 1 } }))
    await expect(limited.query('q', {})).resolves.toEqual({ value: 1 })
    expect(limited.wait.mock.calls).toEqual([[1000]])
    const forbidden = setup(new Response('', { status: 403 }))
    await expect(forbidden.query('q', {})).rejects.toThrow('HTTP 403')
    expect(forbidden.fetch).toHaveBeenCalledOnce()
  })

  it('토큰과 질문을 GraphQL 주소로 보낸다', async () => {
    const { query, fetch } = setup(ok({ data: { value: 1 } }))
    await query('query Q', { login: 'me' })
    const [url, init] = fetch.mock.calls[0] ?? []
    expect(url).toBe('https://api.github.com/graphql')
    expect(init).toMatchObject({
      method: 'POST',
      headers: {
        Authorization: 'Bearer test-token',
        'Content-Type': 'application/json',
        'User-Agent': 'kkulkkul-commit',
      },
      body: JSON.stringify({ query: 'query Q', variables: { login: 'me' } }),
    })
  })

  it('wait를 주지 않으면 실제 시간만큼 기다린다', async () => {
    vi.useFakeTimers()
    try {
      const { fetch } = setup(new Response('', { status: 502 }), ok({ data: { value: 1 } }))
      const result = createClient({ token: 't', fetch })('q', {})
      await vi.advanceTimersByTimeAsync(999)
      expect(fetch).toHaveBeenCalledTimes(1)
      await vi.advanceTimersByTimeAsync(1)
      await expect(result).resolves.toEqual({ value: 1 })
    } finally {
      vi.useRealTimers()
    }
  })

  it.each([
    [401, 1, '토큰'],
    [404, 1, 'HTTP 404'],
    [500, 4, 'HTTP 500'],
  ])('HTTP %i는 %i번 시도하고 실패한다', async (status, times, message) => {
    const { query, fetch } = setup(...Array.from({ length: 4 }, () => new Response('', { status })))
    await expect(query('q', {})).rejects.toThrow(message)
    expect(fetch).toHaveBeenCalledTimes(times)
  })

  it('일부만 온 응답은 쓰지 않는다', async () => {
    const { query } = setup(
      ok({ data: { value: 1 }, errors: [{ message: '하나' }, { message: '둘' }] }),
    )
    await expect(query('q', {})).rejects.toThrow('하나, 둘')
  })

  it('빈 응답도 오류로 알려 준다', async () => {
    const { query } = setup(ok({}))
    await expect(query('q', {})).rejects.toThrow('빈 응답')
  })

  it('응답에 오류가 있으면 그 내용을 알려 준다', async () => {
    const { query } = setup(ok({ data: null, errors: [{ message: '없는 필드' }] }))
    await expect(query('q', {})).rejects.toThrow('없는 필드')
  })
})
