// 도감 사이트를 진짜 브라우저에서 눌러 본다. GitHub 응답은 모두 흉내 낸다.
import { expect, type Page, type Route, test } from '@playwright/test'
import { END, START } from '../src/readme.ts'
import { type DexRecord, formatRecord } from '../src/record.ts'
import { formatSettings, parseSettings } from '../src/settings.ts'
import { WORKFLOW, WORKFLOW_FILE } from '../src/workflow.ts'
import { dexRecord } from '../test/fixtures.ts'

const SITE = 'http://localhost:4173/'
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }

async function enter(page: Page, login: string) {
  await page.getByLabel('GitHub 아이디').fill(login)
  await page.getByRole('button', { name: '내 돼지 보기' }).click()
}

async function visit(
  page: Page,
  { record = dexRecord(), readme = `${START}${END}`, login = 'me' } = {},
) {
  const problems: string[] = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text())
  })
  await page.route('https://raw.githubusercontent.com/**', (route) =>
    route.fulfill({
      headers: CORS,
      body: route.request().url().endsWith('dex.json') ? formatRecord(record) : readme,
    }),
  )
  const events: string[] = []
  await page.route(`${SITE}api/stats`, (route) => {
    // sendBeacon(ping)으로 보내면 Firefox에서 서버가 받지 않는다.
    expect(route.request().resourceType()).toBe('fetch')
    events.push(route.request().postData() ?? '')
    return route.fulfill({ status: 204 })
  })
  await page.goto(SITE)
  if (login) await enter(page, login)
  return { problems, events }
}

const openPanel = (page: Page, name: '돼지' | '배경' | '카드') =>
  page.locator('#panels').getByRole('button', { name }).click()

const yaml = async (page: Page) => parseSettings((await page.locator('#yaml').textContent()) ?? '')

test('고른 돼지, 배경, 표시 여부가 바로 보이고 설정에 담긴다', async ({ page }) => {
  const { problems, events } = await visit(page)
  await expect(page.getByRole('heading', { name: 'me의 돼지 도감' })).toBeVisible()
  await expect(page.locator('#count')).toHaveText('3 / 10')
  await expect(page.locator('#farm .turn2')).toBeVisible()
  await expect(page.locator('#changed')).toHaveText('지금 프로필과 같아요')

  await page.locator('#dex [data-toggle=ghost]').click()
  await expect(page.locator('#toast')).toHaveText('유령 돼지가 농장에 왔어요')
  await expect(page.locator('#farm title')).toContainText('유령 돼지(산책)')
  await page.getByRole('button', { name: '기본 돼지 농장에서 빼기' }).click()
  await expect(page.locator('#farm title')).not.toContainText('기본 돼지')
  await openPanel(page, '배경')
  await page.getByRole('button', { name: '가을' }).click()
  await expect(page.locator('#farm title')).toContainText('가을 돼지 농장')

  await page.locator('#dex [data-open=ghost]').click()
  await page.getByRole('button', { name: '능력치 카드 대표로' }).click()
  await page.keyboard.press('Escape')
  await openPanel(page, '카드')
  await page.getByRole('switch', { name: '능력치 카드' }).click()
  await expect(page.locator('#card')).toHaveClass('off')
  await expect(page.locator('#changed')).toHaveText('아직 저장하지 않았어요')

  await page.getByRole('button', { name: '프로필에 저장' }).click()
  expect(await yaml(page)).toEqual({
    name: '농장주',
    pig: '유령 돼지',
    card: '끄기',
    farm: '켜기',
    background: '가을',
    max: '3',
    rest: '비워두기',
    pigs: ['유령 돼지', '선비 돼지', 'Dart 돼지'],
  })
  await page.getByText('직접 저장하기').click()
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.context().route('https://github.com/**', (route) => route.fulfill({ body: 'GitHub' }))
  const opened = page.context().waitForEvent('page')
  await page.getByRole('button', { name: '복사하고 열기' }).click()
  await expect(await opened).toHaveURL('https://github.com/me/me/edit/HEAD/pigs.yml')
  await page.bringToFront()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  // Windows는 클립보드의 줄바꿈을 바꾼다.
  expect(copied.replaceAll('\r\n', '\n')).toBe(await page.locator('#yaml').textContent())
  // 여러 번 골라도 한 번만 세고, 무엇을 골랐는지는 보내지 않는다.
  await expect.poll(() => events).toEqual(['visit', 'open', 'try', 'copy'])
  expect(problems).toEqual([])
})

test('못 모은 돼지는 카드만 보이고 농장에 보낼 수 없다', async ({ page }) => {
  await visit(page)
  await page.getByRole('button', { name: '언어 1/40' }).click()
  await expect(page.locator('#dex .tile')).toHaveCount(40)
  await expect(page.locator('#dex .tile').first()).toContainText('Dart 돼지')
  await page.locator('[data-open=kotlin]').click()
  await expect(page.locator('#acts')).toHaveText(
    '아직 못 만났어요. 조건을 채우면 농장에 보낼 수 있어요.',
  )
})

test('돼지 카드가 마우스를 따라 기울어도 창에 스크롤바가 생기지 않는다', async ({ page }) => {
  await visit(page)
  await page.locator('#dex [data-open=ghost]').click()
  // 모서리 끝을 짚으면 카드가 기울면서 마우스가 카드 밖으로 나가 버린다.
  await page.locator('#big').hover({ position: { x: 60, y: 60 } })
  await expect(page.locator('#big')).toHaveAttribute('style', /rotateY\(-/)
  await expect(page.locator('#pig')).toHaveCSS('overflow', 'visible')
})

test('돼지 카드를 보는 동안 뒤의 도감은 스크롤되지 않는다', async ({ page }) => {
  await visit(page)
  const top = () => page.evaluate(() => window.scrollY)
  await page.getByRole('button', { name: '언어 1/40' }).click()
  await page.locator('#dex .tile').first().hover()
  await page.mouse.wheel(0, 300)
  await expect.poll(top).toBeGreaterThan(0)
  await page.locator('#dex [data-open=typescript]').click()
  await expect(page.locator('#pig')).toBeVisible()
  const before = await top()
  await page.locator('#big').hover()
  await page.mouse.wheel(0, 300)
  await page.waitForTimeout(300)
  expect(await top()).toBe(before)
  await page.keyboard.press('Escape')
  await expect(page.locator('#pig')).toBeHidden()
  await page.locator('#dex [data-open=typescript]').hover()
  await page.mouse.wheel(0, 300)
  await expect.poll(top).toBeGreaterThan(before)
})

test('남의 기록에 적힌 글자는 코드로 실행되지 않는다', async ({ page }) => {
  const record = dexRecord()
  const evil = '<img src=x onerror="document.title=1">'
  record.card.name = evil
  record.settings.name = evil
  await visit(page, { record })
  await expect(page.locator('#card')).toContainText('<img')
  await page.getByRole('button', { name: '프로필에 저장' }).click()
  await expect(page.locator('img')).toHaveCount(0)
})

test('기록이 없거나 아이디가 이상하면 다시 적게 한다', async ({ page }) => {
  await page.route('https://raw.githubusercontent.com/**', (route) =>
    route.fulfill({ status: 404, headers: CORS }),
  )
  await page.goto(SITE)
  await enter(page, 'nobody')
  await expect(page.locator('#message')).toHaveText('nobody의 프로필에는 아직 돼지가 없어요.')
  await page.getByRole('button', { name: '다른 아이디 보기' }).click()
  await expect(page.getByLabel('GitHub 아이디')).toBeVisible()
  await enter(page, '../evil')
  await expect(page.locator('#message')).toHaveText('GitHub 아이디를 다시 확인해 주세요.')
})

test('남의 프로필에서 돼지를 눌러도 남의 도감이 아니라 내 도감이 열린다', async ({ page }) => {
  await visit(page, { login: '' })
  await page.goto(`${SITE}?user=hikeong`)
  await expect(page.getByLabel('GitHub 아이디')).toHaveValue('')
  await expect(page.locator('#ranch')).toBeHidden()
  await expect(page).toHaveURL(SITE)

  await enter(page, 'me')
  await expect(page.getByRole('heading', { name: 'me의 돼지 도감' })).toBeVisible()
  await page.goto(`${SITE}?user=hikeong`)
  await expect(page.getByRole('heading', { name: 'me의 돼지 도감' })).toBeVisible()

  await page.getByRole('button', { name: '다른 아이디 보기' }).click()
  await expect(page.getByLabel('GitHub 아이디')).toBeVisible()
  await expect(page.locator('#ranch')).toBeHidden()
})

test('첫 화면에서 로그인하면 내 도감이 열리고 저장할 때 다시 묻지 않는다', async ({ page }) => {
  await fakeGitHub(page)
  await visit(page, { login: '' })
  await page.getByRole('button', { name: 'GitHub으로 로그인하기' }).click()
  await expect(page.getByRole('heading', { name: 'me의 돼지 도감' })).toBeVisible()
  await expect(page).toHaveURL(SITE)
  await openPanel(page, '배경')
  await page.getByRole('button', { name: '겨울' }).click()
  await page.getByRole('button', { name: '프로필에 저장' }).click()
  await expect(page.locator('#saving-title')).toHaveText('프로필로 가는 중이에요')
})

test('첫 화면에서 로그인하지 못하면 다시 하거나 아이디를 적게 한다', async ({ page }) => {
  await visit(page, { login: '' })
  await page.route('https://github.com/login/oauth/authorize?**', (route) =>
    route.fulfill({ status: 302, headers: { location: `${SITE}?error=access_denied` } }),
  )
  await page.getByRole('button', { name: 'GitHub으로 로그인하기' }).click()
  await expect(page.locator('#message')).toContainText('로그인하지 못했어요')
  await expect(page.getByLabel('GitHub 아이디')).toBeVisible()
})

test('첫 화면에서 아이디를 적고 들어가도 한 번 들어온 것으로 센다', async ({ page }) => {
  const { events } = await visit(page)
  await expect(page.locator('#ranch')).toBeVisible()
  await expect.poll(() => events).toEqual(['visit', 'open'])
})

/** 로그인과 저장을 흉내 낸다. 저장한 내용은 stored에 남는다. */
async function fakeGitHub(
  page: Page,
  { canWrite = true, me = 'me', current = formatSettings(dexRecord().settings) } = {},
) {
  const stored: { text?: string; tokens: string[] } = { tokens: [] }
  await page.route('https://github.com/login/oauth/authorize?**', (route) => {
    const query = new URL(route.request().url()).searchParams
    const back = new URL(query.get('redirect_uri') ?? '')
    back.search = `?code=abc&state=${query.get('state')}`
    return route.fulfill({ status: 302, headers: { location: back.href } })
  })
  await page.route(`${SITE}api/login`, (route) =>
    route.fulfill({ headers: CORS, json: { token: 'secret' } }),
  )
  const file = (text: string) => ({ sha: '1', content: Buffer.from(text).toString('base64') })
  await page.route('https://api.github.com/**', (route: Route) => {
    const request = route.request()
    const cors = { ...CORS, 'access-control-allow-methods': '*' }
    if (request.method() === 'OPTIONS') {
      return route.fulfill({
        status: 204,
        headers: { ...cors, 'access-control-allow-headers': 'authorization, accept' },
      })
    }
    stored.tokens.push(request.headers().authorization ?? '')
    const reply = (json: object, status = 200) => route.fulfill({ status, headers: cors, json })
    if (request.url().endsWith('/user')) return reply({ login: me })
    if (request.url().endsWith('/repos/me/me')) return reply({ id: 22, owner: { id: 11 } })
    if (request.method() === 'PUT') {
      if (!canWrite) return reply({}, 403)
      const { content } = request.postDataJSON() as { content: string }
      stored.text = Buffer.from(content, 'base64').toString()
      return reply({})
    }
    if (request.url().endsWith('pigs.yml')) return reply(file(stored.text ?? current))
    const settings = parseSettings(stored.text ?? '')
    const visible = { card: settings.card !== '끄기', farm: settings.farm === '켜기' }
    const record: DexRecord = dexRecord({ settings, visible, picked: ['ghost'] })
    return reply(file(formatRecord(record)))
  })
  return stored
}

test('로그인하고 돌아오면 고른 것이 바로 저장되고 반영될 때까지 알려 준다', async ({ page }) => {
  const stored = await fakeGitHub(page)
  const { problems, events } = await visit(page)
  await page.getByRole('switch', { name: '농장' }).click()
  await page.getByRole('button', { name: '프로필에 저장' }).click()
  await page.getByRole('button', { name: 'GitHub 로그인' }).click()
  await expect(page.locator('#saving-title')).toHaveText('프로필로 가는 중이에요')
  await expect(page.locator('#manual')).toBeHidden()
  await expect(page).toHaveURL(SITE)
  expect(stored.text).toBe(formatSettings({ ...dexRecord().settings, farm: '끄기' }))
  expect(new Set(stored.tokens)).toEqual(new Set(['Bearer secret']))
  await expect(page.locator('#saving-title')).toHaveText('프로필이 바뀌었어요!', {
    timeout: 15_000,
  })
  await expect(page.locator('#changed')).toHaveText('지금 프로필과 같아요')
  await expect(page.locator('#farm')).toHaveClass('off')
  // 토큰은 브라우저에 남기지 않는다.
  expect(
    await page.evaluate(() => [...Object.keys(sessionStorage), ...Object.keys(localStorage)]),
  ).toEqual(['kkulkkul-sent', 'kkulkkul-login'])
  expect(await page.evaluate(() => sessionStorage.getItem('kkulkkul-sent'))).not.toContain('secret')
  expect(await page.evaluate(() => localStorage.getItem('kkulkkul-login'))).toBe('me')
  expect(events).toEqual(['visit', 'open', 'try', 'save'])
  expect(problems).toEqual([])
})

test('반영을 기다리는 동안 더 고르고 저장해도 둘 다 저장되고, 직접 고친 설정은 남는다', async ({
  page,
}) => {
  const current = '이름: 방금 바꾼 이름\n농장: 켜기\n'
  const stored = await fakeGitHub(page, { current })
  await visit(page)
  await openPanel(page, '배경')
  await page.getByRole('button', { name: '겨울' }).click()
  await page.getByRole('button', { name: '프로필에 저장' }).click()
  await page.getByRole('button', { name: 'GitHub 로그인' }).click()
  await expect(page.locator('#saving-title')).toHaveText('프로필로 가는 중이에요')
  expect(stored.text).toBe(`${current}배경: 겨울\n`)
  await page.locator('#saving [data-close]').click()
  await openPanel(page, '배경')
  await page.getByRole('button', { name: '봄' }).click()
  await openPanel(page, '카드')
  await page.getByRole('switch', { name: '카드' }).click()
  await page.getByRole('button', { name: '프로필에 저장' }).click()
  await expect
    .poll(() => parseSettings(stored.text ?? ''))
    .toEqual({ name: '방금 바꾼 이름', farm: '켜기', card: '끄기', background: '봄' })
  await expect(page.locator('#saving-title')).toHaveText('프로필이 바뀌었어요!', {
    timeout: 15_000,
  })
  await expect(page.locator('#changed')).toHaveText('지금 프로필과 같아요')
})

test('설정은 한 번에 하나씩만 펼쳐진다', async ({ page }) => {
  await visit(page)
  const parts = { 돼지: '#pen', 배경: '#themes', 카드: '#card' } as const
  await expect(page.locator('#pen')).toBeVisible()
  for (const name of ['배경', '카드', '돼지'] as const) {
    await openPanel(page, name)
    for (const [other, part] of Object.entries(parts)) {
      await expect(page.locator(part), `${name}: ${other}`).toBeVisible({ visible: other === name })
    }
  }
})

test('배경을 없음으로 고르면 돼지가 정한 공간을 돌아다닌다', async ({ page }) => {
  await visit(page)
  await openPanel(page, '배경')
  await expect(page.locator('#space')).toBeHidden()
  await page.getByRole('button', { name: '없음' }).click()
  await expect(page.getByRole('button', { name: '없음' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('slider', { name: '너비' }).fill('600')
  await page.getByRole('slider', { name: '높이' }).fill('300')
  await expect(page.locator('#farm > svg')).toHaveAttribute('viewBox', '0 0 1200 600')

  const pig = page.locator('#farm .move0')
  const spot = () =>
    pig.evaluate((node) => {
      const { e, f } = new DOMMatrix(getComputedStyle(node).transform)
      return [e, f]
    })
  await expect.poll(async () => (await spot())[0], { timeout: 15_000 }).not.toBe(0)
  await expect.poll(async () => (await spot())[1], { timeout: 15_000 }).not.toBe(0)
  // 걷는 동안에는 다리가 움직인다.
  expect(await pig.evaluate((node) => getComputedStyle(node).getPropertyValue('--walk'))).toBe('1')

  await page.getByRole('button', { name: '프로필에 저장' }).click()
  expect(await yaml(page)).toMatchObject({ background: '없음', width: '600', height: '300' })
})

test('다른 사람의 아이디가 적힌 기록은 열지 않는다', async ({ page }) => {
  await visit(page, { record: dexRecord({ login: 'victim' }) })
  await expect(page.locator('#message')).toContainText('me의 돼지 기록을 읽지 못했어요')
  await expect(page.locator('#ranch')).toBeHidden()
})

/** 처음에는 꿀꿀커밋이 없고, 워크플로를 올린 뒤에 기록이 생기는 프로필 */
async function fakeNewProfile(page: Page, { hasRepo = true, canWrite = true } = {}) {
  const files: Record<string, string> = {}
  const state = { files, hasRepo, canWrite }
  await fakeGitHub(page)
  await page.route('https://raw.githubusercontent.com/**', (route) =>
    route.fulfill({ status: 404, headers: CORS }),
  )
  await page.route('https://api.github.com/repos/**', (route) => {
    const request = route.request()
    if (request.method() === 'OPTIONS') return route.fallback()
    const reply = (json: object, status = 200) => route.fulfill({ status, headers: CORS, json })
    const path = request.url().split('/repos/me/me')[1] ?? ''
    if (path === '') {
      return state.hasRepo ? reply({ id: 22, owner: { id: 11 }, private: false }) : reply({}, 404)
    }
    const name = path.replace('/contents/', '')
    if (request.method() === 'PUT') {
      if (!state.canWrite) return reply({}, 403)
      const { content } = request.postDataJSON() as { content: string }
      files[name] = Buffer.from(content, 'base64').toString()
      return reply({}, 201)
    }
    if (name.endsWith('dex.json') && files[WORKFLOW_FILE]) {
      const content = Buffer.from(formatRecord(dexRecord())).toString('base64')
      return reply({ sha: '1', content })
    }
    return reply({}, 404)
  })
  return state
}

test('돼지가 없는 프로필은 사이트에서 바로 데려온다', async ({ page }) => {
  const { files } = await fakeNewProfile(page)
  const events: string[] = []
  await page.route(`${SITE}api/stats`, (route) => {
    events.push(route.request().postData() ?? '')
    return route.fulfill({ status: 204 })
  })
  await page.goto(SITE)
  await enter(page, 'me')
  await expect(page.locator('#message')).toHaveText('me의 프로필에는 아직 돼지가 없어요.')
  await expect(page.locator('#ask')).toBeHidden()
  await page.getByRole('button', { name: '돼지 데려오기' }).click()
  await page.getByRole('button', { name: 'GitHub 로그인' }).click()
  await expect(page.locator('#saving-title')).toHaveText('돼지를 부르고 있어요')
  await expect(page.locator('#manual')).toBeHidden()
  expect(files).toEqual({ 'README.md': `${START}\n${END}\n`, [WORKFLOW_FILE]: WORKFLOW })
  await expect.poll(() => events).toContain('install me')
  await expect(page.locator('#saving-title')).toHaveText('돼지가 도착했어요!', { timeout: 15_000 })
  await page.getByRole('button', { name: '돼지 고르기' }).click()
  await expect(page.getByRole('heading', { name: 'me의 돼지 도감' })).toBeVisible()
  // 이어서 저장할 때 다시 로그인하지 않는다.
  await openPanel(page, '배경')
  await page.getByRole('button', { name: '겨울' }).click()
  await page.getByRole('button', { name: '프로필에 저장' }).click()
  await expect(page.locator('#saving-title')).toHaveText('프로필로 가는 중이에요')
  expect(files['pigs.yml']).toContain('배경: 겨울')
})

test('프로필 레포가 없거나 허락하지 않았으면 할 일을 알려 주고 이어서 한다', async ({ page }) => {
  const state = await fakeNewProfile(page, { hasRepo: false, canWrite: false })
  await page.goto(SITE)
  await enter(page, 'me')
  await page.getByRole('button', { name: '돼지 데려오기' }).click()
  await page.getByRole('button', { name: 'GitHub 로그인' }).click()
  await expect(page.getByRole('link', { name: '레포 만들기' })).toHaveAttribute(
    'href',
    'https://github.com/new?name=me&visibility=public',
  )
  state.hasRepo = true
  await page.getByRole('button', { name: '만들었어요' }).click()
  await page.route('https://github.com/apps/**', (route) =>
    route.fulfill({ status: 302, headers: { location: `${SITE}?installation_id=1` } }),
  )
  const allow = page.getByRole('button', { name: 'GitHub에서 허락하기' })
  await expect(allow).toBeVisible()
  state.canWrite = true
  await allow.click()
  await expect(page.locator('#saving-title')).toHaveText('돼지가 도착했어요!', { timeout: 15_000 })
})

test('저장할 수 없으면 이유와 할 일을 알려 준다', async ({ page }) => {
  await fakeGitHub(page, { canWrite: false })
  await visit(page)
  await openPanel(page, '배경')
  await page.getByRole('button', { name: '겨울' }).click()
  await page.getByRole('button', { name: '프로필에 저장' }).click()
  await page.getByRole('button', { name: 'GitHub 로그인' }).click()
  await expect(page.getByRole('button', { name: 'GitHub에서 허락하기' })).toBeVisible()

  await page.goto(`${SITE}?code=stolen&state=wrong`)
  await expect(page.locator('#ranch')).toBeVisible()
  await expect(page.locator('#saving')).toBeHidden()
})

test('허락하러 갈 때 조직을 고르지 않고 프로필 레포로 바로 간다', async ({ page }) => {
  await fakeGitHub(page, { canWrite: false })
  await visit(page)
  await openPanel(page, '배경')
  await page.getByRole('button', { name: '겨울' }).click()
  await page.getByRole('button', { name: '프로필에 저장' }).click()
  await page.getByRole('button', { name: 'GitHub 로그인' }).click()
  await page.route('https://github.com/apps/**', (route) => route.fulfill({ body: '설치' }))
  await page.getByRole('button', { name: 'GitHub에서 허락하기' }).click()
  await expect(page).toHaveURL(
    /\/installations\/new\/permissions\?suggested_target_id=11&repository_ids\[\]=22$/,
  )
})

test('복사가 막힌 브라우저에서는 설정을 직접 복사하게 보여 준다', async ({ page }) => {
  await visit(page)
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('막힘'))
  })
  await page.getByRole('button', { name: '프로필에 저장' }).click()
  await page.getByText('직접 저장하기').click()
  await page.getByRole('button', { name: '복사하고 열기' }).click()
  await expect(page.locator('#yaml')).toBeVisible()
  await expect(page.getByRole('link', { name: 'pigs.yml 열기' })).toHaveAttribute(
    'href',
    'https://github.com/me/me/edit/HEAD/pigs.yml',
  )
})

test('README에 표시가 없으면 저장한 뒤 넣을 두 줄을 보여 준다', async ({ page }) => {
  await fakeGitHub(page)
  await visit(page, { readme: '# 안녕' })
  await openPanel(page, '배경')
  await page.getByRole('button', { name: '겨울' }).click()
  await page.getByRole('button', { name: '프로필에 저장' }).click()
  await page.getByRole('button', { name: 'GitHub 로그인' }).click()
  await expect(page.locator('#marks')).toBeVisible({ timeout: 15_000 })
  await expect(page.locator('#marks')).toHaveText(`${START}\n${END}`)
  await expect(page.locator('#saving-title')).toHaveText('하나만 더 하면 돼요')
})

test('카드와 농장을 둘 다 끄면 프로필에 안 보인다고 알려 준다', async ({ page }) => {
  await fakeGitHub(page)
  await visit(page)
  await page.getByRole('switch', { name: '농장' }).click()
  await openPanel(page, '카드')
  await page.getByRole('switch', { name: '카드' }).click()
  await page.getByRole('button', { name: '프로필에 저장' }).click()
  await page.getByRole('button', { name: 'GitHub 로그인' }).click()
  await expect(page.locator('#saving-text')).toContainText('돼지는 안 보여요', {
    timeout: 15_000,
  })
})

test('기다리다 창을 닫으면 다시 띄우지 않고 짧게 알려 준다', async ({ page }) => {
  await fakeGitHub(page)
  await visit(page)
  await openPanel(page, '배경')
  await page.getByRole('button', { name: '겨울' }).click()
  await page.getByRole('button', { name: '프로필에 저장' }).click()
  await page.getByRole('button', { name: 'GitHub 로그인' }).click()
  await expect(page.locator('#saving-title')).toHaveText('프로필로 가는 중이에요')
  await page.getByRole('button', { name: '닫기' }).click()
  await expect(page.locator('#toast')).toHaveText('프로필이 바뀌었어요!', { timeout: 15_000 })
  await expect(page.locator('#saving')).toBeHidden()
})

for (const width of [320, 360, 768, 1440]) {
  test(`너비 ${width}에서 가로로 넘치지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await visit(page)
    await expect(page.locator('#dex .tile').first()).toBeVisible()
    const overflow = () =>
      page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(await overflow()).toBe(0)
    await page.getByRole('button', { name: '프로필에 저장' }).click()
    const box = await page.locator('#saving .board').boundingBox()
    expect(box?.x).toBeGreaterThanOrEqual(0)
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width)
  })
}

test('주인 계정으로 로그인해야 이용 통계를 본다', async ({ page }) => {
  const numbers = { people: 12, count: 1234 }
  const none = { people: 0, count: 0 }
  const day = (date: string, visit = none) => ({
    day: date,
    visit,
    open: none,
    try: none,
    install: none,
    save: none,
    copy: none,
  })
  await fakeGitHub(page)
  let isOwner = false
  await page.route(`${SITE}api/report`, (route) => {
    expect(route.request().postDataJSON()).toEqual({ code: 'abc', verifier: expect.any(String) })
    return isOwner
      ? route.fulfill({ json: { days: [day('2026-12-30', numbers), day('2026-12-29')] } })
      : route.fulfill({ status: 403 })
  })
  await page.goto(`${SITE}stats.html`)
  const login = page.getByRole('button', { name: 'GitHub으로 로그인' })
  await login.click()
  await expect(page.locator('#message')).toHaveText('이 계정으로는 볼 수 없어요.')
  await expect(page.locator('#result')).toBeHidden()
  isOwner = true
  await login.click()
  await expect(page.locator('#today div').first()).toHaveText('들어옴121,234번')
  await expect(page.locator('#days tr')).toHaveText(['12월 30일121,234번00000', '12월 29일000000'])
  await expect(page).toHaveURL(`${SITE}stats.html`)
  await page.goto(`${SITE}stats.html?code=stolen&state=wrong`)
  await expect(page.locator('#message')).toContainText('다시 로그인해 주세요')
})

for (const width of [320, 390, 768]) {
  test(`너비 ${width}에서 통계 숫자가 커져도 겹치거나 잘리지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    const numbers = { people: 123_456, count: 1_234_567 }
    const names = ['visit', 'open', 'try', 'install', 'save', 'copy']
    const events = Object.fromEntries(names.map((name) => [name, numbers]))
    await fakeGitHub(page)
    await page.route(`${SITE}api/report`, (route) =>
      route.fulfill({ json: { days: [{ day: '2026-12-30', ...events }] } }),
    )
    await page.goto(`${SITE}stats.html`)
    await page.getByRole('button', { name: 'GitHub으로 로그인' }).click()
    await expect(page.locator('#result')).toBeVisible()
    const crossings = await page.locator('#result :is(b, small)').evaluateAll((elements) => {
      const boxes = elements.map((element) => {
        const range = document.createRange()
        range.selectNodeContents(element)
        return range.getBoundingClientRect()
      })
      return boxes.filter(
        (box, index) =>
          box.right > window.innerWidth ||
          boxes.some(
            (other, at) =>
              at > index &&
              Math.min(box.right, other.right) - Math.max(box.left, other.left) > 1 &&
              Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top) > 8,
          ),
      ).length
    })
    expect(crossings).toBe(0)
  })
}
