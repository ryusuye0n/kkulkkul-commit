// 돼지 판정에 필요한 활동 기록을 모은다.
import { AUTO_COMMIT_TITLE, SETTINGS_COMMIT_TITLE, SETUP_COMMIT_TITLE } from './commit-titles.ts'
import { type LoggedCommit, readLog } from './git-log.ts'
import type { Query } from './github.ts'
import { isReadme, languagesOf } from './languages.ts'

const OWN_TITLES = [AUTO_COMMIT_TITLE, SETTINGS_COMMIT_TITLE, SETUP_COMMIT_TITLE]

export interface Commit {
  oid: string
  date: string
  title: string
  additions: number
  deletions: number
  /** 같은 레포의 커밋을 묶는 값. 비공개 레포 이름이 결과에 섞이지 않게 이름 대신 번호를 쓴다. */
  repository: number
  languages: string[]
  editsReadme: boolean
  resolvesConflict: boolean
}

export interface Issue {
  createdAt: string
  closedAt: string | null
}

export interface PullRequest {
  createdAt: string
  mergedAt: string | null
  forcePushes: number
  isOwnRepository: boolean
  stars: number
}

export interface Activity {
  login: string
  /** 오래된 커밋부터 */
  commits: Commit[]
  issues: Issue[]
  pullRequests: PullRequest[]
  reviews: { year: number; count: number }[]
  stars: number
  /** 내 레포의 최근 커밋 100개 중 봇이 만든 것 */
  botCommits: { bots: number; total: number }
  /** 읽지 못한 레포 수. 0이 아니면 커밋 수가 실제보다 적을 수 있다. */
  skippedRepositories: number
}

export interface CollectOptions {
  login: string
  query: Query
  token?: string
  includePrivate?: boolean
  now?: Date
  readLog?: (url: string, token?: string) => Promise<LoggedCommit[]>
  warn?: (message: string) => void
}

interface Repository {
  nameWithOwner: string
  isPrivate: boolean
  isFork: boolean
  isEmpty: boolean
  stargazerCount: number
  owner: { login: string }
  languages: { nodes: { name: string }[] } | null
}

interface Page<T> {
  pageInfo: { hasNextPage: boolean; endCursor: string | null }
  nodes: T[]
}

const REPOSITORY = `nameWithOwner isPrivate isFork isEmpty stargazerCount owner { login }
  languages(first: 20) { nodes { name } }`
const PAGE = 'pageInfo { hasNextPage endCursor }'

const USER = `query ($login: String!) {
  user(login: $login) { id contributionsCollection { contributionYears } }
}`
const YEAR = `query ($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) { contributionsCollection(from: $from, to: $to) {
    totalPullRequestReviewContributions
    commitContributionsByRepository(maxRepositories: 100) { repository { ${REPOSITORY} } }
  } }
}`
const OWNED = `query ($login: String!, $after: String) {
  user(login: $login) { page: repositories(first: 100, after: $after, ownerAffiliations: OWNER) {
    ${PAGE} nodes { ${REPOSITORY} }
  } }
}`
const ISSUES = `query ($login: String!, $after: String) {
  user(login: $login) { page: issues(first: 100, after: $after) {
    ${PAGE} nodes { createdAt closedAt repository { isPrivate } }
  } }
}`
const PULL_REQUESTS = `query ($login: String!, $after: String) {
  user(login: $login) { page: pullRequests(first: 50, after: $after) {
    ${PAGE} nodes {
      createdAt mergedAt
      repository { isPrivate stargazerCount owner { login } }
      timelineItems(itemTypes: [HEAD_REF_FORCE_PUSHED_EVENT]) { filteredCount }
    }
  } }
}`
const HISTORY = `query ($owner: String!, $name: String!, $author: ID!, $after: String) {
  repository(owner: $owner, name: $name) { defaultBranchRef { target { ... on Commit {
    history(first: 100, after: $after, author: { id: $author }) {
      ${PAGE} nodes { oid authoredDate messageHeadline additions deletions }
    }
  } } } }
}`

interface HistoryNode {
  oid: string
  authoredDate: string
  messageHeadline: string
  additions: number
  deletions: number
}

async function readPages<T>(load: (after: string | null) => Promise<Page<T> | null>): Promise<T[]> {
  const all: T[] = []
  let after: string | null = null
  while (true) {
    const page: Page<T> | null = await load(after)
    if (!page) return all
    all.push(...page.nodes)
    if (!page.pageInfo.hasNextPage) return all
    after = page.pageInfo.endCursor
  }
}

/** 한 번에 limit개씩만 처리한다. 결과 순서는 입력 순서와 같다. */
export async function mapLimited<T, R>(
  items: readonly T[],
  limit: number,
  work: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const index = next++
      results[index] = await work(items[index] as T, index)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return results
}

export async function collectActivity(options: CollectOptions): Promise<Activity> {
  const {
    login,
    query,
    token,
    includePrivate = false,
    now = new Date(),
    readLog: loadLog = readLog,
    warn = console.warn,
  } = options
  const isVisible = (repository: { isPrivate: boolean }) => includePrivate || !repository.isPrivate
  const isMine = (owner: { login: string }) => owner.login.toLowerCase() === login.toLowerCase()

  const { user } = await query<{
    user: { id: string; contributionsCollection: { contributionYears: number[] } } | null
  }>(USER, { login })
  if (!user) throw new Error(`GitHub 사용자를 찾지 못했다: ${login}`)

  const userPages = <T>(text: string) =>
    readPages<T>(async (after) => {
      const data = await query<{ user: { page: Page<T> } }>(text, { login, after })
      return data.user.page
    })

  const [years, owned, issues, pullRequests] = await Promise.all([
    mapLimited(user.contributionsCollection.contributionYears, 3, async (year) => {
      const end = new Date(`${year}-12-31T23:59:59Z`)
      const data = await query<{
        user: {
          contributionsCollection: {
            totalPullRequestReviewContributions: number
            commitContributionsByRepository: { repository: Repository }[]
          }
        }
      }>(YEAR, {
        login,
        from: `${year}-01-01T00:00:00Z`,
        to: (end < now ? end : now).toISOString(),
      })
      return { year, ...data.user.contributionsCollection }
    }),
    userPages<Repository>(OWNED),
    userPages<Issue & { repository: { isPrivate: boolean } }>(ISSUES),
    userPages<{
      createdAt: string
      mergedAt: string | null
      repository: { isPrivate: boolean; stargazerCount: number; owner: { login: string } }
      timelineItems: { filteredCount: number }
    }>(PULL_REQUESTS),
  ])

  const repositories = new Map<string, Repository>()
  for (const repository of [
    ...owned,
    ...years.flatMap((year) => year.commitContributionsByRepository.map((c) => c.repository)),
  ]) {
    if (isVisible(repository) && !repository.isFork && !repository.isEmpty) {
      repositories.set(repository.nameWithOwner, repository)
    }
  }

  let skippedRepositories = 0
  const perRepository = await mapLimited(
    [...repositories.values()],
    6,
    async (repository, index) => {
      const mine = isMine(repository.owner)
      try {
        const history = await readHistory(query, repository, user.id)
        if (history.length === 0 && !mine) return { commits: [], logged: [] }
        const log = await loadLog(`https://github.com/${repository.nameWithOwner}.git`, token)
        const isProfile =
          repository.nameWithOwner.toLowerCase() === `${login}/${login}`.toLowerCase()
        return {
          commits: joinCommits(history, log, repository, index),
          logged: mine && !isProfile ? log : [],
        }
      } catch (error) {
        skippedRepositories++
        // 실행 기록은 누구나 볼 수 있어서 비공개 레포는 이름과 오류 내용을 적지 않는다.
        const detail = error instanceof Error ? error.message : String(error)
        warn(
          repository.isPrivate
            ? '비공개 레포 하나를 읽지 못해 건너뛴다'
            : `${repository.nameWithOwner} 레포를 읽지 못해 건너뛴다: ${detail}`,
        )
        return { commits: [], logged: [] }
      }
    },
  )

  const byOid = new Map(perRepository.flatMap((r) => r.commits).map((c) => [c.oid, c]))
  const recent = perRepository
    .flatMap((r) => r.logged)
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, 100)

  return {
    login,
    commits: [...byOid.values()].sort((a, b) => Date.parse(a.date) - Date.parse(b.date)),
    issues: issues
      .filter((issue) => isVisible(issue.repository))
      .map(({ createdAt, closedAt }) => ({ createdAt, closedAt })),
    pullRequests: pullRequests
      .filter((pr) => isVisible(pr.repository))
      .map((pr) => ({
        createdAt: pr.createdAt,
        mergedAt: pr.mergedAt,
        forcePushes: pr.timelineItems.filteredCount,
        isOwnRepository: isMine(pr.repository.owner),
        stars: pr.repository.stargazerCount,
      })),
    reviews: years.map((y) => ({ year: y.year, count: y.totalPullRequestReviewContributions })),
    stars: owned
      .filter((repository) => isVisible(repository) && !repository.isFork)
      .reduce((sum, repository) => sum + repository.stargazerCount, 0),
    botCommits: {
      bots: recent.filter((commit) => commit.author.endsWith('[bot]')).length,
      total: recent.length,
    },
    skippedRepositories,
  }
}

function readHistory(query: Query, repository: Repository, author: string): Promise<HistoryNode[]> {
  const [owner, name] = repository.nameWithOwner.split('/')
  return readPages<HistoryNode>(async (after) => {
    const data = await query<{
      repository: { defaultBranchRef: { target: { history?: Page<HistoryNode> } } | null } | null
    }>(HISTORY, { owner, name, author, after })
    return data.repository?.defaultBranchRef?.target.history ?? null
  })
}

function joinCommits(
  history: readonly HistoryNode[],
  log: readonly LoggedCommit[],
  repository: Repository,
  index: number,
): Commit[] {
  const logged = new Map(log.map((commit) => [commit.oid, commit]))
  const repositoryLanguages = repository.languages?.nodes.map((language) => language.name) ?? []
  return history
    .filter((node) => !OWN_TITLES.includes(node.messageHeadline))
    .map((node) => {
      const commit = logged.get(node.oid)
      const files = commit?.files ?? []
      const isMerge = commit?.isMerge ?? false
      return {
        oid: node.oid,
        date: node.authoredDate,
        title: node.messageHeadline,
        // 머지 커밋의 줄 수는 합쳐진 브랜치의 줄 수라서 두 번 세지 않게 뺀다.
        additions: isMerge ? 0 : node.additions,
        deletions: isMerge ? 0 : node.deletions,
        repository: index,
        languages: isMerge ? [] : languagesOf(files, repositoryLanguages),
        editsReadme: !isMerge && files.some(isReadme),
        // GitHub 버튼으로 만든 머지는 충돌이 없었던 것이라 뺀다.
        resolvesConflict: isMerge && files.length > 0 && commit?.committer !== 'GitHub',
      }
    })
}
