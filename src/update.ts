// 프로필 레포 폴더에 카드, 도감, 만난 돼지 기록을 새로 쓴다. 농장은 켠 사람만 그린다.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { Activity } from './activity.ts'
import { createClock } from './calendar.ts'
import { drawCard } from './card.ts'
import { buildDex } from './dex.ts'
import { buildFarm, type MetDays, metDays } from './farm.ts'
import { isFarmOn, pickFarmPigs } from './farm-pick.ts'
import { readBackground, seasonOf } from './farm-scenery.ts'
import { drawFarm } from './farm-view.ts'
import { buildCard } from './profile.ts'
import { parseSettings } from './settings.ts'

export const SETTINGS_FILE = 'pigs.yml'
/** 결과 파일을 모아 두는 폴더 */
export const OUTPUT_FOLDER = 'kkulkkul'
const MET_FILE = 'met.json'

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

export async function updateProfile(options: UpdateOptions): Promise<void> {
  const { folder, collect, now = new Date(), warn = console.warn } = options
  const output = join(folder, OUTPUT_FOLDER)
  const [settingsText, met] = await Promise.all([
    readIfExists(join(folder, SETTINGS_FILE)),
    readIfExists(join(output, MET_FILE)),
  ])
  const known = met === undefined ? {} : parseMet(met)

  const activity = await collect()
  const farm = buildFarm(activity, { met: known, now })
  const settings = parseSettings(settingsText ?? '')
  const card = buildCard(activity, farm, { settings, now, warn })

  const files = new Map([
    ['card.svg', drawCard(card)],
    ...buildDex(farm, activity.login),
    [MET_FILE, JSON.stringify(metDays(farm), null, 2)],
  ])
  if (isFarmOn(settings, warn)) {
    const { day } = createClock()(now)
    const pigs = pickFarmPigs(activity, farm, { settings, day, warn })
    const season = readBackground(settings.background, warn) ?? seasonOf(day)
    files.set('farm.svg', drawFarm(pigs, season))
  }
  for (const folder of new Set([...files.keys()].map(dirname))) {
    await mkdir(join(output, folder), { recursive: true })
  }
  await Promise.all(
    [...files].map(([path, content]) => writeFile(join(output, path), `${content}\n`)),
  )
}
