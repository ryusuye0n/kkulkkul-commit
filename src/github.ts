// GitHub GraphQL API를 부른다. 잠깐 생긴 오류는 기다렸다가 다시 시도한다.

export type Query = <T>(query: string, variables: Record<string, unknown>) => Promise<T>

export interface ClientOptions {
  token: string
  fetch?: typeof fetch
  wait?: (milliseconds: number) => Promise<void>
}

const ATTEMPTS = 4
const LONGEST_WAIT = 60_000

export function createClient({
  token,
  fetch: request = fetch,
  wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
}: ClientOptions): Query {
  return async <T>(query: string, variables: Record<string, unknown>): Promise<T> => {
    let reason = ''
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      if (attempt > 0) await wait(1000 * 2 ** (attempt - 1))
      let response: Response
      try {
        response = await request('https://api.github.com/graphql', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            'User-Agent': 'kkulkkul-commit',
          },
          body: JSON.stringify({ query, variables }),
          signal: AbortSignal.timeout(30_000),
        })
      } catch (error) {
        reason = error instanceof Error ? error.message : String(error)
        continue
      }
      if (response.status === 401) throw new Error('GitHub 토큰이 올바르지 않다')
      if (!response.ok) {
        reason = `HTTP ${response.status}`
        const retryAfter = Number(response.headers.get('retry-after'))
        const limited = response.status === 429 || (response.status === 403 && retryAfter > 0)
        if (!limited && response.status < 500) break
        if (retryAfter > 0) await wait(Math.min(retryAfter * 1000, LONGEST_WAIT))
        continue
      }
      const { data, errors } = (await response.json()) as {
        data?: T | null
        errors?: { message: string }[]
      }
      if (data && !errors?.length) return data
      throw new Error(`GitHub 응답 오류: ${errors?.map((e) => e.message).join(', ') ?? '빈 응답'}`)
    }
    throw new Error(`GitHub에 연결하지 못했다 (${reason})`)
  }
}
