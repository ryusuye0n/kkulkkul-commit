// GitHub 로그인 코드를 토큰으로 바꿔 준다. 비밀 키를 사이트에 둘 수 없어서 Vercel 함수가 맡는다.
// 토큰은 저장하거나 기록하지 않고 그대로 돌려준다.
import { exchangeCode, isSameSite } from './_github.ts'

const headers = { 'cache-control': 'no-store' }

export async function POST(request: Request): Promise<Response> {
  if (!isSameSite(request)) return new Response(null, { status: 403, headers })
  const token = await exchangeCode(request)
  return token
    ? Response.json({ token }, { headers })
    : Response.json({ error: '로그인하지 못했다' }, { status: 400, headers })
}
