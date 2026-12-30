// GitHub 로그인 코드를 토큰으로 바꿔 준다. 비밀 키를 사이트에 둘 수 없어서 Cloudflare Worker가 맡는다.
// 토큰은 저장하거나 기록하지 않고 그대로 돌려준다.

export interface Env {
  /** 요청을 받아 줄 사이트. 예: https://ryusuye0n.github.io */
  SITE_ORIGIN: string
  GITHUB_CLIENT_ID: string
  GITHUB_CLIENT_SECRET: string
}

const isCode = (value: unknown): value is string =>
  typeof value === 'string' && /^[\w-]{1,200}$/.test(value)

async function exchange(request: Request, env: Env): Promise<string | undefined> {
  const { code, verifier } = (await request.json()) as Record<string, unknown>
  if (!isCode(code) || !isCode(verifier)) return undefined
  const response = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
      code_verifier: verifier,
    }),
  })
  const { access_token: token } = (await response.json()) as Record<string, unknown>
  return typeof token === 'string' ? token : undefined
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.headers.get('origin') !== env.SITE_ORIGIN) {
      return new Response(null, { status: 403 })
    }
    const headers = {
      'access-control-allow-origin': env.SITE_ORIGIN,
      'access-control-allow-headers': 'content-type',
      'access-control-allow-methods': 'POST',
      'cache-control': 'no-store',
      vary: 'origin',
    }
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    if (request.method !== 'POST') return new Response(null, { status: 405, headers })
    const token = await exchange(request, env).catch(() => undefined)
    return token
      ? Response.json({ token }, { headers })
      : Response.json({ error: '로그인하지 못했다' }, { status: 400, headers })
  },
}
