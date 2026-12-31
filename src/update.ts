// 프로필 레포 폴더에 켜 둔 카드와 농장, 기록 파일을 새로 쓰고 README를 맞춘다.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Activity } from './activity.ts'
import { createClock } from './calendar.ts'
import { drawCard } from './card.ts'
import { buildFarm, type MetDays, metDays } from './farm.ts'
import { pickFarmPigs } from './farm-pick.ts'
import { readSpace } from './farm-roam.ts'
import { NO_SCENERY, readBackground, seasonOf } from './farm-scenery.ts'
import { drawFarm, drawPigsOnly } from './farm-view.ts'
import { PIGS } from './pigs.ts'
import { buildCard } from './profile.ts'
import { fillReadme, SITE_URL } from './readme.ts'
import { formatRecord, RECORD_FILE } from './record.ts'
import { parseSettings } from './settings.ts'
import { readVisibility } from './visibility.ts'

export const SETTINGS_FILE = 'pigs.yml'
/** 결과 파일을 모아 두는 폴더 */
export const OUTPUT_FOLDER = 'kkulkkul'
const MET_FILE = 'met.json'
const README = 'README.md'
/** 도감이 사이트로 옮겨 가기 전에 만들던 파일 */
const OLD_DEX = 'DEX.md'
const OLD_FILES = [
  ...PIGS.flatMap(({ slug }) => [`tiles/${slug}.svg`, `pigs/${slug}.md`, `pigs/${slug}.svg`]),
]

export interface UpdateOptions {
  /** 프로필 레포를 내려받은 폴더 */
  folder: string
  collect: () => Promise<Activity>
  now?: Date
  warn?: (message: string) => void
}

async function readIfExists(path: string): Promise<string | undefined> {
  try {
    return await readFile(path, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw error
  }
}

function parseMet(text: string): MetDays {
  let met: unknown
  try {
    met = JSON.parse(text)
  } catch {
    met = undefined
  }
  const isValid =
    typeof met === 'object' &&
    met !== null &&
    Object.values(met).every((day) => /^\d{4}-\d{2}-\d{2}$/.test(String(day)))
  // 잘못된 기록을 덮어쓰면 지금까지 만난 돼지를 잃는다.
  if (!isValid)
    throw new Error(`${OUTPUT_FOLDER}/${MET_FILE}을 읽을 수 없다. 이전 버전으로 되돌린다`)
  return met as MetDays
}

/** 고친 파일과 폴더의 경로를 돌려준다. */
export async function updateProfile(options: UpdateOptions): Promise<string[]> {
  const { folder, collect, now = new Date(), warn = console.warn } = options
  const output = join(folder, OUTPUT_FOLDER)
  const [settingsText, met, readme] = await Promise.all([
    readIfExists(join(folder, SETTINGS_FILE)),
    readIfExists(join(output, MET_FILE)),
    readIfExists(join(folder, README)),
  ])
  const known = met === undefined ? {} : parseMet(met)

  const activity = await collect()
  const { login } = activity
  const farm = buildFarm(activity, { met: known, now })
  const settings = parseSettings(settingsText ?? '')
  const visible = readVisibility(settings, warn)
  const { day } = createClock()(now)
  const silent = () => {}
  // 끈 그림의 설정이 틀린 것은 알리지 않는다.
  const card = buildCard(activity, farm, { settings, now, warn: visible.card ? warn : silent })
  const pick = { day, warn: visible.farm ? warn : silent }
  const picked = pickFarmPigs(activity, farm, { ...pick, settings })
  const auto = pickFarmPigs(activity, farm, { ...pick, settings: {} })
  // 커밋이 빠진 기록으로 잘못 만난 돼지를 남기면 다음에 다 읽어도 지워지지 않는다.
  const metToKeep = activity.skippedRepositories > 0 ? known : metDays(farm)
  const slugs = (pigs: typeof farm) => pigs.map(({ pig }) => pig.slug)

  const files = new Map([
    [MET_FILE, JSON.stringify(metToKeep, null, 2)],
    [
      RECORD_FILE,
      formatRecord({
        login,
        settings,
        visible,
        farm,
        picked: slugs(picked),
        auto: slugs(auto),
        card,
      }),
    ],
  ])
  if (visible.card) files.set('card.svg', drawCard(card))
  let farmWidth: string | undefined
  if (visible.farm) {
    const background = readBackground(settings.background, warn) ?? seasonOf(day)
    if (background === NO_SCENERY) {
      const space = readSpace(settings, warn)
      farmWidth = String(space.width)
      files.set('farm.svg', drawPigsOnly(picked, space))
    } else files.set('farm.svg', drawFarm(picked, background))
  }

  const filled = readme === undefined ? undefined : fillReadme(readme, login, visible, farmWidth)
  const stale = [...OLD_FILES]
  // README에 예전 도감 링크가 남아 있으면 지우지 않고 사이트로 안내한다.
  if (filled?.includes(`${OUTPUT_FOLDER}/${OLD_DEX}`)) {
    files.set(OLD_DEX, `[${login}의 돼지 도감 보기](${SITE_URL}?user=${login})`)
    warn(`도감이 사이트로 옮겨 갔다. README의 링크를 ${SITE_URL}?user=${login}으로 바꾼다`)
  } else stale.push(OLD_DEX)
  for (const [name, isVisible] of Object.entries(visible)) {
    const file = `${name}.svg`
    if (isVisible) continue
    // README에 남아 있는 그림을 지우면 깨진 이미지로 보인다.
    if (filled?.includes(`${OUTPUT_FOLDER}/${file}`)) {
      warn(`README에 꿀꿀커밋 표시가 없어서 ${OUTPUT_FOLDER}/${file}을 빼지 못했다`)
    } else stale.push(file)
  }

  await mkdir(output, { recursive: true })
  await Promise.all([
    ...[...files].map(([path, content]) => writeFile(join(output, path), `${content}\n`)),
    ...stale.map((path) => rm(join(output, path), { force: true })),
  ])
  if (filled === undefined || filled === readme) return [OUTPUT_FOLDER]
  await writeFile(join(folder, README), filled)
  return [OUTPUT_FOLDER, README]
}
