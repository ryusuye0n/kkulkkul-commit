// 커밋마다 어떤 파일을 바꿨는지 git 기록에서 읽는다.
// API로 물으면 커밋마다 요청이 하나씩 들어서, 파일 내용 없이 기록만 내려받아 한 번에 읽는다.
import { execFile } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)

export interface LoggedCommit {
  oid: string
  date: string
  author: string
  committer: string
  isMerge: boolean
  /** 머지 커밋에는 두 부모와 모두 다른 파일만 들어 있다. */
  files: string[]
}

const RECORD = '\x1e'
const FIELD = '\x1f'

export function parseLog(output: string): LoggedCommit[] {
  return output
    .split(RECORD)
    .filter((record) => record.trim() !== '')
    .map((record) => {
      const [header = '', ...files] = record.split('\n')
      const [oid = '', date = '', author = '', committer = '', parents = ''] = header.split(FIELD)
      return {
        oid,
        date,
        author,
        committer,
        isMerge: parents.trim().includes(' '),
        files: files.filter((file) => file !== ''),
      }
    })
}

export function gitEnvironment(token: string | undefined): NodeJS.ProcessEnv {
  const base = { ...process.env, GIT_TERMINAL_PROMPT: '0' }
  if (!token) return base
  // 토큰이 명령줄이나 git 설정 파일에 남지 않게 환경 변수로만 넘긴다.
  const basic = Buffer.from(`x-access-token:${token}`).toString('base64')
  return {
    ...base,
    GIT_CONFIG_COUNT: '1',
    GIT_CONFIG_KEY_0: 'http.https://github.com/.extraheader',
    GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${basic}`,
  }
}

export async function readLog(url: string, token?: string): Promise<LoggedCommit[]> {
  const folder = await mkdtemp(join(tmpdir(), 'kkulkkul-'))
  try {
    const env = gitEnvironment(token)
    await run(
      'git',
      [
        'clone',
        '--quiet',
        '--bare',
        '--filter=blob:none',
        '--single-branch',
        '--no-tags',
        '--',
        url,
        folder,
      ],
      { env, timeout: 180_000 },
    )
    const { stdout } = await run(
      'git',
      [
        '-c',
        'core.quotepath=off',
        'log',
        // 이름이 바뀐 파일을 찾으려면 파일 내용이 필요해서 끈다.
        '--no-renames',
        '-c',
        '--name-only',
        `--format=%x1e%H%x1f%aI%x1f%an%x1f%cn%x1f%P`,
      ],
      // 내용이 없는 파일을 하나씩 다시 받느라 느려지는 일을 막는다.
      {
        cwd: folder,
        env: { ...env, GIT_NO_LAZY_FETCH: '1' },
        timeout: 120_000,
        maxBuffer: 1 << 29,
      },
    )
    return parseLog(stdout)
  } finally {
    await rm(folder, { recursive: true, force: true, maxRetries: 3 })
  }
}
