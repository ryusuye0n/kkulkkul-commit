// README는 SVG를 <img>로만 보여 준다. 진짜 브라우저에서 같은 방식으로 띄워 도트가 제대로 나오는지 본다.
import { expect, type Page, test } from '@playwright/test'
import { textToSvg } from '../src/glyphs.ts'
import { PIGS } from '../src/pigs.ts'
import { drawPig, pixelsToSvg, SPRITE_HEIGHT, SPRITE_WIDTH } from '../src/sprite.ts'

const svg = (width: number, height: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges">${body}</svg>`

/** 이미지로 띄운 뒤 칠해진 칸을 `x,y` → 색으로 돌려준다. 이미지가 깨지면 실패한다. */
async function paint(page: Page, images: string[]): Promise<Record<string, string>[]> {
  await page.setContent(
    images.map((image) => `<img src="data:image/svg+xml,${encodeURIComponent(image)}">`).join(''),
  )
  return page.evaluate(async () => {
    const results: Record<string, string>[] = []
    for (const image of document.querySelectorAll('img')) {
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth
      canvas.height = image.naturalHeight
      const context = canvas.getContext('2d')
      if (!context) throw new Error('canvas를 쓸 수 없다')
      context.drawImage(image, 0, 0)
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
      const cells: Record<string, string> = {}
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue
        const hex = [...data.slice(i, i + 3)].map((v) => v.toString(16).padStart(2, '0')).join('')
        cells[`${(i / 4) % canvas.width},${Math.floor(i / 4 / canvas.width)}`] = `#${hex}`
      }
      results.push(cells)
    }
    return results
  })
}

test('돼지 66종이 이미지로 뜨고 모든 도트의 색이 그림과 같다', async ({ page }) => {
  const pigs = PIGS.map((pig) => drawPig(pig))
  const painted = await paint(
    page,
    pigs.map((pixels) => svg(SPRITE_WIDTH, SPRITE_HEIGHT, pixelsToSvg(pixels))),
  )
  for (const [index, pixels] of pigs.entries()) {
    expect(painted[index], PIGS[index]?.name).toEqual(Object.fromEntries(pixels))
  }
})

test('도트 글씨가 폰트 없이 이미지 안에 나온다', async ({ page }) => {
  const text = textToSvg('꿀꿀커밋', { x: 0, y: 0, size: 11, color: '#2b1d24' })
  const [cells = {}] = await paint(page, [svg(60, 16, text)])
  expect(Object.keys(cells).length).toBeGreaterThan(60)
  expect(new Set(Object.values(cells))).toEqual(new Set(['#2b1d24']))
})
