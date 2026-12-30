// 비밀 키가 필요한 GitHub 로그인 교환. 밑줄로 시작하는 파일은 Vercel이 주소로 열지 않는다.

const isCode = (value: unknown): value is string =>
  typeof value === 'string' && /^[\w-]{1,200}$/.test(value)

/** 다른 사이트에서 보낸 요청이 아닌지 */
export const isSameSite = (request: Request): boolean =>
  request.headers.get('origin') === `https://${request.headers.get('host')}`

/** 사이트에서 막 로그인하고 받은 코드를 토큰으로 바꾼다. 실패하면 undefined다. */
export async function exchangeCode(request: Request): Promise<string | undefined> {
  try {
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
  } catch {
    return undefined
  }
}
