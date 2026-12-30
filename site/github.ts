// GitHub으로 로그인하고 프로필 레포의 pigs.yml을 저장한다. 토큰은 메모리에만 두어 창을 닫으면 사라진다.
import { SETTINGS_COMMIT_TITLE } from '../src/commit-titles.ts'
import { type DexRecord, parseRecord, RECORD_FILE } from '../src/record.ts'
import { formatSettings, parseSettings, type Settings } from '../src/settings.ts'

const API = 'https://api.github.com'
const SETTINGS_FILE = 'pigs.yml'

export type SaveProblem = '로그인' | '다른 사람' | '설치' | '충돌' | '오류'

export class SaveError extends Error {
  readonly problem: SaveProblem
  constructor(problem: SaveProblem) {
    super(problem)
    this.problem = problem
  }
}

const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')

const random = () => toBase64Url(crypto.getRandomValues(new Uint8Array(32)))

export interface LoginRequest {
  url: string
  /** 돌아왔을 때 내가 시작한 로그인인지 확인하는 값 */
  state: string
  /** 코드를 가로채도 토큰으로 바꾸지 못하게 하는 값 */
  verifier: string
}

export async function startLogin(
  clientId: string,
  login: string,
  redirect: string,
): Promise<LoginRequest> {
  const state = random()
  const verifier = random()
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  const query = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirect,
    state,
    // 비어 있으면 GitHub이 지금 로그인한 계정을 쓴다.
    ...(login && { login }),
    code_challenge: toBase64Url(new Uint8Array(hash)),
    code_challenge_method: 'S256',
  })
  return { url: `https://github.com/login/oauth/authorize?${query}`, state, verifier }
}

/** 비밀 키가 필요한 교환만 로그인 서버가 대신한다. */
export async function finishLogin(server: string, code: string, verifier: string): Promise<string> {
  const response = await fetch(server, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code, verifier }),
  })
  const body: unknown = response.ok ? await response.json() : undefined
  const token = (body as { token?: unknown } | undefined)?.token
  if (typeof token !== 'string') throw new SaveError('로그인')
  return token
}

function call(token: string, path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${API}${path}`, {
    ...init,
    cache: 'no-store',
    headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${token}` },
  })
}

const encode = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text)))
const decode = (content: string) =>
  new TextDecoder().decode(
    Uint8Array.from(atob(content.replace(/\s/g, '')), (char) => char.charCodeAt(0)),
  )

interface StoredFile {
  sha: string
  text: string
}

async function readFile(token: string, login: string, path: string) {
  const response = await call(token, `/repos/${login}/${login}/contents/${path}`)
  if (response.status === 404) return undefined
  if (response.status === 401) throw new SaveError('로그인')
  if (!response.ok) throw new SaveError('오류')
  const { sha, content } = (await response.json()) as { sha: string; content: string }
  return { sha, text: decode(content) } satisfies StoredFile
}

/** 지금 pigs.yml의 설정을 change로 바꿔 저장하고, 저장된 설정을 돌려준다. */
export async function saveSettings(
  token: string,
  login: string,
  change: (latest: Settings) => Settings,
): Promise<Settings> {
  const user = await call(token, '/user')
  if (user.status === 401) throw new SaveError('로그인')
  if (!user.ok) throw new SaveError('오류')
  const { login: me } = (await user.json()) as { login: string }
  if (me.toLowerCase() !== login.toLowerCase()) throw new SaveError('다른 사람')

  // 읽고 쓰는 사이에 다른 커밋이 올라오면 한 번만 다시 한다.
  for (let attempt = 0; attempt < 2; attempt++) {
    const file = await readFile(token, login, SETTINGS_FILE)
    const latest = parseSettings(file?.text ?? '')
    const settings = change(latest)
    const text = formatSettings(settings)
    // 바뀐 것이 없으면 직접 적은 설명까지 그대로 둔다.
    if (file && formatSettings(latest) === text) return settings
    const response = await call(token, `/repos/${login}/${login}/contents/${SETTINGS_FILE}`, {
      method: 'PUT',
      body: JSON.stringify({
        message: SETTINGS_COMMIT_TITLE,
        content: encode(text),
        sha: file?.sha,
      }),
    })
    if (response.ok) return settings
    if (response.status === 401) throw new SaveError('로그인')
    // 앱을 프로필 레포에 설치하지 않으면 쓰기만 막힌다.
    if (response.status === 403 || response.status === 404) throw new SaveError('설치')
    if (response.status !== 409 && response.status !== 422) throw new SaveError('오류')
  }
  throw new SaveError('충돌')
}

/** 본인 계정의 프로필 레포만 고른 채로 앱 설치 화면을 여는 주소 */
export async function findInstallUrl(token: string, app: string, login: string): Promise<string> {
  const response = await call(token, `/repos/${login}/${login}`)
  if (response.status === 401) throw new SaveError('로그인')
  if (!response.ok) throw new SaveError('오류')
  const { id, owner } = (await response.json()) as { id: number; owner: { id: number } }
  return `https://github.com/apps/${app}/installations/new/permissions?suggested_target_id=${owner.id}&repository_ids[]=${id}`
}

export interface WaitOptions {
  isDone: (record: DexRecord) => boolean
  /** 그만 기다리게 한다. */
  signal?: AbortSignal
  tries?: number
  pause?: () => Promise<void>
}

const pauseFiveSeconds = () => new Promise<void>((resolve) => setTimeout(resolve, 5000))

/** Action이 새로 그린 기록이 올라올 때까지 기다린다. 끝내 안 올라오면 undefined다. */
export async function waitForRecord(
  token: string,
  login: string,
  { isDone, signal, tries = 36, pause = pauseFiveSeconds }: WaitOptions,
): Promise<DexRecord | undefined> {
  for (let attempt = 0; attempt < tries; attempt++) {
    await pause()
    if (signal?.aborted) return undefined
    try {
      const file = await readFile(token, login, `kkulkkul/${RECORD_FILE}`)
      const record = file && parseRecord(file.text)
      if (record && isDone(record)) return record
    } catch {
      // 잠깐 끊긴 것이면 다음 번에 다시 읽는다.
    }
  }
  return undefined
}
