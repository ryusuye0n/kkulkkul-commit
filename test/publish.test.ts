import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { AUTO_COMMIT_TITLE } from '../src/commit-titles.ts'
import { publish } from '../src/publish.ts'

let root = ''
const at = (name: string) => join(root, name)
const git = (folder: string, ...args: string[]) =>
  execFileSync('git', ['-c', 'user.name=me', '-c', 'user.email=me@example.com', ...args], {
    cwd: at(folder),
    encoding: 'utf8',
    stdio: 'pipe',
  }).trim()
const write = (folder: string, name: string, text: string) => {
  mkdirSync(join(at(folder), 'kkulkkul'), { recursive: true })
  writeFileSync(join(at(folder), name), text)
}
const pushed = () => git('remote.git', 'log', '--format=%s', 'main').split('\n')

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'publish-test-'))
  execFileSync('git', ['init', '--quiet', '--bare', '-b', 'main', at('remote.git')])
  execFileSync('git', ['clone', '--quiet', at('remote.git'), at('work')], { stdio: 'pipe' })
  git('work', 'switch', '--quiet', '-c', 'main')
  write('work', 'README.md', '안녕')
  git('work', 'add', '.')
  git('work', 'commit', '--quiet', '-m', '처음')
  git('work', 'push', '--quiet', '-u', 'origin', 'main')
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

describe('결과 올리기', () => {
  it('바뀐 결과를 봇 이름으로 커밋하고 올린다', async () => {
    write('work', 'kkulkkul/card.svg', '1')
    expect(await publish(at('work'), ['kkulkkul'])).toBe(true)
    expect(pushed()).toEqual([AUTO_COMMIT_TITLE, '처음'])
    const author = git('remote.git', 'log', '-1', '--format=%an <%ae>', 'main')
    expect(author).toBe(
      'github-actions[bot] <41898282+github-actions[bot]@users.noreply.github.com>',
    )
  })

  it('바뀐 것이 없으면 커밋하지 않는다', async () => {
    write('work', 'kkulkkul/card.svg', '1')
    await publish(at('work'), ['kkulkkul'])
    write('work', 'kkulkkul/card.svg', '1')
    expect(await publish(at('work'), ['kkulkkul'])).toBe(false)
    expect(pushed()).toHaveLength(2)
  })

  it('다른 파일은 바뀌어 있어도 커밋하지 않는다', async () => {
    write('work', 'README.md', '고치는 중')
    git('work', 'add', 'README.md')
    write('work', 'kkulkkul/card.svg', '1')
    await publish(at('work'), ['kkulkkul'])
    expect(git('remote.git', 'show', 'main:README.md')).toBe('안녕')
  })

  it('같이 고친 README도 한 커밋에 넣는다', async () => {
    write('work', 'README.md', '새 카드')
    write('work', 'kkulkkul/card.svg', '1')
    expect(await publish(at('work'), ['kkulkkul', 'README.md'])).toBe(true)
    expect(git('remote.git', 'show', 'main:README.md')).toBe('새 카드')
    expect(pushed()).toHaveLength(2)
  })

  it('그사이 다른 커밋이 올라왔으면 그 뒤에 이어 붙인다', async () => {
    execFileSync('git', ['clone', '--quiet', at('remote.git'), at('other')], { stdio: 'pipe' })
    write('other', 'README.md', '새 소개')
    git('other', 'commit', '--quiet', '-am', '소개 수정')
    git('other', 'push', '--quiet')

    write('work', 'kkulkkul/card.svg', '1')
    expect(await publish(at('work'), ['kkulkkul'])).toBe(true)
    expect(pushed()).toEqual([AUTO_COMMIT_TITLE, '소개 수정', '처음'])
  })

  it('올릴 수 없으면 실패를 알린다', async () => {
    git('work', 'remote', 'set-url', 'origin', at('없는 곳'))
    write('work', 'kkulkkul/card.svg', '1')
    await expect(publish(at('work'), ['kkulkkul'])).rejects.toThrow()
  })
})
