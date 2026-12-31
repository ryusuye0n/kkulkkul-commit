// 누군가 사이트에서 돼지를 데려가면 사이트 주인의 디스코드로 알린다. 아이디는 저장하지 않는다.
import { WORKFLOW_FILE } from '../src/workflow.ts'

const TIMEOUT_MS = 3000

/** 아이디는 꾸며서 보낼 수 있으므로, 그 프로필에 꿀꿀커밋이 정말 있을 때만 믿는다. */
async function hasInstalled(login: string): Promise<boolean> {
  if (!/^[\w-]{1,39}$/.test(login)) return false
  try {
    const response = await fetch(
      `https://raw.githubusercontent.com/${login}/${login}/HEAD/${WORKFLOW_FILE}`,
      { signal: AbortSignal.timeout(TIMEOUT_MS) },
    )
    return response.ok && (await response.text()).includes('ryusuye0n/kkulkkul-commit')
  } catch {
    return false
  }
}

/** 웹후크 주소가 없으면 아무 일도 하지 않는다. 알림이 실패해도 사이트는 그대로 돌아간다. */
export async function notifyInstall(login: string, count: number): Promise<void> {
  const url = process.env.DISCORD_WEBHOOK_URL
  if (!url) return
  const isReal = await hasInstalled(login)
  const who = isReal ? `[${login}](<https://github.com/${login}>)님이` : '누군가'
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        content: `🐷 ${who} 돼지를 데려갔어요! 오늘 ${count}번째예요.`,
        allowed_mentions: { parse: [] },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    // 주소가 비밀이라 기록에는 상태만 남긴다.
    if (!response.ok) console.error(`디스코드가 ${response.status}로 답했다`)
  } catch {
    console.error('디스코드에 알리지 못했다')
  }
}
