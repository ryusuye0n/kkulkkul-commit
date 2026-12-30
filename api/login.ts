// GitHub 로그인 코드를 토큰으로 바꿔 준다. 비밀 키를 사이트에 둘 수 없어서 Vercel 함수가 맡는다.
// 토큰은 저장하거나 기록하지 않고 그대로 돌려준다.

const headers = { 'cache-control': 'no-store' }

const isCode = (value: unknown): value is string =>
  typeof value === 'string' && /^[\w-]{1,200}$/.test(value)

/** 다른 사이트가 이 서버로 로그인을 시도하지 못하게 한다. */
const isSameSite = (request: Request) =>
  request.headers.get('origin') === `https://${request.headers.get('host')}`

async function exchange(request: Request): Promise<string | undefined> {
  const { code, verifier } = (await request.json()) as Record<string, unknown>
  if (!isCode(code) || !isCode(verifier)) return undefined
  const response = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify({
      client_id: process.env.VITE_GITHUB_CLIENT_ID,
      client_secret: process.env.GITHUB_CLIENT_SECRET,
      code,
      code_verifier: verifier,
    }),
  })
  const { access_token: token } = (await response.json()) as Record<string, unknown>
  return typeof token === 'string' ? token : undefined
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameSite(request)) return new Response(null, { status: 403, headers })
  const token = await exchange(request).catch(() => undefined)
  return token
    ? Response.json({ token }, { headers })
    : Response.json({ error: '로그인하지 못했다' }, { status: 400, headers })
}
