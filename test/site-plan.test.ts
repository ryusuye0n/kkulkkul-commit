import { describe, expect, it } from 'vitest'
import { withSubject } from '../site/josa.ts'
import {
  isAuto,
  isChanged,
  mergeSettings,
  pickAutomatically,
  startPlan,
  togglePig,
  toggleVisible,
  toSettings,
  toYaml,
} from '../site/plan.ts'
import { PIGS } from '../src/pigs.ts'
import { parseSettings } from '../src/settings.ts'
import { dexRecord } from './fixtures.ts'

const slugs = PIGS.map(({ slug }) => slug)

describe('조사 붙이기', () => {
  it.each([
    ['유령 돼지', '유령 돼지가'],
    ['햄', '햄이'],
    ['각', '각이'],
    ['가', '가가'],
    ['힣', '힣이'],
    ['Go', 'Go가'],
    ['', '가'],
  ])('%s → %s', (name, expected) => {
    expect(withSubject(name)).toBe(expected)
  })
})

describe('사이트에서 고르기', () => {
  it('처음에는 지금 프로필과 같다', () => {
    const record = dexRecord({ settings: { background: '가을' } })
    const plan = startPlan(record)
    expect(plan).toEqual({
      visible: { card: true, farm: true },
      lead: 'dart',
      pigs: ['basic', 'scholar', 'dart'],
      background: '가을',
      space: { width: 800, height: 200 },
      choice: 'kept',
    })
    expect(isChanged(record, plan)).toBe(false)
    expect(isChanged(record, { ...plan, background: '봄' })).toBe(true)
  })

  it('배경이 없음일 때만 돌아다닐 공간을 적고, 아니면 적힌 그대로 둔다', () => {
    const record = dexRecord({ settings: { width: '500' } })
    const plan = startPlan(record)
    expect(plan.space).toEqual({ width: 500, height: 200 })
    const space = { width: 600, height: 300 }
    expect(toSettings(record, { ...plan, space })).toMatchObject({ width: '500' })
    expect(isChanged(record, { ...plan, space })).toBe(false)
    const bare = { ...plan, background: '없음' as const, space }
    expect(toSettings(record, bare)).toMatchObject({
      background: '없음',
      width: '600',
      height: '300',
    })
    const before = toSettings(record, plan)
    expect(mergeSettings({ intro: '안녕' }, before, toSettings(record, bare))).toMatchObject({
      intro: '안녕',
      background: '없음',
      width: '600',
      height: '300',
    })
  })

  it('돼지를 넣고 빼지만, 한 마리는 남고 열 마리를 넘지 않는다', () => {
    const plan = startPlan(dexRecord())
    const more = togglePig(plan, 'ghost')
    expect(more).toMatchObject({ choice: 'picked', pigs: ['basic', 'scholar', 'dart', 'ghost'] })
    expect(togglePig(plan, 'basic')).toMatchObject({ choice: 'picked', pigs: ['scholar', 'dart'] })
    expect(togglePig({ ...plan, pigs: ['basic'] }, 'basic')).toBe('농장에 한 마리는 있어야 해요')
    const nine = { ...plan, pigs: slugs.slice(0, 9) }
    const ten = { ...plan, pigs: slugs.slice(0, 10) }
    expect(togglePig(nine, slugs[9] ?? '')).toMatchObject({ pigs: slugs.slice(0, 10) })
    expect(togglePig(ten, slugs[10] ?? '')).toBe(
      '농장에는 10마리까지 나와요. 한 마리를 먼저 빼 주세요',
    )
    expect(togglePig(ten, slugs[0] ?? '')).toMatchObject({ pigs: slugs.slice(1, 10) })
  })

  it('카드와 농장을 따로 켜고 끈다', () => {
    const plan = startPlan(dexRecord())
    expect(toggleVisible(plan, 'card').visible).toEqual({ card: false, farm: true })
    expect(toggleVisible(toggleVisible(plan, 'farm'), 'farm').visible).toEqual(plan.visible)
  })

  it.each([
    [{}, true],
    [{ name: '농장주', farm: '켜기' }, true],
    [{ pigs: ['Dart'] }, false],
    [{ max: '3' }, false],
    [{ rest: '비워두기' }, false],
  ])('설정 %o를 알아서 고르는 중으로 볼지: %s', (settings, expected) => {
    const record = dexRecord({ settings })
    const plan = startPlan(record)
    expect(isAuto(record, plan)).toBe(expected)
    expect(isAuto(record, { ...plan, choice: 'picked' })).toBe(false)
    expect(isAuto(record, { ...plan, choice: 'auto' })).toBe(true)
  })
})

describe('고른 것을 설정으로 바꾸기', () => {
  const settings = {
    pig: 'Dart',
    name: '농장주',
    intro: '안녕',
    max: '4',
    rest: '최근에 쓴 언어',
    pigs: ['Dart'],
  }
  const record = dexRecord({ settings, auto: ['ghost'] })
  const plan = startPlan(record)

  it('건드리지 않은 설정은 그대로 둔다', () => {
    expect(toSettings(record, plan)).toEqual({ ...settings, card: '켜기', farm: '켜기' })
    expect(parseSettings(toYaml(record, plan))).toEqual({ ...settings, card: '켜기', farm: '켜기' })
  })

  it('직접 고르면 그 돼지만 나오게 하고, 도감 순서로 적는다', () => {
    const picked = { ...plan, choice: 'picked' as const, pigs: ['dart', 'ghost'], lead: 'ghost' }
    expect(toSettings(record, picked)).toMatchObject({
      pig: '유령 돼지',
      max: '2',
      rest: '비워두기',
      pigs: ['유령 돼지', 'Dart 돼지'],
    })
    expect(toSettings(record, { ...plan, lead: '없는 돼지' }).pig).toBe('없는 돼지')
  })

  it('알아서 고르게 하면 고른 돼지 설정을 지운다', () => {
    const auto = pickAutomatically(record, toggleVisible(plan, 'card'))
    expect(auto.pigs).toEqual(['ghost'])
    expect(parseSettings(toYaml(record, auto))).toEqual({
      pig: 'Dart',
      name: '농장주',
      intro: '안녕',
      card: '끄기',
      farm: '켜기',
    })
  })
})

describe('그사이 바뀐 pigs.yml에 합치기', () => {
  const before = { pig: 'Dart', name: '옛날', card: '켜기', farm: '켜기', max: '3', pigs: ['Dart'] }

  it('사이트에서 바꾼 항목만 얹고 나머지는 지금 파일을 따른다', () => {
    const latest = { pig: 'Go', name: '새 이름', intro: '안녕', farm: '끄기', max: '5' }
    expect(mergeSettings(latest, before, { ...before, background: '겨울' })).toEqual({
      ...latest,
      background: '겨울',
    })
    expect(mergeSettings(latest, before, before)).toEqual(latest)
    expect(mergeSettings(latest, before, { ...before, pig: undefined, card: '끄기' })).toEqual({
      ...latest,
      pig: undefined,
      card: '끄기',
    })
  })

  it('돼지를 바꾸면 마릿수와 남은 자리 설정도 함께 바꾼다', () => {
    const latest = { max: '5', rest: '최근에 쓴 언어', pigs: ['Go'] }
    const picked = { max: '3', rest: '비워두기', pigs: ['Go', 'Dart', 'C'] }
    expect(mergeSettings(latest, before, { ...before, ...picked })).toMatchObject(picked)
    expect(mergeSettings(latest, before, { ...before, max: undefined, pigs: undefined })).toEqual(
      {},
    )
  })
})
