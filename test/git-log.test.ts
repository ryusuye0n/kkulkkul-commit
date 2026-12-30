import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { gitEnvironment, type LoggedCommit, readLog } from '../src/git-log.ts'

let folder: string
let log: LoggedCommit[]

function git(...args: string[]): string {
  const identity = ['-c', 'user.name=테스터', '-c', 'user.email=t@example.com']
  return execFileSync('git', [...identity, ...args], {
    cwd: folder,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  })
}

function commit(title: string, files: Record<string, string>): void {
  for (const [name, content] of Object.entries(files)) writeFileSync(join(folder, name), content)
  git('add', '-A')
  git('commit', '-m', title)
}

beforeAll(async () => {
  folder = mkdtempSync(join(tmpdir(), 'kkulkkul-test-'))
  git('init', '-b', 'main')
  git('config', 'uploadpack.allowFilter', 'true')
  commit('시작', { 'a.ts': '1\n', '돼지.md': '꿀\n' })
  git('checkout', '-b', 'other')
  commit('다른 쪽', { 'a.ts': '2\n' })
  git('checkout', 'main')
  commit('이쪽', { 'a.ts': '3\n' })
  try {
    git('merge', 'other')
  } catch {
    // 충돌이 나는 것이 맞다.
  }
  commit('충돌 해결', { 'a.ts': '4\n' })
  git('checkout', '-b', 'clean')
  commit('새 파일', { 'b.py': '1\n' })
  git('checkout', 'main')
  git('merge', '--no-ff', '-m', '깨끗한 머지', 'clean')
  log = await readLog(pathToFileURL(folder).href)
}, 30_000)

afterAll(() => rmSync(folder, { recursive: true, force: true, maxRetries: 3 }))

describe('git 기록 읽기', () => {
  it('커밋마다 바뀐 파일을 읽고, 한글 이름도 그대로 읽는다', () => {
    expect(log).toHaveLength(6)
    expect(log.at(-1)?.files.sort()).toEqual(['a.ts', '돼지.md'])
    expect(log.at(-1)?.author).toBe('테스터')
  })

  it('충돌을 푼 머지에만 파일이 남는다', () => {
    expect(log.filter((entry) => entry.isMerge).map((entry) => entry.files)).toEqual([[], ['a.ts']])
  })

  it('성공해도 실패해도 임시 폴더를 남기지 않는다', async () => {
    const leftovers = () => readdirSync(tmpdir()).filter((name) => /^kkulkkul-(?!test-)/.test(name))
    const before = leftovers()
    await readLog(pathToFileURL(folder).href)
    await readLog(pathToFileURL(join(folder, '없음')).href).catch(() => {})
    expect(leftovers()).toEqual(before)
  })

  it('없는 레포는 오류를 낸다', async () => {
    await expect(readLog(pathToFileURL(join(folder, '없음')).href)).rejects.toThrow()
  })
})

describe('git 환경 변수', () => {
  it('토큰은 github.com 요청의 인증 헤더로만 넘긴다', () => {
    const env = gitEnvironment('test-token')
    expect(env).toMatchObject({
      GIT_TERMINAL_PROMPT: '0',
      GIT_CONFIG_COUNT: '1',
      GIT_CONFIG_KEY_0: 'http.https://github.com/.extraheader',
    })
    const basic = env.GIT_CONFIG_VALUE_0?.replace('AUTHORIZATION: basic ', '') ?? ''
    expect(Buffer.from(basic, 'base64').toString()).toBe('x-access-token:test-token')
  })

  it('토큰이 없으면 인증 헤더를 넣지 않고, 비밀번호도 묻지 않는다', () => {
    const env = gitEnvironment(undefined)
    expect(env).not.toHaveProperty('GIT_CONFIG_COUNT')
    expect(env.GIT_TERMINAL_PROMPT).toBe('0')
    expect(env.PATH ?? env.Path).toBeTruthy()
  })
})
