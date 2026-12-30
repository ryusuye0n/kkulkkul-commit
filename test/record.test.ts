import { describe, expect, it } from 'vitest'
import { PIGS } from '../src/pigs.ts'
import { formatRecord, parseRecord } from '../src/record.ts'
import { dexRecord } from './fixtures.ts'

const text = () => formatRecord(dexRecord())
// biome-ignore lint/suspicious/noExplicitAny: 일부러 틀린 값을 넣는다
type Change = (source: any) => void

/** 기록 파일의 한 곳만 바꾼다. */
const broken = (change: Change) => {
  const source = JSON.parse(text())
  change(source)
  return JSON.stringify(source)
}

describe('도감 기록 파일', () => {
  it('쓴 것을 다시 읽으면 같은 기록이다', () => {
    expect(parseRecord(text())).toEqual(dexRecord())
  })

  it('돼지 한 마리를 한 줄에 적는다', () => {
    const lines = text().split('\n')
    expect(lines).toHaveLength(PIGS.length + 4)
    expect(lines[2]).toBe('    ["basic",["2025-09-08",1,"산책",30,5]],')
  })

  it('조건을 넘겼어도 남은 양은 0보다 작지 않다', () => {
    const record = parseRecord(
      broken((source) => {
        const pigs = source.pigs as [string, unknown[]][]
        const go = pigs.find(([slug]) => slug === 'go')
        if (go) go[1][1] = 9999
      }),
    )
    expect(record.farm.find(({ pig }) => pig.slug === 'go')?.remaining).toBe(0)
  })

  it.each<[string, Change]>([
    ['버전', (source) => (source.version = 2)],
    ['돼지', (source) => (source.pigs = {})],
    [
      'Go 돼지',
      (source) => (source.pigs = source.pigs.filter(([slug]: [string]) => slug !== 'go')),
    ],
    ['기본 돼지', (source) => (source.pigs[0][1][1] = '1')],
    ['기본 돼지', (source) => (source.pigs[0][1][1] = -1)],
    ['기본 돼지', (source) => (source.pigs[0][1][2] = '춤')],
    ['기본 돼지', (source) => (source.pigs[0][1][4] = null)],
    ['만난 날', (source) => (source.pigs[0][1][0] = '<b>2026-01-01')],
    ['아이디', (source) => (source.login = 3)],
    ['아이디', (source) => (source.login = 'a'.repeat(301))],
    ['표시', (source) => (source.visible.card = 'true')],
    ['표시', (source) => (source.visible = null)],
    ['설정', (source) => (source.settings = [])],
    ['설정', (source) => (source.settings.name = 1)],
    ['설정', (source) => (source.settings.pigs = [1])],
    ['농장', (source) => (source.picked = [])],
    ['농장', (source) => (source.picked = ['없는 돼지'])],
    ['농장', (source) => (source.auto = PIGS.slice(0, 11).map(({ slug }) => slug))],
    ['대표 돼지', (source) => (source.card.pig = '없는 돼지')],
    ['먹성', (source) => (source.card.ability.stats.먹성 = '<img>')],
    ['종합', (source) => delete source.card.ability.overall],
    ['유형', (source) => (source.card.ability.type = '<img>')],
    ['가장 높은 능력치', (source) => (source.card.ability.best = 'constructor')],
    ['이름', (source) => delete source.card.name],
    ['소개', (source) => (source.card.intro = {})],
  ])('%s 값이 이상하면 읽지 않는다', (name, change) => {
    expect(() => parseRecord(broken(change))).toThrow(`기록 파일의 ${name} 값이 이상하다`)
  })

  it.each(['null', '[]', '"가"'])('기록이 아니면(%s) 읽지 않는다', (value) => {
    expect(() => parseRecord(value)).toThrow('기록 파일의 전체 값이 이상하다')
  })
})
