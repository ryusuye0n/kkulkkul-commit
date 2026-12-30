// README는 SVG를 <img>로만 보여 준다. 진짜 브라우저에서 같은 방식으로 띄워 도트가 제대로 나오는지 본다.
import { expect, type Page, test } from '@playwright/test'
import { CARD_HEIGHT, CARD_WIDTH, drawCard } from '../src/card.ts'
import { layOut, MAX_PIGS } from '../src/farm-layout.ts'
import { drawFarm } from '../src/farm-view.ts'
import { textToSvg } from '../src/glyphs.ts'
import { drawPigCard, drawTile } from '../src/pig-card.ts'
import { findPig, PIGS } from '../src/pigs.ts'
import { drawPig, pixelsToSvg, SPRITE_HEIGHT, SPRITE_WIDTH } from '../src/sprite.ts'
import { pigEntry } from '../test/fixtures.ts'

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
      const context = canvas.getContext('2d', { willReadFrequently: true })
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

test('글씨가 글꼴 없이 이미지 안에 나온다', async ({ page }) => {
  const text = textToSvg('꿀꿀커밋', { x: 0, y: 0, font: 'do-hyeon', size: 14, color: '#2b1d24' })
  const [cells = {}] = await paint(page, [svg(60, 16, text)])
  expect(Object.keys(cells).length).toBeGreaterThan(60)
  expect(Object.values(cells)).toContain('#2b1d24')
})

test('능력치 카드가 이미지로 뜨고 글자와 돼지가 제자리에 있다', async ({ page }) => {
  const pig = findPig('kotlin')
  if (!pig) throw new Error('Kotlin 돼지가 없다')
  const card = drawCard({
    ability: {
      stats: { 먹성: 88, 꾸준함: 91, 해결력: 79, 협동심: 72, 잡식성: 83, 청소력: 90 },
      overall: 84,
      best: '꾸준함',
      type: '새벽형',
    },
    pig,
    state: '산책',
    metCount: 18,
    name: '<돼지> & 농장주',
  })
  const [cells = {}] = await paint(page, [card])
  // 카드는 이미지 맨 아래까지 꽉 찬다.
  expect(cells[`${CARD_WIDTH / 2},${CARD_HEIGHT - 1}`]).toBe('#2b1d24')
  // 귀 사이와 아래 모서리는 투명하다.
  expect(cells['240,8']).toBeUndefined()
  expect(cells['40,700']).toBeUndefined()
  for (const [key, color] of drawPig(pig)) {
    const [x = 0, y = 0] = key.split(',').map(Number)
    expect(cells[`${52 + x * 9 + 4},${89 + y * 9 + 4}`], key).toBe(color)
  }
  // 가장 높은 능력치만 어두운 칸에 노란 숫자로 나온다.
  const yellow = Object.entries(cells).filter(([, color]) => color === '#ffd24a')
  const rows = yellow.map(([key]) => Number(key.split(',')[1]))
  expect(Math.min(...rows)).toBeGreaterThan(490)
  expect(Math.max(...rows)).toBeLessThan(537)
})

test('도감 칸과 돼지 카드가 이미지로 뜨고, 못 만난 돼지는 그림자로만 보인다', async ({ page }) => {
  const pig = findPig('go')
  if (!pig) throw new Error('Go 돼지가 없다')
  const met = pigEntry(pig, { metOn: '2026-05-07' })
  const unmet = pigEntry(pig)
  const painted = await paint(page, [
    drawTile(met),
    drawTile(unmet),
    drawPigCard(met),
    drawPigCard(unmet),
  ])
  /** 풍경이 놓인 자리와 한 칸의 크기 */
  const places = [
    { left: 1, top: 1, cell: 332 / 42 },
    { left: 41.85, top: 99.9, cell: 8.1 },
  ]
  for (const [index, cells] of painted.entries()) {
    const { left, top, cell } = places[index < 2 ? 0 : 1] ?? { left: 0, top: 0, cell: 1 }
    for (const [key, color] of drawPig(pig)) {
      const [x = 0, y = 0] = key.split(',').map(Number)
      // 카드 오른쪽은 반짝임이 덮어서 색이 밝아진다.
      if (index === 2 && x > 14) continue
      const at = [left + (7 + x + 0.5) * cell, top + (6 + y + 0.5) * cell].map(Math.floor)
      expect(cells[at.join(',')], `${index}번 ${key}`).toBe(index % 2 === 0 ? color : '#67738a')
    }
  }
  // 도감 칸의 오른쪽과 아래 여백은 투명하다.
  expect(painted[0]?.['343,100']).toBeUndefined()
  expect(painted[0]?.['100,371']).toBeUndefined()
  expect(painted[2]?.['423,644']).toBe('#2b1d24')
})

test('농장이 이미지로 뜨고, 이미지 안에서 돼지가 걷고 눈이 내린다', async ({ page }) => {
  const pig = findPig('go')
  if (!pig) throw new Error('Go 돼지가 없다')
  const farm = drawFarm([pigEntry(pig)], '겨울')
  // 움직임을 빼면 돼지가 시안의 자리에 서 있다.
  const [cells = {}] = await paint(page, [farm.replace(/<style>.*<\/style>/, '')])
  const [slot] = layOut(1)
  for (const [key, color] of drawPig(pig)) {
    const [x = 0, y = 0] = key.split(',').map(Number)
    const at = [(slot?.x ?? 0) + x * 8 + 4, (slot?.y ?? 0) + y * 8 + 4]
    // 눈송이가 덮은 칸은 건너뛴다.
    if (['#ffffff', '#e2ecf8'].includes(cells[at.join()] ?? '')) continue
    expect(cells[at.join()], key).toBe(color)
  }

  await page.setViewportSize({ width: 1360, height: 736 })
  await page.setContent(
    `<body style="margin:0"><img src="data:image/svg+xml,${encodeURIComponent(farm)}">`,
  )
  const look = async (clip: { x: number; y: number; width: number; height: number }) =>
    (await page.screenshot({ clip })).toString('base64')
  const sky = { x: 300, y: 0, width: 600, height: 200 }
  const ground = { x: 170, y: 380, width: 1100, height: 210 }
  const before = [await look(sky), await look(ground)]
  await expect.poll(() => look(sky)).not.toBe(before[0])
  await expect.poll(() => look(ground)).not.toBe(before[1])
})

test('움직임을 줄이도록 설정한 사람에게는 농장이 멈춰 있다', async ({ playwright, channel }) => {
  // reducedMotion 흉내는 이미지 안까지 닿지 않아서 브라우저 설정으로 켠다.
  const browser = await playwright.chromium.launch({
    channel,
    args: ['--force-prefers-reduced-motion'],
  })
  const page = await browser.newPage({ reducedMotion: null })
  const farm = drawFarm(
    PIGS.slice(0, 6).map((pig) => pigEntry(pig)),
    '겨울',
  )
  await page.setContent(`<img src="data:image/svg+xml,${encodeURIComponent(farm)}">`)
  await page.waitForTimeout(200)
  const before = await page.screenshot()
  await page.waitForTimeout(1500)
  expect(before.equals(await page.screenshot())).toBe(true)
  await browser.close()
})

test('몇 마리를 놓고 언제 보아도 같은 줄의 돼지끼리 닿지 않는다', async ({ page }) => {
  for (let count = 2; count <= MAX_PIGS; count++) {
    const pigs = PIGS.filter(({ body }) => body !== 'ham').slice(0, count)
    await page.setContent(
      `<body style="margin:0">${drawFarm(
        pigs.map((pig) => pigEntry(pig)),
        '여름',
      )}`,
    )
    const { touched, walked } = await page.evaluate((total) => {
      const animations = document.getAnimations()
      for (const animation of animations) animation.pause()
      const starts = new Set<string>()
      let touched = 0
      for (let time = 0; time < 60_000; time += 370) {
        for (const animation of animations) animation.currentTime = time
        const boxes = Array.from({ length: total }, (_, index) =>
          (document.querySelector(`.turn${index}`) as Element).getBoundingClientRect(),
        )
        starts.add(boxes.map(({ left }) => Math.round(left)).join())
        for (const [index, a] of boxes.entries()) {
          for (const b of boxes.slice(index + 1)) {
            const isSameRow = Math.abs(a.bottom - b.bottom) < 40
            if (isSameRow && a.left < b.right && b.left < a.right) touched++
          }
        }
      }
      return { touched, walked: starts.size }
    }, count)
    expect(touched, `${count}마리`).toBe(0)
    expect(walked, `${count}마리`).toBeGreaterThan(20)
  }
})
