// 모은 활동 기록과 돼지 판정을 요약해 보여 준다. 수집이 제대로 되는지 직접 확인할 때 쓴다.
//
//   GITHUB_TOKEN=$(gh auth token) npm run activity -- <사용자 이름>

import { collectActivity } from '../src/activity.ts'
import { buildFarm } from '../src/farm.ts'
import { createClient } from '../src/github.ts'

const login = process.argv[2]
const token = process.env.GITHUB_TOKEN
if (!login || !token) {
  console.error('사용법: GITHUB_TOKEN=... npm run activity -- <사용자 이름>')
  process.exit(2)
}

const activity = await collectActivity({ login, token, query: createClient({ token }) })
const languages = new Map<string, number>()
for (const language of activity.commits.flatMap((commit) => commit.languages)) {
  languages.set(language, (languages.get(language) ?? 0) + 1)
}
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)
console.table({
  커밋: activity.commits.length,
  '첫 커밋': activity.commits[0]?.date,
  '마지막 커밋': activity.commits.at(-1)?.date,
  '지운 줄': sum(activity.commits.map((commit) => commit.deletions)),
  'README 수정': activity.commits.filter((commit) => commit.editsReadme).length,
  '충돌 해결': activity.commits.filter((commit) => commit.resolvesConflict).length,
  이슈: activity.issues.length,
  PR: activity.pullRequests.length,
  '강제 푸시': sum(activity.pullRequests.map((pr) => pr.forcePushes)),
  리뷰: sum(activity.reviews.map((review) => review.count)),
  스타: activity.stars,
  '봇 커밋': `${activity.botCommits.bots}/${activity.botCommits.total}`,
  '못 읽은 레포': activity.skippedRepositories,
})
console.table(Object.fromEntries([...languages].sort((a, b) => b[1] - a[1])))

const farm = buildFarm(activity)
const describe = (list: typeof farm) =>
  Object.fromEntries(
    list.map(({ pig, value, metOn, state }) => [
      pig.name,
      {
        진행: `${value}/${pig.need}${pig.unit}`,
        '만난 날': metOn ?? '-',
        상태: metOn ? state : '-',
      },
    ]),
  )
console.log('만난 돼지')
console.table(describe(farm.filter((entry) => entry.metOn !== null)))
console.log('만나는 중인 돼지')
console.table(describe(farm.filter((entry) => entry.metOn === null && entry.value > 0)))
