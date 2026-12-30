import { createHash } from 'node:crypto'
import { expect, it } from 'vitest'
import { textToSvg } from '../src/glyphs.ts'
import { PIGS } from '../src/pigs.ts'
import { drawPig, pixelsToSvg, type SpriteOptions } from '../src/sprite.ts'

const hash = (svg: string) => createHash('sha256').update(svg).digest('hex').slice(0, 16)
const POSES: Record<string, SpriteOptions> = {
  서기: {},
  엎드리기: { lying: 'open' },
  잠자기: { lying: 'closed' },
  '왼쪽 보기': { flipLettering: true },
}

// 돼지 그림은 확정된 디자인이다. 이 테스트가 깨지면 스냅샷을 갱신하지 말고 그림이 왜 바뀌었는지 먼저 확인한다.
it('돼지 66종의 그림이 확정된 디자인과 같다', () => {
  const drawn = PIGS.map((pig) => [
    pig.name,
    Object.values(POSES)
      .map((pose) => hash(pixelsToSvg(drawPig(pig, pose))))
      .join(' '),
  ])
  expect(Object.fromEntries(drawn)).toMatchSnapshot()
})

it.each(['do-hyeon', 'plex-sans-kr'] as const)('%s 글씨 모양이 그대로다', (font) => {
  expect(textToSvg('꿀j,A', { x: 3, y: 5, font, size: 20, color: '#123456' })).toMatchSnapshot()
})
