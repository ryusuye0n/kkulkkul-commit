import { describe, expect, it } from 'vitest'
import { addDays, createClock } from '../src/calendar.ts'
import { createStateOf } from '../src/state.ts'
import { commit, seoul } from './fixtures.ts'

const LAST = '2026-01-01'
const rested = (days: number, commits = [commit(LAST, { languages: ['Dart'] })]) =>
  createStateOf({ commits }, createClock(), new Date(seoul(addDays(LAST, days), '00:00')))

describe('돼지 상태', () => {
  it.each([
    [0, '산책'],
    [6, '산책'],
    [7, '배고픔'],
    [13, '배고픔'],
    [14, '삼겹살'],
    [20, '삼겹살'],
    [21, '돈가스'],
    [29, '돈가스'],
    [30, '햄'],
    [400, '햄'],
  ])('커밋을 %i일 쉬면 모두 %s이다', (days, state) => {
    expect(rested(days)({ language: 'Dart' })).toBe(state)
    expect(rested(days)({ language: 'Go' })).toBe(days < 7 ? '낮잠' : state)
    expect(rested(days)({})).toBe(state)
  })

  it('다른 커밋을 하고 있으면 7일 안 쓴 언어만 낮잠을 잔다', () => {
    const commits = [
      commit(LAST, { languages: ['Dart'] }),
      commit(addDays(LAST, 1), { languages: ['Go'] }),
      commit(addDays(LAST, 7)),
    ]
    const stateOf = rested(7, commits)
    expect(stateOf({ language: 'Dart' })).toBe('낮잠')
    expect(stateOf({ language: 'Go' })).toBe('산책')
    expect(stateOf({})).toBe('산책')
  })

  it('햄이 됐어도 커밋 한 번이면 살아난다', () => {
    const commits = [
      commit(LAST, { languages: ['Dart'] }),
      commit(addDays(LAST, 40), { languages: ['Go'] }),
    ]
    const stateOf = rested(40, commits)
    expect(stateOf({ language: 'Go' })).toBe('산책')
    expect(stateOf({ language: 'Dart' })).toBe('낮잠')
    expect(stateOf({})).toBe('산책')
  })

  it('커밋이 하나도 없으면 방치로 보지 않는다', () => {
    expect(rested(100, [])({})).toBe('산책')
  })
})
