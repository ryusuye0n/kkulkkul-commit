// GitHub으로 로그인하고 프로필 레포에 꿀꿀커밋을 설치하거나 pigs.yml을 저장한다. 토큰은 메모리에만 두어 창을 닫으면 사라진다.
import { SETTINGS_COMMIT_TITLE, SETUP_COMMIT_TITLE } from '../src/commit-titles.ts'
import { addMarks } from '../src/readme.ts'
import { type DexRecord, parseRecord, RECORD_FILE } from '../src/record.ts'
import { formatSettings, parseSettings, type Settings } from '../src/settings.ts'
import { WORKFLOW, WORKFLOW_FILE } from '../src/workflow.ts'

const API = 'https://api.github.com'
const SETTINGS_FILE = 'pigs.yml'

export type SaveProblem = '로그인' | '다른 사람' | '설치' | '레포' | 'README' | '충돌' | '오류'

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

function check(response: Response) {
  if (response.status === 401) throw new SaveError('로그인')
  if (!response.ok) throw new SaveError('오류')
}

async function readFile(token: string, login: string, path: string) {
  const response = await call(token, `/repos/${login}/${login}/contents/${path}`)
  if (response.status === 404) return undefined
  check(response)
  const { sha, content } = (await response.json()) as { sha: string; content: string }
  return { sha, text: decode(content) } satisfies StoredFile
}

interface NewFile {
  path: string
  text: string
  message: string
  /** 고칠 파일의 지금 sha. 새 파일이면 없다. */
  sha?: string
}

/** 읽은 뒤에 파일이 바뀌었으면 쓰지 않고 false를 돌려준다. */
async function writeFile(token: string, login: string, { path, text, message, sha }: NewFile) {
  const response = await call(token, `/repos/${login}/${login}/contents/${path}`, {
    method: 'PUT',
    body: JSON.stringify({ message, content: encode(text), sha }),
  })
  if (response.status === 409 || response.status === 422) return false
  // 앱을 프로필 레포에 설치하지 않으면 쓰기만 막힌다.
  if (response.status === 403 || response.status === 404) throw new SaveError('설치')
  check(response)
  return true
}

/** 로그인한 사람의 아이디 */
export async function readLogin(token: string): Promise<string> {
  const user = await call(token, '/user')
  check(user)
  return ((await user.json()) as { login: string }).login
}

async function checkOwner(token: string, login: string) {
  const me = await readLogin(token)
  if (me.toLowerCase() !== login.toLowerCase()) throw new SaveError('다른 사람')
}

/** 프로필에 보이는 README. 다른 이름이거나 너무 커서 내용을 못 받으면 건드리지 않는다. */
async function readProfile(token: string, login: string): Promise<StoredFile | undefined> {
  const response = await call(token, `/repos/${login}/${login}/readme`)
  if (response.status === 404) return undefined
  check(response)
  const { path, sha, content, encoding } = (await response.json()) as {
    path: string
    sha: string
    content: string
    encoding: string
  }
  if (path !== 'README.md' || encoding !== 'base64') throw new SaveError('README')
  return { sha, text: decode(content) }
}

/** README에 돼지 자리를 만들고 워크플로를 넣는다. 워크플로가 올라가면 저절로 실행된다. */
export async function setUpProfile(token: string, login: string): Promise<void> {
  await checkOwner(token, login)
  const response = await call(token, `/repos/${login}/${login}`)
  if (response.status === 404) throw new SaveError('레포')
  check(response)
  const { private: isPrivate } = (await response.json()) as { private: boolean }
  if (isPrivate) throw new SaveError('레포')

  const write = async (file: Omit<NewFile, 'message'>) => {
    const isWritten = await writeFile(token, login, { ...file, message: SETUP_COMMIT_TITLE })
    if (!isWritten) throw new SaveError('충돌')
  }
  const readme = await readProfile(token, login)
  const text = addMarks(readme?.text ?? '')
  // 실행될 때 돼지 자리가 이미 있어야 하므로 README가 먼저다.
  if (text !== readme?.text) await write({ path: 'README.md', text, sha: readme?.sha })
  if (!(await readFile(token, login, WORKFLOW_FILE))) {
    await write({ path: WORKFLOW_FILE, text: WORKFLOW })
  } else if (!(await readFile(token, login, SETTINGS_FILE))) {
    // 워크플로만 넣고 실행한 적이 없으면 설정 파일을 올려 실행되게 한다.
    await write({ path: SETTINGS_FILE, text: formatSettings({ card: '켜기' }) })
  }
}

/** 지금 pigs.yml의 설정을 change로 바꿔 저장하고, 저장된 설정을 돌려준다. */
export async function saveSettings(
  token: string,
  login: string,
  change: (latest: Settings) => Settings,
): Promise<Settings> {
  await checkOwner(token, login)
  // 읽고 쓰는 사이에 다른 커밋이 올라오면 한 번만 다시 한다.
  for (let attempt = 0; attempt < 2; attempt++) {
    const file = await readFile(token, login, SETTINGS_FILE)
    const latest = parseSettings(file?.text ?? '')
    const settings = change(latest)
    const text = formatSettings(settings)
    // 바뀐 것이 없으면 직접 적은 설명까지 그대로 둔다.
    if (file && formatSettings(latest) === text) return settings
    const next = { path: SETTINGS_FILE, text, message: SETTINGS_COMMIT_TITLE, sha: file?.sha }
    if (await writeFile(token, login, next)) return settings
  }
  throw new SaveError('충돌')
}

/** 본인 계정의 프로필 레포만 고른 채로 앱 설치 화면을 여는 주소 */
export async function findInstallUrl(token: string, app: string, login: string): Promise<string> {
  const response = await call(token, `/repos/${login}/${login}`)
  check(response)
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
