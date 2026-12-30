import { describe, expect, it } from 'vitest'
import { findPig, PIGS } from '../src/pigs.ts'
import { drawPig, INK, pixelsToSvg, runs, SPRITE_HEIGHT, SPRITE_WIDTH } from '../src/sprite.ts'

const kotlin = findPig('Kotlin')
if (!kotlin) throw new Error('Kotlin 돼지가 없다')

describe('돼지 그림', () => {
  it.each(PIGS.map((pig) => [pig.name, pig] as const))('%s가 그림 칸 안에 있다', (_, pig) => {
    const pixels = drawPig(pig)
    expect(pixels.size).toBeGreaterThan(100)
    for (const key of pixels.keys()) {
      const [x = -1, y = -1] = key.split(',').map(Number)
      expect(x >= 0 && x < SPRITE_WIDTH && y >= 0 && y < SPRITE_HEIGHT, key).toBe(true)
    }
  })

  // README에 여러 마리를 올려도 가볍게 뜨도록 한 마리의 크기를 묶어 둔다.
  it('한 마리의 SVG가 6KB를 넘지 않는다', () => {
    for (const pig of PIGS) {
      expect(Buffer.byteLength(pixelsToSvg(drawPig(pig))), pig.name).toBeLessThan(6 * 1024)
    }
  })

  it('66종의 그림이 모두 다르다', () => {
    expect(new Set(PIGS.map((pig) => pixelsToSvg(drawPig(pig)))).size).toBe(66)
  })

  it('엎드리면 다리가 사라지고 눈을 감는다', () => {
    const standing = drawPig(kotlin)
    const sleeping = drawPig(kotlin, { lying: 'closed' })
    expect(standing.has('5,20')).toBe(true)
    expect(sleeping.has('5,20')).toBe(false)
    expect(sleeping.get('13,12')).toBe(INK)
  })

  it('글자만 뒤집고 몸은 그대로 둔다', () => {
    const flipped = drawPig(kotlin, { flipLettering: true })
    expect(flipped.get('6,14')).not.toBe('#ffffff')
    expect(flipped.get('9,14')).toBe('#ffffff')
    expect([...flipped.keys()].sort()).toEqual([...drawPig(kotlin).keys()].sort())
  })

  it('글자가 없는 돼지는 왼쪽을 봐도 소품이 제자리에 있다', () => {
    const plain = PIGS.filter((pig) => !pig.lettering)
    expect(plain).toHaveLength(61)
    for (const pig of plain) {
      expect(drawPig(pig, { flipLettering: true }), pig.name).toEqual(drawPig(pig))
    }
  })

  it('실루엣은 한 가지 색만 쓴다', () => {
    expect(pixelsToSvg(drawPig(kotlin), '#67738a').match(/<path/g)).toHaveLength(1)
  })
})

describe('runs', () => {
  it('가로로 이어진 도트를 합친다', () => {
    expect(
      runs([
        [2, 0],
        [1, 0],
        [4, 0],
        [1, 1],
      ]),
    ).toBe('M1 0h2v1h-2zM4 0h1v1h-1zM1 1h1v1h-1z')
  })
})
