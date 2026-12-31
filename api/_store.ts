// 이용 통계를 담는 Upstash Redis. 날짜는 한국 시간이다.

export const EVENTS = ['visit', 'open', 'try', 'install', 'save', 'copy'] as const
export type Event = (typeof EVENTS)[number]

export type Command = (string | number)[]

/** 한국 시간으로 며칠 전의 날짜 */
export const dayBefore = (days: number) =>
  new Date(Date.now() + 9 * 3_600_000 - days * 86_400_000).toISOString().slice(0, 10)

export const peopleKey = (day: string, event: Event) => `stats:${day}:${event}:people`
export const countKey = (day: string, event: Event) => `stats:${day}:${event}:count`

export function readStore() {
  const { KV_REST_API_URL: url, KV_REST_API_TOKEN: token } = process.env
  return url && token ? { url, token } : undefined
}

export async function run(
  { url, token }: { url: string; token: string },
  commands: Command[],
): Promise<unknown[]> {
  const response = await fetch(`${url}/pipeline`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(commands),
  })
  if (!response.ok) throw new Error(`저장소가 ${response.status}로 답했다`)
  return ((await response.json()) as { result?: unknown }[]).map(({ result }) => result)
}
