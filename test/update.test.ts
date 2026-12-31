import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PIGS } from '../src/pigs.ts'
import { END, START } from '../src/readme.ts'
import { parseRecord } from '../src/record.ts'
import { updateProfile } from '../src/update.ts'
import { activity, commit, repeat, seoul } from './fixtures.ts'

const now = new Date(seoul('2026-06-30'))
let folder = ''
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'update-test-'))
})
afterEach(() => rm(folder, { recursive: true, force: true }))

const read = (name: string) => readFile(join(folder, name), 'utf8')
const writeMet = async (text: string) => {
  await mkdir(join(folder, 'kkulkkul'), { recursive: true })
  await writeFile(join(folder, 'kkulkkul/met.json'), text)
}
const update = (extra = {}, warn = vi.fn()) =>
  updateProfile({
    folder,
    now,
    warn,
    collect: async () => activity({ commits: [commit('2026-06-30')], ...extra }),
  })

describe('프로필 새로 그리기', () => {
  it('설정이 없어도 카드와 기록을 만들고, 고친 폴더를 알려 준다', async () => {
    expect(await update()).toEqual(['kkulkkul'])
    expect(await readdir(folder)).toEqual(['kkulkkul'])
    expect((await readdir(join(folder, 'kkulkkul'))).sort()).toEqual([
      'card.svg',
      'dex.json',
      'met.json',
    ])
    expect(await read('kkulkkul/card.svg')).toMatch(/^<svg .*<title>me · .*<\/svg>\n$/)
    expect(await read('kkulkkul/met.json')).toBe('{\n  "basic": "2026-06-30"\n}\n')
    const record = parseRecord(await read('kkulkkul/dex.json'))
    expect(record).toMatchObject({
      login: 'me',
      settings: {},
      visible: { card: true, farm: false },
      picked: ['basic'],
      auto: ['basic'],
    })
    expect(record.farm[0]).toMatchObject({ metOn: '2026-06-30', together: { commits: 1 } })
  })

  it('README의 표시 사이에 켠 그림만 넣는다', async () => {
    await writeFile(join(folder, 'README.md'), `안녕\n${START}${END}\n끝\n`)
    expect(await update()).toEqual(['kkulkkul', 'README.md'])
    expect(await read('README.md')).toContain('card.svg')
    expect(await update()).toEqual(['kkulkkul'])

    await writeFile(join(folder, 'pigs.yml'), '카드: 끄기\n농장: 켜기\n')
    const warn = vi.fn()
    expect(await update({}, warn)).toEqual(['kkulkkul', 'README.md'])
    expect(await read('README.md')).toMatch(/^안녕\n.*farm\.svg.*\n끝\n$/s)
    expect(await read('README.md')).not.toContain('card.svg')
    expect((await readdir(join(folder, 'kkulkkul'))).sort()).toEqual([
      'dex.json',
      'farm.svg',
      'met.json',
    ])
    expect(warn).not.toHaveBeenCalled()
  })

  it('표시가 없는 README에 남은 그림은 지우지 않고 알려 준다', async () => {
    await update()
    await writeFile(join(folder, 'README.md'), '<img src="kkulkkul/card.svg">')
    await writeFile(join(folder, 'pigs.yml'), '카드: 끄기\n대표 돼지: Kotlin\n')
    const warn = vi.fn()
    expect(await update({}, warn)).toEqual(['kkulkkul'])
    expect(await read('README.md')).toBe('<img src="kkulkkul/card.svg">')
    expect(await readdir(join(folder, 'kkulkkul'))).toContain('card.svg')
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      'README에 꿀꿀커밋 표시가 없어서 kkulkkul/card.svg을 빼지 못했다',
    )
  })

  it('고른 배경으로 농장을 그린다', async () => {
    await writeFile(join(folder, 'pigs.yml'), '농장: 켜기\n배경: 겨울\n')
    await update()
    expect(await read('kkulkkul/farm.svg')).toContain('겨울 돼지 농장')
    await writeFile(join(folder, 'pigs.yml'), '농장: 켜기\n')
    await update()
    expect(await read('kkulkkul/farm.svg')).toContain('여름 돼지 농장')
    await writeFile(join(folder, 'pigs.yml'), '농장: 켜기\n배경: 없음\n너비: 600\n높이: 900\n')
    const warn = vi.fn()
    await update({}, warn)
    expect(await read('kkulkkul/farm.svg')).toContain('width="600" height="600"')
    expect(warn).toHaveBeenCalledExactlyOnceWith('높이는 130부터 600 사이의 숫자로 적는다: 900')
  })

  it('예전 도감 파일만 지우고, 같은 폴더의 다른 파일은 둔다', async () => {
    for (const path of ['tiles/go.svg', 'pigs/go.svg', 'pigs/go.md', 'pigs/memo.md', 'DEX.md']) {
      const file = join(folder, 'kkulkkul', path)
      await mkdir(dirname(file), { recursive: true })
      await writeFile(file, '옛날')
    }
    await update()
    expect(await readdir(join(folder, 'kkulkkul/pigs'))).toEqual(['memo.md'])
    expect(await readdir(join(folder, 'kkulkkul/tiles'))).toEqual([])
    expect(await readdir(join(folder, 'kkulkkul'))).not.toContain('DEX.md')
  })

  it('README에 예전 도감 링크가 남아 있으면 사이트로 안내한다', async () => {
    const readme = '<a href="kkulkkul/DEX.md"><img src="kkulkkul/card.svg"></a>'
    await writeFile(join(folder, 'README.md'), readme)
    const warn = vi.fn()
    await update({}, warn)
    const site = 'https://kkulkkul-commit.vercel.app/?user=me'
    expect(await read('kkulkkul/DEX.md')).toBe(`[me의 돼지 도감 보기](${site})\n`)
    expect(await read('README.md')).toBe(readme)
    expect(warn).toHaveBeenCalledExactlyOnceWith(expect.stringContaining(site))
  })

  it('설정이 아무리 길어도 사이트가 읽을 수 있는 기록을 남긴다', async () => {
    const long = '가'.repeat(301)
    const pigs = '  - Dart\n'.repeat(PIGS.length + 1)
    await writeFile(join(folder, 'pigs.yml'), `이름: ${long}\n한 줄 소개: ${long}\n돼지:\n${pigs}`)
    await update()
    const { settings, card } = parseRecord(await read('kkulkkul/dex.json'))
    expect(settings.intro).toBe('가'.repeat(300))
    expect(settings.pigs).toHaveLength(PIGS.length)
    expect(card).toMatchObject({ name: settings.name, intro: settings.intro })
  })

  it('pigs.yml의 이름을 쓰고, 고를 수 없는 돼지는 알려 준다', async () => {
    await writeFile(join(folder, 'pigs.yml'), '이름: 농장주\n대표 돼지: Kotlin\n')
    const warn = vi.fn()
    await update({}, warn)
    expect(await read('kkulkkul/card.svg')).toContain('<title>농장주 · ')
    expect(warn).toHaveBeenCalledOnce()
  })

  it('농장을 켜면 오늘의 계절과 고른 돼지로 그린다', async () => {
    await writeFile(join(folder, 'pigs.yml'), '농장: 켜기\n돼지:\n  - 기본\n')
    const warn = vi.fn()
    await update({}, warn)
    expect(await read('kkulkkul/farm.svg')).toMatch(
      /^<svg .*<title>여름 돼지 농장 · 기본 돼지\(산책\)<\/title>.*<\/svg>\n$/,
    )
    expect(warn).not.toHaveBeenCalled()
  })

  it('농장 설정을 잘못 적으면 알려 준다', async () => {
    await writeFile(join(folder, 'pigs.yml'), '농장: 켜기\n최대: 99\n')
    const warn = vi.fn()
    await update({}, warn)
    expect(warn).toHaveBeenCalledExactlyOnceWith('농장의 최대는 1부터 10까지 적는다: 99')
  })

  it('전에 만난 돼지는 조건이 모자라도 남는다', async () => {
    await writeMet('{"unicorn":"2025-05-05"}')
    await update()
    expect(JSON.parse(await read('kkulkkul/met.json'))).toEqual({
      basic: '2026-06-30',
      unicorn: '2025-05-05',
    })
  })

  it('읽지 못한 레포가 있으면 새로 만난 돼지를 남기지 않고, 다 읽었을 때 남긴다', async () => {
    const known = { unicorn: '2025-05-05' }
    await writeMet(JSON.stringify(known))
    const old = commit('2020-01-01')
    await update({ commits: [old], skippedRepositories: 1 })
    expect(JSON.parse(await read('kkulkkul/met.json'))).toEqual(known)

    await update({ commits: [old, commit('2020-01-02')] })
    const met = JSON.parse(await read('kkulkkul/met.json'))
    expect(met).toMatchObject({ ...known, basic: '2020-01-01' })
    expect(met).toHaveProperty('ham')
  })

  it('같은 기록이면 파일이 똑같다', async () => {
    const commits = repeat(3, () => commit('2026-06-29'))
    await update({ commits })
    const first = [await read('kkulkkul/card.svg'), await read('kkulkkul/met.json')]
    await update({ commits })
    expect([await read('kkulkkul/card.svg'), await read('kkulkkul/met.json')]).toEqual(first)
  })

  it.each([
    '<<<<<<< HEAD',
    'null',
    '"a"',
    '{"basic":1}',
    '{"basic":"2026-06-30","mini":"x2026-06-30"}',
    '{"basic":"2026-06-300"}',
  ])('만난 돼지 기록이 깨졌으면(%s) 덮어쓰지 않고 멈춘다', async (broken) => {
    await writeMet(broken)
    await expect(update()).rejects.toThrow('kkulkkul/met.json을 읽을 수 없다')
    expect(await read('kkulkkul/met.json')).toBe(broken)
    expect(await readdir(join(folder, 'kkulkkul'))).toEqual(['met.json'])
  })

  it('설정을 읽을 수 없으면 멈춘다', async () => {
    await mkdir(join(folder, 'pigs.yml'))
    await expect(update()).rejects.toThrow()
  })

  it('기록을 모으지 못하면 파일을 건드리지 않는다', async () => {
    const collect = () => Promise.reject(new Error('GitHub 오류'))
    await expect(updateProfile({ folder, now, collect })).rejects.toThrow('GitHub 오류')
    expect(await readdir(folder)).toEqual([])
  })
})
