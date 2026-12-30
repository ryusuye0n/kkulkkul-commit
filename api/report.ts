// 이용 통계를 사이트 주인에게만 돌려준다.
// 로그인 코드를 여기서 직접 확인해서, 다른 곳에서 받은 토큰이나 다른 계정으로는 볼 수 없다.
import { exchangeCode, isSameSite } from './_github.ts'
import { countKey, dayBefore, EVENTS, peopleKey, readStore, run } from './_store.ts'

/** 통계를 볼 수 있는 GitHub 계정의 번호. 아이디는 바뀔 수 있어서 번호로 확인한다. */
const OWNER_ID = 204673419
const DAYS_SHOWN = 30
const headers = { 'cache-control': 'no-store' }

const empty = (status: number) => new Response(null, { status, headers })

async function isOwner(token: string): Promise<boolean> {
  const response = await fetch('https://api.github.com/user', {
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${token}`,
      'user-agent': 'kkulkkul-commit',
    },
  })
  return response.ok && ((await response.json()) as { id?: unknown }).id === OWNER_ID
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameSite(request)) return empty(403)
  const token = await exchangeCode(request)
  if (!token) return empty(401)
  if (!(await isOwner(token).catch(() => false))) return empty(403)
  const store = readStore()
  if (!store) return empty(503)

  const days = Array.from({ length: DAYS_SHOWN }, (_, index) => dayBefore(index))
  const cells = days.flatMap((day) => EVENTS.map((event) => ({ day, event })))
  try {
    const [counts, ...people] = await run(store, [
      ['MGET', ...cells.map(({ day, event }) => countKey(day, event))],
      ...cells.map(({ day, event }) => ['PFCOUNT', peopleKey(day, event)]),
    ])
    const rows = days.map((day, row) => ({
      day,
      ...Object.fromEntries(
        EVENTS.map((event, column) => {
          const index = row * EVENTS.length + column
          const count = Number((counts as unknown[])[index] ?? 0)
          return [event, { people: Number(people[index] ?? 0), count }]
        }),
      ),
    }))
    return Response.json({ days: rows }, { headers })
  } catch {
    return empty(502)
  }
}
