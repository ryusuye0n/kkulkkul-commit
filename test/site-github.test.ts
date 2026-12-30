import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  findInstallUrl,
  finishLogin,
  SaveError,
  saveSettings,
  startLogin,
  waitForRecord,
} from '../site/github.ts'
import { formatRecord } from '../src/record.ts'
import { dexRecord } from './fixtures.ts'

type Reply = [status: number, body?: unknown]
const fetcher = vi.fn<(url: string, init: RequestInit) => Promise<Response>>()
beforeEach(() => vi.stubGlobal('fetch', fetcher))
afterEach(() => {
  vi.unstubAllGlobals()
  fetcher.mockReset()
})
/** 부른 순서대로 답한다. */
const answer = (...replies: Reply[]) => {
  for (const [status, body = {}] of replies) {
    fetcher.mockResolvedValueOnce(Response.json(body, { status }))
  }
}
const base64 = (text: string) => Buffer.from(text).toString('base64')
/** GitHub처럼 60자마다 줄을 바꾼다. */
const file = (text: string): Reply => [
  200,
  { sha: 'abc', content: base64(text).replace(/.{60}/g, '$&\n') },
]
const me: Reply = [200, { login: 'Me' }]
const calls = () =>
  fetcher.mock.calls.map(([url, { method = 'GET' }]) => `${method} ${url.split('.com')[1]}`)
const problem = (name: string) => expect.objectContaining({ problem: name })

describe('GitHub 로그인', () => {
  it('확인 값의 해시만 보내고, 부를 때마다 새로 만든다', async () => {
    const first = await startLogin('client', 'me', 'https://site.test/dex/')
    const second = await startLogin('client', 'me', 'https://site.test/dex/')
    const url = new URL(first.url)
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(first.verifier))
    expect(url.origin + url.pathname).toBe('https://github.com/login/oauth/authorize')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: 'client',
      login: 'me',
      redirect_uri: 'https://site.test/dex/',
      state: first.state,
      code_challenge: Buffer.from(hash).toString('base64url'),
      code_challenge_method: 'S256',
    })
    expect(first.verifier).toMatch(/^[\w-]{43}$/)
    expect(first.url).not.toContain(first.verifier)
    expect(new Set([first.state, first.verifier, second.state, second.verifier]).size).toBe(4)
  })

  it('로그인 서버에서 토큰을 받는다', async () => {
    answer([200, { token: 't' }])
    expect(await finishLogin('https://login.test', 'code', 'verifier')).toBe('t')
    expect(fetcher).toHaveBeenCalledExactlyOnceWith('https://login.test', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"code":"code","verifier":"verifier"}',
    })
  })

  it.each<Reply>([[400, { token: 't' }], [200, { token: 1 }], [200]])(
    '토큰이 없으면(%s, %o) 다시 로그인하게 한다',
    async (...reply) => {
      answer(reply)
      await expect(finishLogin('https://login.test', 'a', 'b')).rejects.toThrow(
        new SaveError('로그인'),
      )
    },
  )
})

describe('설정 저장', () => {
  const save = (name: string) => saveSettings('token', 'me', (latest) => ({ ...latest, name }))

  it('지금 파일을 읽고 그 위에 덮어쓴다', async () => {
    answer(me, file('이름: 옛날\n나머지: 비워두기\n'), [200])
    expect(await save('돼지')).toEqual({ name: '돼지', rest: '비워두기' })
    const path = '/repos/me/me/contents/pigs.yml'
    expect(calls()).toEqual(['GET /user', `GET ${path}`, `PUT ${path}`])
    for (const [, init] of fetcher.mock.calls) {
      expect(init).toMatchObject({
        cache: 'no-store',
        headers: { authorization: 'Bearer token', accept: 'application/vnd.github+json' },
      })
    }
    expect(JSON.parse(String(fetcher.mock.lastCall?.[1].body))).toEqual({
      message: 'chore: 꿀꿀커밋 설정 변경',
      content: base64('이름: 돼지\n나머지: 비워두기\n'),
      sha: 'abc',
    })
  })

  it('파일이 없으면 새로 만들고, 바뀐 설정이 없으면 직접 적은 설명을 지우지 않는다', async () => {
    answer(me, [404], [201])
    expect(await save('가')).toEqual({ name: '가' })
    expect(JSON.parse(String(fetcher.mock.lastCall?.[1].body))).not.toHaveProperty('sha')
    fetcher.mockClear()
    answer(me, file(`# 내 농장 설정 ${'설명'.repeat(30)}\n이름:   가\n`))
    expect(await save('가')).toEqual({ name: '가' })
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('다른 사람의 프로필에는 쓰지 않는다', async () => {
    answer([200, { login: 'other' }])
    await expect(save('가')).rejects.toEqual(problem('다른 사람'))
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it.each([409, 422])('그사이 바뀌었으면(%i) 새 내용 위에 한 번 더 해 본다', async (status) => {
    answer(me, file(''), [status], file('한 줄 소개: 나\n'), [200])
    expect(await save('다')).toEqual({ name: '다', intro: '나' })
    fetcher.mockClear()
    answer(me, file('가'), [status], file('나'), [status])
    await expect(save('다')).rejects.toEqual(problem('충돌'))
    expect(fetcher).toHaveBeenCalledTimes(5)
  })

  it.each<[string, Reply[]]>([
    ['로그인', [[401]]],
    ['오류', [[500]]],
    ['로그인', [me, [401]]],
    ['오류', [me, [500]]],
    ['로그인', [me, [404], [401]]],
    ['설치', [me, [404], [403]]],
    ['설치', [me, [404], [404]]],
    ['오류', [me, [404], [500]]],
  ])('%s 문제를 알린다: %j', async (name, replies) => {
    answer(...replies)
    await expect(save('가')).rejects.toEqual(problem(name))
    expect(fetcher).toHaveBeenCalledTimes(replies.length)
  })
})

describe('앱 설치 화면', () => {
  it('본인 계정의 프로필 레포만 고른 채로 연다', async () => {
    answer([200, { id: 22, owner: { id: 11 } }])
    expect(await findInstallUrl('token', 'pig-app', 'me')).toBe(
      'https://github.com/apps/pig-app/installations/new/permissions?suggested_target_id=11&repository_ids[]=22',
    )
    expect(calls()).toEqual(['GET /repos/me/me'])
  })

  it.each<[string, number]>([
    ['로그인', 401],
    ['오류', 404],
  ])('레포를 읽지 못하면 %s 문제를 알린다(%i)', async (name, status) => {
    answer([status])
    await expect(findInstallUrl('token', 'pig-app', 'me')).rejects.toEqual(problem(name))
  })
})

describe('반영 기다리기', () => {
  const pause = vi.fn(async () => {})
  beforeEach(() => pause.mockClear())
  const record = (name: string) => dexRecord({ settings: { name } })
  const isDone = ({ settings }: { settings: { name?: string } }) => settings.name === '새것'

  it('새 기록이 올라올 때까지 다시 읽고, 끊기거나 깨져도 이어 간다', async () => {
    fetcher.mockRejectedValueOnce(new TypeError('끊김'))
    answer([404], file('{'), file(formatRecord(record('옛것'))), file(formatRecord(record('새것'))))
    expect(await waitForRecord('token', 'me', { isDone, pause })).toEqual(record('새것'))
    expect(calls().at(-1)).toBe('GET /repos/me/me/contents/kkulkkul/dex.json')
    expect(pause).toHaveBeenCalledTimes(5)
  })

  it('정해진 만큼 기다려도 안 바뀌면 그만둔다', async () => {
    fetcher.mockImplementation(async () => Response.json({}, { status: 404 }))
    expect(await waitForRecord('token', 'me', { isDone, pause, tries: 3 })).toBeUndefined()
    expect(fetcher).toHaveBeenCalledTimes(3)
  })

  it('그만두게 하면 더 읽지 않는다', async () => {
    const turn = new AbortController()
    fetcher.mockImplementation(async () => {
      turn.abort()
      return Response.json({}, { status: 404 })
    })
    const options = { isDone, pause, signal: turn.signal }
    expect(await waitForRecord('token', 'me', options)).toBeUndefined()
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('기본으로 5초마다 36번 읽는다', async () => {
    vi.useFakeTimers()
    fetcher.mockImplementation(async () => Response.json({}, { status: 404 }))
    const result = waitForRecord('token', 'me', { isDone })
    await vi.advanceTimersByTimeAsync(4999)
    expect(fetcher).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(180_000)
    vi.useRealTimers()
    expect(await result).toBeUndefined()
    expect(fetcher).toHaveBeenCalledTimes(36)
  })
})
