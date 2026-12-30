import { posix } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildDex } from '../src/dex.ts'
import { PIGS } from '../src/pigs.ts'
import { pigEntry } from './fixtures.ts'

/** slugs에 있는 돼지만 만난 농장 */
const farm = (...slugs: string[]) =>
  PIGS.map((pig) => pigEntry(pig, slugs.includes(pig.slug) ? { metOn: '2026-05-07' } : {}))
const dexOf = (...slugs: string[]) => buildDex(farm(...slugs), 'me').get('DEX.md') ?? ''

describe('돼지 도감', () => {
  it('모든 링크와 이미지가 실제로 만든 파일을 가리키고, 안 쓰는 파일이 없다', () => {
    const files = buildDex(farm('go'), 'me')
    const used = new Set(['DEX.md'])
    for (const [path, content] of files) {
      if (!path.endsWith('.md')) continue
      for (const [, html, markdown] of content.matchAll(/(?:href|src)="([^"]+)"|\]\(([^)]+)\)/g)) {
        const target = html ?? markdown ?? ''
        if (target === 'https://github.com/me') continue
        const file = posix.join(posix.dirname(path), target)
        expect(files.has(file), `${path} → ${target}`).toBe(true)
        used.add(file)
      }
    }
    expect([...used].sort()).toEqual([...files.keys()].sort())
    expect(files.size).toBe(1 + PIGS.length * 3)
  })

  it('모은 돼지를 먼저 보여 주고, 못 모은 돼지는 분류별로 접는다', () => {
    const [top = '', folded = ''] = dexOf('go', 'basic').split('## 아직 못 모은 돼지 64')
    expect(top).toContain('66마리 중 2마리를 모았어요.')
    expect(top).toContain('[← 프로필로](https://github.com/me)')
    expect(top).toContain('## 모은 돼지 2')
    expect(top.match(/tiles\/[\w-]+/g)).toEqual(['tiles/basic', 'tiles/go'])
    expect(folded.match(/<b>.*?<\/b>/g)).toEqual([
      '<b>습관 돼지 17마리</b>',
      '<b>언어 돼지 39마리</b>',
      '<b>방치 돼지 4마리</b>',
      '<b>희귀 돼지 4마리</b>',
    ])
    expect(folded.match(/<img/g)).toHaveLength(64)
    expect(folded).not.toContain('<details open')
  })

  it('다 모은 분류와 빈 목록은 보여 주지 않는다', () => {
    const rare = PIGS.filter((pig) => pig.kind === '희귀').map((pig) => pig.slug)
    expect(dexOf(...rare)).not.toContain('희귀 돼지')
    expect(dexOf()).not.toContain('## 모은 돼지')
    expect(dexOf(...PIGS.map((pig) => pig.slug))).not.toContain('못 모은')
    // 제목과 목록 말고 다른 줄이 끼어들지 않는다.
    const lines = (dex: string) => dex.split('\n\n').map((block) => block.slice(0, 9))
    const top = ['# 돼지 도감', '66마리 중 0마리', '[← 프로필로]('].map((line) => line.slice(0, 9))
    expect(lines(dexOf())).toEqual([...top, '## 아직 못 모', ...Array(4).fill('<details>')])
    const all = lines(dexOf(...PIGS.map((pig) => pig.slug)))
    expect(all.slice(3)).toEqual(['## 모은 돼지 ', '<a href="'])
    expect(lines(dexOf(...rare)).slice(5)).toEqual(['## 아직 못 모', ...Array(3).fill('<details>')])
  })

  it('칸 사이에 빈칸이 없어야 한 줄에 셋이 놓인다', () => {
    const dex = dexOf('go', 'basic', 'mini')
    expect(dex.match(/<\/a>(?!<a|\n)/g)).toBeNull()
    expect(dex.match(/width="33%"/g)).toHaveLength(66)
  })

  it('GitHub이 HTML로 읽도록 접은 목록 앞뒤에 줄을 띄운다', () => {
    expect(dexOf()).toContain(
      '\n\n<details>\n<summary><b>습관 돼지 18마리</b></summary>\n<br>\n<a href="pigs/basic.md">',
    )
    expect(dexOf()).toContain('</a>\n</details>\n\n<details>')
  })

  it('돼지 페이지에는 이름, 카드, 돌아가는 링크가 있다', () => {
    expect(buildDex(farm('go'), 'me').get('pigs/go.md')).toBe(
      [
        '# Go 돼지',
        '<img src="go.svg" width="424" alt="Go 돼지, Go 커밋 500개 하기, 2026년 5월 7일에 만남">',
        '[← 도감으로](../DEX.md)',
      ].join('\n\n'),
    )
  })
})
