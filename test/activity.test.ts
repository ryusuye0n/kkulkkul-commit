import { describe, expect, it, vi } from 'vitest'
import { collectActivity, mapLimited } from '../src/activity.ts'
import {
  AUTO_COMMIT_TITLE,
  SETTINGS_COMMIT_TITLE,
  SETUP_COMMIT_TITLE,
} from '../src/commit-titles.ts'
import type { LoggedCommit } from '../src/git-log.ts'
import type { Query } from '../src/github.ts'

const page = (nodes: unknown[], endCursor: string | null = null) => ({
  pageInfo: { hasNextPage: endCursor !== null, endCursor },
  nodes,
})
const repository = (nameWithOwner: string, extra = {}) => ({
  nameWithOwner,
  isPrivate: false,
  isFork: false,
  isEmpty: false,
  stargazerCount: 3,
  owner: { login: nameWithOwner.split('/')[0] },
  languages: { nodes: [] },
  ...extra,
})
const node = (oid: string, day: string, title = oid) => ({
  oid,
  authoredDate: `2026-01-${day}T00:00:00Z`,
  messageHeadline: title,
  additions: 10,
  deletions: 5,
})
const logged = (oid: string, files: string[], extra = {}): LoggedCommit => ({
  oid,
  date: '2026-01-01T00:00:00Z',
  author: 'me',
  committer: 'me',
  isMerge: false,
  files,
  ...extra,
})

const OWNED = [
  repository('me/app'),
  repository('me/secret', { isPrivate: true, stargazerCount: 50 }),
  repository('me/fork', { isFork: true, stargazerCount: 50 }),
]
const HISTORIES: Record<string, ReturnType<typeof page>[]> = {
  'me/app': [
    page(
      [
        node('c3', '03'),
        node('auto', '04', AUTO_COMMIT_TITLE),
        node('set', '05', SETTINGS_COMMIT_TITLE),
        node('setup', '05', SETUP_COMMIT_TITLE),
      ],
      'next',
    ),
    page([node('c1', '01'), node('merge', '02'), node('button', '02'), node('clean', '02')]),
  ],
  'team/web': [page([node('t1', '02'), node('c1', '01')])],
  'me/secret': [page([node('s1', '05')])],
}
const LOGS: Record<string, LoggedCommit[]> = {
  'me/app': [
    logged('c3', ['src/a.ts', 'README.md']),
    logged('c1', ['a.py']),
    logged('merge', ['a.ts'], { isMerge: true }),
    logged('button', ['a.ts'], { isMerge: true, committer: 'GitHub' }),
    logged('clean', [], { isMerge: true }),
    logged('bot', ['x.json'], { author: 'dependabot[bot]' }),
  ],
  'team/web': [logged('t1', ['a.vue'])],
  'me/secret': [logged('s1', ['a.go'])],
}

const query = (async (text: string, variables: Record<string, unknown>) => {
  if (text.includes('contributionYears')) {
    if (variables.login === 'nobody') return { user: null }
    return { user: { id: 'U1', contributionsCollection: { contributionYears: [2026, 2025] } } }
  }
  if (text.includes('commitContributionsByRepository')) {
    const recent = String(variables.from).startsWith('2026')
    return {
      user: {
        contributionsCollection: {
          totalPullRequestReviewContributions: recent ? 4 : 1,
          commitContributionsByRepository: recent ? [{ repository: repository('team/web') }] : [],
        },
      },
    }
  }
  if (text.includes('repositories(first')) return { user: { page: page(OWNED) } }
  if (text.includes('issues(first')) {
    const issue = { createdAt: 'a', closedAt: 'z' }
    return {
      user: {
        page: page([
          { ...issue, repository: { isPrivate: false } },
          { ...issue, repository: { isPrivate: true } },
        ]),
      },
    }
  }
  if (text.includes('pullRequests(first')) {
    const pr = {
      createdAt: 'a',
      mergedAt: 'b',
      timelineItems: { totalCount: 99, filteredCount: 2 },
    }
    return {
      user: {
        page: page([
          { ...pr, repository: { ...repository('team/web'), stargazerCount: 200 } },
          { ...pr, repository: { ...repository('me/secret'), isPrivate: true } },
        ]),
      },
    }
  }
  const pages = HISTORIES[`${variables.owner}/${variables.name}`] ?? []
  const target = { history: pages[variables.after === 'next' ? 1 : 0] }
  return { repository: { defaultBranchRef: { target } } }
}) as Query

/** 내 레포 목록만 바꾼다. */
const withRepositories = (repositories: unknown[]) =>
  (async (text: string, variables: Record<string, unknown>) =>
    text.includes('repositories(first')
      ? { user: { page: page(repositories) } }
      : query(text, variables)) as Query

const readLog = async (url: string) =>
  LOGS[url.replace('https://github.com/', '').replace('.git', '')] ?? []
const collect = (extra = {}) => collectActivity({ login: 'me', query, readLog, ...extra })

describe('활동 기록 수집', () => {
  it('모든 페이지의 커밋을 모아 오래된 순서로 놓고, 겹친 커밋은 한 번만 센다', async () => {
    const { commits } = await collect()
    expect(commits.map((commit) => commit.oid)).toEqual([
      'c1',
      'merge',
      'button',
      'clean',
      't1',
      'c3',
    ])
  })

  it('커밋마다 언어와 README 수정 여부를 붙인다', async () => {
    const { commits } = await collect()
    expect(commits.find((commit) => commit.oid === 'c3')).toMatchObject({
      languages: ['TypeScript'],
      editsReadme: true,
      additions: 10,
    })
  })

  it('머지는 줄 수와 언어를 세지 않고, 직접 푼 충돌만 충돌 해결로 본다', async () => {
    const { commits } = await collect()
    const find = (oid: string) => commits.find((commit) => commit.oid === oid)
    expect(find('merge')).toMatchObject({ additions: 0, languages: [], resolvesConflict: true })
    expect(find('button')?.resolvesConflict).toBe(false)
    expect(find('clean')?.resolvesConflict).toBe(false)
    expect(find('c3')?.resolvesConflict).toBe(false)
  })

  it('비공개 레포는 켰을 때만 센다', async () => {
    const closed = await collect()
    const opened = await collect({ includePrivate: true })
    expect([closed.stars, closed.issues.length]).toEqual([3, 1])
    expect([opened.stars, opened.issues.length]).toEqual([53, 2])
    expect(opened.commits.some((commit) => commit.oid === 's1')).toBe(true)
    expect(JSON.stringify(opened)).not.toContain('secret')
  })

  it('이슈는 날짜만 남긴다', async () => {
    const { issues } = await collect()
    expect(issues).toEqual([{ createdAt: 'a', closedAt: 'z' }])
  })

  it('올해는 지금까지, 지난해는 연말까지 묻는다', async () => {
    const asked: unknown[] = []
    const spy = (async (text: string, variables: Record<string, unknown>) => {
      if (variables.from) asked.push([variables.from, variables.to])
      return query(text, variables)
    }) as Query
    await collect({ query: spy, now: new Date('2026-05-05T00:00:00Z') })
    expect(asked).toEqual([
      ['2026-01-01T00:00:00Z', '2026-05-05T00:00:00.000Z'],
      ['2025-01-01T00:00:00Z', '2025-12-31T23:59:59.000Z'],
    ])
  })

  it('봇 비율은 프로필 레포를 빼고 가장 최근 커밋 100개로 본다', async () => {
    const bot = { author: 'app[bot]' }
    const old = Array.from({ length: 5 }, (_, i) =>
      logged(`old${i}`, [], { ...bot, date: '2020-01-01T00:00:00Z' }),
    )
    const recent = Array.from({ length: 100 }, (_, i) =>
      logged(`new${i}`, [], { ...(i < 30 ? bot : {}), date: '2026-01-01T00:00:00Z' }),
    )
    const profile = [logged('card', [], { ...bot, date: '2026-02-01T00:00:00Z' })]
    const { botCommits } = await collect({
      login: 'Me',
      query: withRepositories([repository('me/app'), repository('me/me')]),
      readLog: async (url: string) => (url.endsWith('/me/me.git') ? profile : [...old, ...recent]),
    })
    expect(botCommits).toEqual({ bots: 30, total: 100 })
  })

  it('레포 언어로 .m 파일을 구분하고, 언어 정보가 없어도 멈추지 않는다', async () => {
    const readM = async () => [logged('c3', ['a.m'])]
    const languages = async (value: unknown) => {
      const { commits } = await collect({
        query: withRepositories([repository('me/app', { languages: value })]),
        readLog: readM,
      })
      return commits.find((commit) => commit.oid === 'c3')?.languages
    }
    expect(await languages({ nodes: [{ name: 'MATLAB' }] })).toEqual(['MATLAB'])
    expect(await languages(null)).toEqual(['Objective-C'])
  })

  it('git 기록에 없는 커밋도 버리지 않는다', async () => {
    const { commits } = await collect({ readLog: async () => [] })
    expect(commits.find((commit) => commit.oid === 'c3')).toMatchObject({
      additions: 10,
      languages: [],
      editsReadme: false,
      resolvesConflict: false,
    })
  })

  it('내 커밋이 없는 남의 레포는 내려받지 않는다', async () => {
    const urls: string[] = []
    await collect({
      query: withRepositories([repository('team/empty'), repository('me/quiet')]),
      readLog: async (url: string) => {
        urls.push(url)
        return []
      },
    })
    expect(urls.some((url) => url.includes('team/empty'))).toBe(false)
    expect(urls).toContain('https://github.com/me/quiet.git')
  })

  it('기본 브랜치가 없는 레포도 건너뛰지 않고 0개로 센다', async () => {
    const empty = (async (text: string, variables: Record<string, unknown>) =>
      text.includes('defaultBranchRef')
        ? { repository: variables.owner === 'me' ? { defaultBranchRef: null } : null }
        : query(text, variables)) as Query
    const activity = await collect({ query: empty })
    expect(activity).toMatchObject({ commits: [], skippedRepositories: 0 })
  })

  it('공개 레포를 못 읽으면 이름과 이유를 알린다', async () => {
    const warn = vi.fn()
    await collect({
      warn,
      readLog: async () => {
        throw new Error('시간 초과')
      },
    })
    expect(warn).toHaveBeenCalledWith('me/app 레포를 읽지 못해 건너뛴다: 시간 초과')
  })

  it('리뷰, PR, 봇 커밋을 센다', async () => {
    const activity = await collect()
    expect(activity.reviews.reduce((sum, review) => sum + review.count, 0)).toBe(5)
    expect(activity.pullRequests).toEqual([
      { createdAt: 'a', mergedAt: 'b', forcePushes: 2, isOwnRepository: false, stars: 200 },
    ])
    expect(activity.botCommits).toEqual({ bots: 1, total: 6 })
  })

  it('레포 하나를 못 읽어도 나머지는 모으고, 비공개 레포 이름은 알리지 않는다', async () => {
    const warn = vi.fn()
    const activity = await collect({
      includePrivate: true,
      warn,
      readLog: async (url: string) => {
        if (url.includes('secret')) throw new Error(`실패: ${url}`)
        return readLog(url)
      },
    })
    expect(activity.skippedRepositories).toBe(1)
    expect(activity.commits).toHaveLength(6)
    expect(warn).toHaveBeenCalledOnce()
    expect(warn).toHaveBeenCalledWith('비공개 레포 하나를 읽지 못해 건너뛴다')
  })

  it('없는 사용자는 오류를 낸다', async () => {
    await expect(collect({ login: 'nobody' })).rejects.toThrow('찾지 못했다')
  })
})

describe('mapLimited', () => {
  it('순서를 지키고 정한 수보다 많이 동시에 돌리지 않는다', async () => {
    let running = 0
    let most = 0
    const result = await mapLimited([3, 1, 2], 2, async (value) => {
      most = Math.max(most, ++running)
      await new Promise((resolve) => setTimeout(resolve, value))
      running--
      return value * 10
    })
    expect(result).toEqual([30, 10, 20])
    expect(most).toBe(2)
  })
})
