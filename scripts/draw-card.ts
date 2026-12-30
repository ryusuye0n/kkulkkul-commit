// 진짜 활동 기록으로 능력치 카드를 그려 reports/card.svg에 저장한다.
//
//   GITHUB_TOKEN=$(gh auth token) npm run card -- <사용자 이름> [pigs.yml 경로]

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { collectActivity } from '../src/activity.ts'
import { drawCard } from '../src/card.ts'
import { buildFarm } from '../src/farm.ts'
import { createClient } from '../src/github.ts'
import { buildCard } from '../src/profile.ts'
import { parseSettings } from '../src/settings.ts'

const [login, settingsPath] = process.argv.slice(2)
const token = process.env.GITHUB_TOKEN
if (!login || !token) {
  console.error('사용법: GITHUB_TOKEN=... npm run card -- <사용자 이름> [pigs.yml 경로]')
  process.exit(2)
}

const settings = settingsPath ? parseSettings(readFileSync(settingsPath, 'utf8')) : {}
const activity = await collectActivity({ login, token, query: createClient({ token }) })
const card = buildCard(activity, buildFarm(activity), { settings })
mkdirSync('reports', { recursive: true })
writeFileSync('reports/card.svg', drawCard(card))
const { stats, overall, type } = card.ability
console.table({ ...stats, 종합: overall, 유형: type, '대표 돼지': card.pig.name })
