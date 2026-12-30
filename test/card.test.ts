import { describe, expect, it } from 'vitest'
import { type CardData, drawCard, mix } from '../src/card.ts'
import { type Font, measureText, textToSvg } from '../src/glyphs.ts'
import { findPig, PIGS } from '../src/pigs.ts'
import { colorsOf, drawPig, pixelsToSvg } from '../src/sprite.ts'

const pigOf = (name: string) => {
  const pig = findPig(name)
  if (!pig) throw new Error(`${name}가 없다`)
  return pig
}

const draw = (extra: Partial<CardData> = {}) =>
  drawCard({
    ability: {
      stats: { 먹성: 88, 꾸준함: 91, 해결력: 79, 협동심: 72, 잡식성: 83, 청소력: 90 },
      overall: 84,
      best: '꾸준함',
      type: '새벽형',
    },
    pig: pigOf('kotlin'),
    state: '산책',
    metCount: 18,
    name: '돼지 농장주',
    ...extra,
  })

/** 위치와 상관없이 그 글자가 그 크기로 그려졌는지 본다. */
const shapeOf = (text: string, font: Font, size: number) => {
  const svg = textToSvg(text, { x: 0, y: 0, font, size, color: '#000' })
  return / scale\([\d.]+\)" d="[^"]+"/.exec(svg)?.[0] ?? '없음'
}

describe('능력치 카드', () => {
  it('시안대로 그린다', () => {
    expect(draw()).toMatchSnapshot()
  })

  it('점수, 유형, 도감 수, 이름, 능력치가 모두 들어간다', () => {
    const card = draw()
    const texts: [string, number][] = [
      ['84', 78],
      ['새벽형', 26],
      [`18/${PIGS.length}`, 24],
      ['돼지 농장주', 44],
      ['88', 36],
      ['먹성', 24],
      ['90', 36],
      ['청소력', 24],
    ]
    for (const [text, size] of texts) expect(card, text).toContain(shapeOf(text, 'do-hyeon', size))
    expect(card).toContain(shapeOf('도감', 'plex-sans-kr', 16))
    expect(card).toContain(
      '<title>돼지 농장주 · 종합 84 · 새벽형 · 먹성 88, 꾸준함 91, 해결력 79, 협동심 72, 잡식성 83, 청소력 90</title>',
    )
  })

  it('소개가 없으면 유형에 맞는 말을 넣는다', () => {
    expect(draw()).toContain(shapeOf('해가 지면 배고파져요', 'plex-sans-kr', 17))
    expect(draw({ intro: '안녕' })).not.toContain(
      shapeOf('해가 지면 배고파져요', 'plex-sans-kr', 17),
    )
    expect(draw({ intro: '안녕' })).toContain(shapeOf('안녕', 'plex-sans-kr', 17))
  })

  it('가장 높은 능력치 하나만 강조한다', () => {
    expect(draw().match(/fill="#ffd24a"/g)).toHaveLength(1)
    expect(draw().match(/height="47"/g)).toHaveLength(1)
  })

  it('66종 모두 자기 몸 색으로 카드를 만든다', () => {
    for (const pig of PIGS) {
      const card = draw({ pig })
      const [, shade] = colorsOf(pig)
      expect(card, pig.name).toContain(`fill="${shade}"`)
      expect(card, pig.name).toContain(pixelsToSvg(drawPig(pig)))
      expect(card, pig.name).not.toMatch(/NaN|undefined/)
    }
  })

  it('몸이 하얀 돼지도 하늘과 땅이 종이와 다른 색이다', () => {
    const skyOf = (name: string) =>
      /(#\w{6})/g[Symbol.match](draw({ pig: pigOf(name) }))?.slice(2, 5)
    expect(skyOf('kotlin')).toEqual(['#b48cf2', '#f6effe', '#ddc9f9'])
    const [body, shade] = colorsOf(pigOf('unicorn'))
    expect(skyOf('unicorn')?.[0]).toBe(mix(body, shade, 0.6))
    expect(new Set(skyOf('unicorn')).size).toBe(3)
  })

  it('쉬거나 배고프면 엎드린 그림이 땅에 닿게 내려온다', () => {
    const pig = pigOf('kotlin')
    expect(draw()).toContain('translate(52 89)')
    expect(draw({ state: '낮잠' })).toContain(
      `translate(52 116) scale(9)" shape-rendering="crispEdges">${pixelsToSvg(drawPig(pig, { lying: 'closed' }))}`,
    )
    expect(draw({ state: '배고픔' })).toContain(
      `translate(52 116) scale(9)" shape-rendering="crispEdges">${pixelsToSvg(drawPig(pig, { lying: 'open' }))}`,
    )
  })

  it('엎드린 그림이 없는 미니피그는 내려오지 않는다', () => {
    expect(draw({ pig: pigOf('미니피그'), state: '낮잠' })).toContain('translate(52 89)')
  })

  it.each([
    ['삼겹살', 'samgyeopsal'],
    ['돈가스', 'donkatsu'],
    ['햄', 'ham'],
  ] as const)('%s 상태면 그 그림으로 바뀐다', (state, slug) => {
    expect(draw({ state })).toContain(
      `translate(52 89) scale(9)" shape-rendering="crispEdges">${pixelsToSvg(drawPig(pigOf(slug)))}`,
    )
  })

  it('긴 이름은 작게 쓰고, 그래도 넘치면 뒤를 자른다', () => {
    const fits = (text: string, size: number) => measureText(text, 'do-hyeon', size) <= 368
    const nameFor = (size: number) =>
      '돼'.repeat(
        Array.from({ length: 40 }, (_, n) => n).findLast((n) => fits('돼'.repeat(n), size)) ?? 0,
      )
    for (const size of [44, 36, 28]) {
      const name = nameFor(size)
      expect(draw({ name })).toContain(shapeOf(name, 'do-hyeon', size))
    }
    const cut = (count: number) => `${'돼 '.repeat(count).trimEnd()}…`
    const longest = Array.from({ length: 40 }, (_, n) => cut(n)).findLast((text) => fits(text, 28))
    expect(draw({ name: '돼 '.repeat(40) })).toContain(shapeOf(longest ?? '', 'do-hyeon', 28))
  })

  it('글씨를 줄여도 이름의 가운데 높이는 그대로다', () => {
    const baseline = (name: string, size: number) =>
      Number(
        new RegExp(`translate\\([\\d.]+ ([\\d.]+)\\) scale\\(${size / 1000}\\)`).exec(
          draw({ name }),
        )?.[1],
      )
    // Do Hyeon의 글자 가운데는 밑선에서 크기의 0.3배 위다.
    const middle = baseline('돼지', 44) - 44 * 0.3
    expect(Math.abs(baseline('돼'.repeat(14), 28) - 28 * 0.3 - middle)).toBeLessThanOrEqual(1)
  })

  it('이름에 태그를 넣어도 그대로 글자로 나온다', () => {
    const card = draw({ name: '<script>&' })
    expect(card).toContain('<title>&lt;script&gt;&amp; ·')
    expect(card).not.toContain('<script>')
  })

  it('같은 내용이면 같은 카드가 나온다', () => {
    expect(draw()).toBe(draw())
  })
})

it('두 색을 비율대로 섞는다', () => {
  expect(mix('#000000', '#ffffff', 0)).toBe('#000000')
  expect(mix('#000000', '#ffffff', 1)).toBe('#ffffff')
  expect(mix('#102030', '#203040', 0.5)).toBe('#182838')
})
