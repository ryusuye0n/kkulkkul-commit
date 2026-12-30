import { describe, expect, it, vi } from 'vitest'
import type { Activity } from '../src/activity.ts'
import { buildFarm } from '../src/farm.ts'
import { buildCard, type ProfileOptions } from '../src/profile.ts'
import { activity, commit, repeat, seoul } from './fixtures.ts'

const now = new Date(seoul('2026-06-30'))
const use = (language: string, count: number, day = '2026-06-30') =>
  repeat(count, () => commit(day, { languages: [language] }))
const build = (extra: Partial<Activity>, options: ProfileOptions = {}) => {
  const input = activity(extra)
  return buildCard(input, buildFarm(input, { now }), { now, ...options })
}

describe('카드 내용', () => {
  const commits = [...use('Dart', 500), ...use('Kotlin', 600)]

  it('고르지 않으면 만난 언어 돼지 중 가장 많이 쓴 언어가 나온다', () => {
    const card = build({ commits })
    expect(card.pig.name).toBe('Kotlin 돼지')
    expect(card).toMatchObject({ name: 'me', intro: undefined, state: '산책' })
    expect(card.ability.stats.먹성).toBeGreaterThan(0)
    const moreDart = [...use('Dart', 700), ...use('Kotlin', 600)]
    expect(build({ commits: moreDart }).pig.name).toBe('Dart 돼지')
  })

  it('만난 언어 돼지가 없으면 기본 돼지가 나온다', () => {
    expect(build({ commits: use('Dart', 3) }).pig.slug).toBe('basic')
    expect(build({}).pig.slug).toBe('basic')
  })

  it('만난 돼지 수를 센다', () => {
    const input = activity({ commits: [commit('2026-06-30')], stars: 100 })
    expect(buildCard(input, buildFarm(input, { now }), { now }).metCount).toBe(2)
  })

  it('설정에 적은 돼지, 이름, 소개를 쓴다', () => {
    const warn = vi.fn()
    const settings = { pig: 'Dart', name: '농장주', intro: '안녕' }
    const card = build({ commits }, { settings, warn })
    expect(card.pig.name).toBe('Dart 돼지')
    expect(card).toMatchObject({ name: '농장주', intro: '안녕' })
    expect(warn).not.toHaveBeenCalled()
  })

  it.each([
    ['황금돼지', '황금돼지는 아직 만나지 못해서 대표 돼지로 쓸 수 없다'],
    ['없는 돼지', '대표 돼지를 찾지 못했다: 없는 돼지'],
  ])('%s를 고르면 알려 주고 자동으로 고른다', (pig, message) => {
    const warn = vi.fn()
    expect(build({ commits }, { settings: { pig }, warn }).pig.name).toBe('Kotlin 돼지')
    expect(warn.mock.calls).toEqual([[message]])
  })

  it('그릴 수 없는 이름과 소개는 적지 않은 것으로 본다', () => {
    const card = build({ commits }, { settings: { name: '🐷 🐷', intro: '🐷' } })
    expect(card).toMatchObject({ name: 'me', intro: undefined })
  })

  it('쉬고 있는 언어 돼지는 낮잠 자는 모습으로 나온다', () => {
    const card = build({ commits: [...use('Dart', 500, '2026-06-01'), commit('2026-06-30')] })
    expect(card).toMatchObject({ state: '낮잠' })
  })
})
