import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { addMarks, END, fillReadme, START } from '../src/readme.ts'
import { WORKFLOW } from '../src/workflow.ts'

const both = { card: true, farm: true }
const link = 'https://kkulkkul-commit.vercel.app/?user=me'
const farm = `<p align="center"><a href="${link}"><img src="kkulkkul/farm.svg" width="100%" alt="꿀꿀커밋 돼지 농장"></a></p>`
const card = `<p align="center"><a href="${link}"><img src="kkulkkul/card.svg" width="300" alt="꿀꿀커밋 능력치 카드"></a></p>`

describe('돼지 자리 만들기', () => {
  it.each([
    ['', `${START}\n${END}\n`],
    [' \n', `${START}\n${END}\n`],
    ['# 안녕\n\n\n', `# 안녕\n\n${START}\n${END}\n`],
    ['# 안녕\r\n끝', `# 안녕\r\n끝\r\n\r\n${START}\r\n${END}\r\n`],
  ])('%j의 맨 아래에 넣는다', (readme, expected) => {
    expect(addMarks(readme)).toBe(expected)
  })

  it.each([`${START}\n${END} 끝`, `${START} 끝이 없음`, `시작이 없음 ${END}`])(
    '%j에는 이미 있어서 그대로 둔다',
    (readme) => {
      expect(addMarks(readme)).toBe(readme)
    },
  )
})

it('README에 적힌 워크플로는 사이트가 넣는 것과 같다', () => {
  const readme = readFileSync('README.md', 'utf8').replaceAll('\r\n', '\n')
  expect(readme).toContain(`\`\`\`yaml\n${WORKFLOW}\`\`\``)
})

describe('README 고치기', () => {
  it('표시 사이만 바꾸고 나머지는 그대로 둔다', () => {
    const readme = `# 안녕\n${START}\n옛날 그림\n${END}\n끝`
    expect(fillReadme(readme, 'me', both)).toBe(
      `# 안녕\n${START}\n\n${farm}\n\n${card}\n\n${END}\n끝`,
    )
  })

  it('끈 그림은 빼고, 다 끄면 비운다', () => {
    const readme = `${START}${END}`
    expect(fillReadme(readme, 'me', { card: true, farm: false })).toBe(
      `${START}\n\n${card}\n\n${END}`,
    )
    expect(fillReadme(readme, 'me', { card: false, farm: true })).toBe(
      `${START}\n\n${farm}\n\n${END}`,
    )
    expect(fillReadme(readme, 'me', { card: false, farm: false })).toBe(`${START}\n${END}`)
  })

  it('농장의 너비를 정하면 그 크기로 넣는다', () => {
    expect(fillReadme(`${START}${END}`, 'me', both, '600')).toBe(
      `${START}\n\n${farm.replace('100%', '600')}\n\n${card}\n\n${END}`,
    )
  })

  it('두 번 고쳐도 같고, 줄바꿈 방식을 지킨다', () => {
    const once = fillReadme(`가\r\n${START}${END}\r\n`, 'me', both)
    expect(once.replaceAll('\r\n', '')).not.toContain('\n')
    expect(fillReadme(once, 'me', both)).toBe(once)
  })

  it.each([
    ['표시 없음'],
    [`${START} 끝이 없음`],
    [`${END} 거꾸로 ${START}`],
    [`시작이 없음 ${END}`],
  ])('%s이면 고치지 않는다', (readme) => {
    expect(fillReadme(readme, 'me', both)).toBe(readme)
  })
})
