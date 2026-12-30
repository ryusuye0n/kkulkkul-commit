// 바뀐 파일이 있을 때만 커밋하고 올린다.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { AUTO_COMMIT_TITLE } from './commit-titles.ts'

const run = promisify(execFile)

const BOT = {
  name: 'github-actions[bot]',
  email: '41898282+github-actions[bot]@users.noreply.github.com',
}

/** paths 안에서 바뀐 것만 커밋한다. 올렸으면 true, 바뀐 것이 없으면 false다. */
export async function publish(folder: string, paths: readonly string[]): Promise<boolean> {
  const git = async (...args: string[]) => {
    const identity = ['-c', `user.name=${BOT.name}`, '-c', `user.email=${BOT.email}`]
    const { stdout } = await run('git', [...identity, ...args], { cwd: folder })
    return stdout
  }
  await git('add', '--', ...paths)
  const staged = await git('diff', '--cached', '--name-only', '--', ...paths)
  if (staged === '') return false
  await git('commit', '--quiet', '-m', AUTO_COMMIT_TITLE, '--', ...paths)
  try {
    await git('push', '--quiet')
  } catch {
    // 그리는 사이에 다른 커밋이 올라왔으면 그 뒤에 이어 붙여 한 번 더 올린다.
    await git('pull', '--quiet', '--rebase')
    await git('push', '--quiet')
  }
  return true
}
