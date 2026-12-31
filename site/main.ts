// 로그인하거나 직접 적은 아이디로 기록을 읽어 농장, 카드, 도감을 그리고, 고른 것을 바로 보여 준다.
import './style.css'
import { createClock } from '../src/calendar.ts'
import { drawCard } from '../src/card.ts'
import type { FarmPig } from '../src/farm.ts'
import { MAX_PIGS } from '../src/farm-layout.ts'
import { SPACE_LIMITS, type Space } from '../src/farm-roam.ts'
import {
  BACKGROUNDS,
  type Background,
  drawFarmScenery,
  FARM_COLUMNS,
  FARM_ROWS,
  NO_SCENERY,
  SEASONS,
  seasonOf,
} from '../src/farm-scenery.ts'
import { drawFarm, drawPigsOnly } from '../src/farm-view.ts'
import { describeMeeting, drawPigCard } from '../src/pig-card.ts'
import { type Kind, PIGS } from '../src/pigs.ts'
import { END, START } from '../src/readme.ts'
import { clipSettings, type DexRecord, parseRecord, RECORD_FILE } from '../src/record.ts'
import { drawScenery } from '../src/scenery.ts'
import { formatSettings, type Settings } from '../src/settings.ts'
import { drawPig, pixelsToSvg } from '../src/sprite.ts'
import type { Visibility } from '../src/visibility.ts'
import {
  findInstallUrl,
  finishLogin,
  readLogin,
  SaveError,
  type SaveProblem,
  saveSettings,
  setUpProfile,
  startLogin,
  waitForRecord,
} from './github.ts'
import { escapeHtml, FACES } from './glyphs.ts'
import { withSubject } from './josa.ts'
import {
  isAuto,
  isChanged,
  mergeSettings,
  type Plan,
  pickAutomatically,
  startPlan,
  togglePig,
  toggleVisible,
  toSettings,
  toYaml,
} from './plan.ts'
import { drawBackdrop, drawCrowd, drawStanding, GITHUB_MARK, pickCrowd } from './scene.ts'
import { track } from './track.ts'

const { VITE_GITHUB_CLIENT_ID: clientId, VITE_GITHUB_APP: app } = import.meta.env
const canLogin = Boolean(clientId && app)

const HOME = new URL('./', location.href.split('?')[0]).href
const today = seasonOf(createClock()(new Date()).day)
const SILHOUETTE = '#67738a'
const SHADOW = '<path fill="#b4c5de" d="M5 21h20v2h-20zM7 20h16v4h-16z"/>'
const MET_TAB = '모은 돼지'
const TABS = [MET_TAB, '습관', '언어', '방치', '희귀'] as const satisfies readonly (
  | Kind
  | typeof MET_TAB
)[]

function $<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id)
  if (!element) throw new Error(`#${id}가 없다`)
  return element as T
}

/** 보고 있는 프로필의 아이디 */
let owner = ''
/** 아직 꿀꿀커밋을 달지 않은 프로필이면 없다. */
let record: DexRecord
let plan: Plan
let tab: (typeof TABS)[number] = MET_TAB
/** 미리보기 아래에 펼쳐 둔 설정. 한 번에 하나만 보인다. */
const PANELS = ['pigs', 'scene', 'ability'] as const
let panel: (typeof PANELS)[number] = 'pigs'
let token: string | undefined
/** 저장하는 중에 또 누르지 못하게 한다. */
let isSaving = false
/** 저장한 것이 프로필에 반영되기를 기다리는 중이면 있다. */
let waiting: AbortController | undefined
/** 저장했지만 아직 기록에 없는 설정 */
let saved: Settings | undefined
/** README에 카드와 농장이 들어갈 자리가 있는지 */
let hasMarks = true

const isMet = ({ metOn }: FarmPig) => metOn !== null
const entryOf = (slug: string) => record.farm.find(({ pig }) => pig.slug === slug) as FarmPig
const inFarm = () => record.farm.filter(({ pig }) => plan.pigs.includes(pig.slug))
const inTab = (name: string) =>
  record.farm.filter((entry) => (name === MET_TAB ? isMet(entry) : entry.pig.kind === name))

function paintFarm() {
  const background = plan.background ?? today
  const isBare = background === NO_SCENERY
  $('farm').innerHTML = isBare ? drawPigsOnly(inFarm(), plan.space) : drawFarm(inFarm(), background)
  $('farm').classList.toggle('bare', isBare)
  $('space').hidden = !isBare
  $('farm').classList.toggle('off', !plan.visible.farm)
}

/** 날짜대로는 사계절을 한 칸씩 잘라 보여 준다. */
function drawTheme(background: Background | undefined): string {
  const quarter = FARM_COLUMNS / SEASONS.length
  let body: string
  if (background === NO_SCENERY) {
    const pig = pixelsToSvg(drawPig(entryOf(plan.lead).pig))
    body = `<path fill="#fff" d="M0 0h${FARM_COLUMNS}v${FARM_ROWS}H0z"/><g transform="translate(43 13) scale(3)">${pig}</g>`
  } else if (background) body = drawFarmScenery(background)
  else {
    body = SEASONS.map(
      (name, index) =>
        `<svg x="${index * quarter}" width="${quarter}" height="${FARM_ROWS}" viewBox="${index * quarter} 0 ${quarter} ${FARM_ROWS}">${drawFarmScenery(name)}</svg>`,
    ).join('')
  }
  return `<svg viewBox="0 0 ${FARM_COLUMNS} ${FARM_ROWS}" shape-rendering="crispEdges" aria-hidden="true">${body}</svg>`
}

function paintSpace() {
  for (const name of ['width', 'height'] as const) {
    const { min, max } = SPACE_LIMITS[name]
    const slider = $<HTMLInputElement>(name)
    Object.assign(slider, { min, max, step: 10 })
    slider.value = String(plan.space[name])
    $(`${name}-now`).textContent = slider.value
  }
}

function paintThemes() {
  $('themes').innerHTML = [undefined, ...BACKGROUNDS]
    .map(
      (name) =>
        `<li><button type="button" data-theme="${name ?? ''}" aria-pressed="${name === plan.background}">${drawTheme(name)}${name ?? '날짜대로'}</button></li>`,
    )
    .join('')
}

function paintYard() {
  if (isChanged(record, plan)) track('try')
  const entries = inFarm()
  $('count').textContent = `${entries.length} / ${MAX_PIGS}`
  $('pen').innerHTML = entries
    .map((entry) => {
      const { slug, name } = entry.pig
      return `<li><button type="button" data-toggle="${slug}" aria-label="${name} 농장에서 빼기"><svg viewBox="0 0 29 26" shape-rendering="crispEdges" aria-hidden="true">${SHADOW}${drawStanding(entry)}</svg><i aria-hidden="true">빼기</i></button></li>`
    })
    .join('')
  const auto = $<HTMLButtonElement>('auto')
  auto.disabled = isAuto(record, plan)
  auto.textContent = auto.disabled ? '지금은 알아서 골라 주고 있어요' : '알아서 고르게 하기'

  const { pig, state } = entryOf(plan.lead)
  $('card').innerHTML = drawCard({ ...record.card, pig, state })
  $('card').classList.toggle('off', !plan.visible.card)
  for (const button of document.querySelectorAll<HTMLElement>('[data-visible]')) {
    const name = button.dataset.visible as keyof Visibility
    button.ariaChecked = String(plan.visible[name])
    button.ariaLabel = `${name === 'farm' ? '농장' : '능력치 카드'} 프로필에 보이기`
  }
  const hasChanged = isChanged(record, plan)
  $('changed').textContent = hasChanged ? '아직 저장하지 않았어요' : '지금 프로필과 같아요'
  $('changed').classList.toggle('yet', hasChanged)
}

function drawTile(entry: FarmPig): string {
  const { slug, name, goal, need, scene } = entry.pig
  const met = isMet(entry)
  const isIn = plan.pigs.includes(slug)
  const picture = pixelsToSvg(drawPig(entry.pig), met ? undefined : SILHOUETTE)
  const action = met
    ? `<button class="send" type="button" data-toggle="${slug}" aria-pressed="${isIn}">${isIn ? '농장에 있어요' : '농장에 보내기'}</button>`
    : `<div class="left">${describeMeeting(entry)}<progress max="${need}" value="${entry.value}"></progress></div>`
  return `<li class="tile${isIn ? ' on' : ''}"><button class="open" type="button" data-open="${slug}"><svg viewBox="0 0 42 33" shape-rendering="crispEdges" aria-hidden="true">${drawScenery(met ? scene : '안개')}<g transform="translate(7 6)">${picture}</g></svg><b>${name}</b><span>${goal}</span></button>${action}</li>`
}

function paintDex() {
  const entries = inTab(tab)
  const tiles = [...entries.filter(isMet), ...entries.filter((entry) => !isMet(entry))]
  $('dex').innerHTML = tiles.map(drawTile).join('')
  $('tabs').innerHTML = TABS.map((name) => {
    const all = inTab(name)
    const count = name === MET_TAB ? all.length : `${all.filter(isMet).length}/${all.length}`
    return `<button type="button" data-tab="${name}" aria-pressed="${name === tab}">${name} <small>${count}</small></button>`
  }).join('')
}

function paintPanels() {
  for (const name of PANELS) {
    $(`${name}-panel`).hidden = name !== panel
    const button = document.querySelector<HTMLElement>(`[data-panel="${name}"]`)
    if (button) button.ariaPressed = String(name === panel)
  }
}

function paint() {
  paintPanels()
  paintFarm()
  paintThemes()
  paintSpace()
  paintYard()
  paintDex()
}

let toastTimer: ReturnType<typeof setTimeout> | undefined
function say(text: string) {
  $('toast').textContent = text
  $('toast').classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2600)
}

/** 다시 그려도 누르던 버튼에 초점이 남게 한다. */
function refocus(selector: string) {
  document.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true })
}

function toggle(slug: string) {
  const next = togglePig(plan, slug)
  if (typeof next === 'string') return say(next)
  plan = next
  paint()
  const name = withSubject(entryOf(slug).pig.name)
  say(plan.pigs.includes(slug) ? `${name} 농장에 왔어요` : `${name} 농장에서 나갔어요`)
}

function openPig(slug: string) {
  const entry = entryOf(slug)
  const isLead = plan.lead === slug
  $('big').innerHTML = drawPigCard(entry)
  $('acts').innerHTML = isMet(entry)
    ? `<button class="sign" type="button" data-toggle="${slug}">${plan.pigs.includes(slug) ? '농장에서 빼기' : '농장에 보내기'}</button><button class="plain" type="button" data-lead="${slug}" ${isLead ? 'disabled' : ''}>${isLead ? '능력치 카드 대표 돼지예요' : '능력치 카드 대표로'}</button>`
    : '<p>아직 못 만났어요. 조건을 채우면 농장에 보낼 수 있어요.</p>'
  const dialog = $<HTMLDialogElement>('pig')
  if (!dialog.open) dialog.showModal()
}

const LOGIN_BUTTON = `<button class="sign github" type="button" data-login>${GITHUB_MARK}GitHub 로그인</button>`
const PROFILE_LINK = () =>
  `<a class="sign" href="https://github.com/${escapeHtml(record.login)}" target="_blank" rel="noopener">프로필 보기</a>`

interface SavingStep {
  title: string
  text: string
  actions?: string
  /** 이 단계에서 직접 해야 하거나 대신 할 수 있는 일 */
  extra?: 'manual' | 'readme'
}

function showSaving({ title, text, actions = '', extra }: SavingStep) {
  $('saving-title').textContent = title
  $('saving-text').textContent = text
  $('saving-acts').innerHTML = actions
  $('saving-acts').hidden = actions === ''
  $('manual').hidden = extra !== 'manual' || !record
  // 로그인할 수 없으면 README도 직접 고쳐야 한다.
  $('readme').hidden = extra !== 'readme' && (canLogin || hasMarks)
  $('leaving').innerHTML = drawCrowd(record ? inFarm() : GREETERS)
  $('leaving').classList.toggle('busy', isSaving || waiting !== undefined)
  if (record) $('yaml').textContent = toYaml(record, plan)
  $('yaml').hidden = true
  const dialog = $<HTMLDialogElement>('saving')
  if (!dialog.open) dialog.showModal()
}

function openSaving() {
  if (isSaving) $<HTMLDialogElement>('saving').showModal()
  else if (token) void send(token)
  else if (!canLogin) showManual()
  else {
    showSaving({
      title: record ? '프로필에 저장할까요?' : '돼지를 데려올까요?',
      text: record
        ? '로그인하면 바로 저장돼요.'
        : '로그인하면 프로필 맨 아래에 돼지 자리를 만들어요. 꿀꿀커밋을 만든 사람에게 아이디가 전해져요.',
      actions: LOGIN_BUTTON,
      extra: 'manual',
    })
  }
}

const showManual = () =>
  showSaving({
    title: '직접 저장하기',
    text: '열리는 pigs.yml을 비우고 붙여넣으면 돼요.',
    actions: '<button class="sign" type="button" data-paste>복사하고 열기</button>',
  })

async function copyAndOpen() {
  track('copy')
  const { login } = record
  const url = `https://github.com/${login}/${login}/edit/HEAD/pigs.yml`
  try {
    await navigator.clipboard.writeText($('yaml').textContent ?? '')
    window.open(url, '_blank', 'noopener')
  } catch {
    // 복사가 막힌 브라우저에서는 직접 복사할 수 있게 글을 보여 준다.
    showSaving({
      title: '직접 저장하기',
      text: '아래 설정을 복사해서 pigs.yml에 붙여넣어요.',
      actions: `<a class="sign" href="${escapeHtml(url)}" target="_blank" rel="noopener">pigs.yml 열기</a>`,
    })
    $('yaml').hidden = false
    getSelection()?.selectAllChildren($('yaml'))
  }
}

const SAVE_AGAIN = '<button class="sign" type="button" data-save>다시 해 보기</button>'
const PROBLEMS: Readonly<Record<SaveProblem, () => SavingStep>> = {
  로그인: () => ({
    title: '로그인이 끝나지 않았어요',
    text: '다시 로그인하면 이어서 할게요.',
    actions: LOGIN_BUTTON,
    extra: 'manual',
  }),
  '다른 사람': () => ({
    title: '내 프로필이 아니에요',
    text: `${owner}의 프로필은 본인만 바꿀 수 있어요.`,
  }),
  설치: () => ({
    title: '한 번만 허락해 주세요',
    text: '다음부터는 바로 저장돼요.',
    actions: '<button class="sign" type="button" data-install>GitHub에서 허락하기</button>',
    extra: 'manual',
  }),
  레포: () => ({
    title: '프로필 레포가 필요해요',
    text: `이름이 ${owner}인 공개 레포를 만든 다음 이어서 해 주세요.`,
    actions: `<a class="sign" href="https://github.com/new?name=${escapeHtml(owner)}&visibility=public" target="_blank" rel="noopener">레포 만들기</a><button class="plain" type="button" data-save>만들었어요</button>`,
  }),
  README: () => ({
    title: 'README를 고치지 못했어요',
    text: '프로필 레포 맨 위에 README.md라는 이름으로 있어야 해요.',
    actions: SAVE_AGAIN,
  }),
  충돌: () => ({
    title: '저장하지 못했어요',
    text: '그사이 프로필이 바뀌었어요.',
    actions: SAVE_AGAIN,
    extra: 'manual',
  }),
  오류: () => ({
    title: '저장하지 못했어요',
    text: 'GitHub에 연결하지 못했어요.',
    actions: SAVE_AGAIN,
    extra: 'manual',
  }),
}

/** 저장이 끝났을 때 프로필에서 무엇이 보이는지 알려 준다. */
function showSaved({ card, farm }: Visibility, isUpdated: boolean) {
  if (!hasMarks) {
    return showSaving({
      title: '하나만 더 하면 돼요',
      text: 'README.md에 이 두 줄을 넣으면 돼지가 나와요.',
      extra: 'readme',
    })
  }
  const isHidden = !card && !farm
  const title = isUpdated && !isHidden ? '프로필이 바뀌었어요!' : '저장했어요'
  // 닫아 둔 창을 다시 띄우지 않는다.
  if (!$<HTMLDialogElement>('saving').open) return say(title)
  const seen = isUpdated ? '돼지들이 프로필에 도착했어요.' : '프로필은 몇 시간 안에 바뀌어요.'
  showSaving({
    title,
    text: isHidden ? '카드와 농장이 꺼져 있어서 돼지는 안 보여요.' : seen,
    actions: PROFILE_LINK(),
  })
}

function showProblem(error: unknown) {
  const problem = error instanceof SaveError ? error.problem : '오류'
  if (problem === '로그인') token = undefined
  showSaving(PROBLEMS[problem]())
}

/** 꿀꿀커밋이 없는 프로필이면 설치하고, 있으면 고른 것을 저장한다. */
const send = (key: string) => (record ? save(key) : setUp(key))

async function setUp(key: string) {
  isSaving = true
  showSaving({ title: '자리를 만들고 있어요', text: '잠깐만 기다려 주세요.' })
  try {
    await setUpProfile(key, owner)
    track('install', owner)
    showSaving({ title: '돼지를 부르고 있어요', text: '1분쯤 걸려요. 잠깐만 기다려 주세요.' })
    const first = await waitForRecord(key, owner, { isDone: () => true })
    isSaving = false
    if (!first) {
      return showSaving({
        title: '조금 늦어지고 있어요',
        text: '몇 분 뒤에 이 페이지를 다시 열어 주세요.',
        actions: `<a class="sign" href="https://github.com/${escapeHtml(owner)}/${escapeHtml(owner)}/actions" target="_blank" rel="noopener">진행 보기</a>`,
      })
    }
    await show(first)
    showSaving({
      title: '돼지가 도착했어요!',
      text: '이제 프로필에 나올 돼지와 배경을 골라 보세요.',
      actions: '<button class="sign" type="button" data-close>돼지 고르기</button>',
    })
  } catch (error) {
    isSaving = false
    showProblem(error)
  }
}

async function save(key: string) {
  isSaving = true
  waiting?.abort()
  waiting = undefined
  showSaving({ title: '저장하고 있어요', text: '잠깐만 기다려 주세요.' })
  const before = saved ?? toSettings(record, startPlan(record))
  const after = toSettings(record, plan)
  const { visible } = plan
  try {
    const settings = await saveSettings(key, record.login, (latest) =>
      mergeSettings(latest, before, after),
    )
    saved = after
    track('save')
    isSaving = false
    await waitForProfile(key, settings, after, visible)
  } catch (error) {
    isSaving = false
    showProblem(error)
  }
}

async function waitForProfile(
  key: string,
  settings: Settings,
  after: Settings,
  visible: Visibility,
) {
  const turn = new AbortController()
  waiting = turn
  showSaving({
    title: '프로필로 가는 중이에요',
    text: '1분쯤 걸려요. 창은 닫아도 돼요.',
  })
  const text = formatSettings(clipSettings(settings))
  const updated = await waitForRecord(key, record.login, {
    isDone: (next) => formatSettings(next.settings) === text,
    signal: turn.signal,
  })
  // 기다리는 동안 새로 저장했으면 그쪽에서 알린다.
  if (turn.signal.aborted) return
  waiting = undefined
  if (!updated) return showSaved(visible, false)
  // 기다리는 동안 더 고른 것이 있으면 그대로 둔다.
  const isSame = toYaml(record, plan) === formatSettings(after)
  record = updated
  saved = undefined
  if (isSame) plan = startPlan(updated)
  paint()
  showSaved(visible, true)
}

// 로그인하러 나갔다 오는 동안 고른 것을 이 탭에만 적어 둔다.
const PENDING = 'kkulkkul-pending'
interface Pending {
  /** 도감을 열려고 로그인하는 중이면 비어 있다. */
  login: string
  /** 처음 설치하거나 도감을 열려고 로그인하는 중이면 없다. */
  plan?: Plan
  state?: string
  verifier?: string
}

const keepPending = (extra: Partial<Pending> = {}) =>
  sessionStorage.setItem(PENDING, JSON.stringify({ login: owner, plan, ...extra }))

// 다음에 왔을 때 바로 내 도감을 열려고 마지막으로 연 아이디를 이 브라우저에만 적어 둔다.
const MINE = 'kkulkkul-login'
function rememberLogin(login: string) {
  try {
    localStorage.setItem(MINE, login)
  } catch {
    // 저장을 막은 브라우저에서는 올 때마다 묻는다.
  }
}

function rememberedLogin(): string {
  try {
    return localStorage.getItem(MINE) ?? ''
  } catch {
    return ''
  }
}

function askAgain() {
  try {
    localStorage.removeItem(MINE)
  } catch {}
  location.assign(HOME)
}

function takePending(): Pending | undefined {
  const text = sessionStorage.getItem(PENDING)
  sessionStorage.removeItem(PENDING)
  return text === null ? undefined : (JSON.parse(text) as Pending)
}

async function login() {
  const { url, state, verifier } = await startLogin(clientId ?? '', owner, HOME)
  keepPending({ state, verifier })
  location.assign(url)
}

async function install(key: string) {
  try {
    const url = await findInstallUrl(key, app ?? '', owner)
    keepPending()
    location.assign(url)
  } catch (error) {
    showProblem(error)
  }
}

async function copy(button: HTMLElement, source: string) {
  const label = button.textContent
  try {
    await navigator.clipboard.writeText($(source).textContent ?? '')
    button.textContent = '복사했어요'
  } catch {
    getSelection()?.selectAllChildren($(source))
    button.textContent = '선택된 글을 복사해 주세요'
  }
  setTimeout(() => {
    button.textContent = label
  }, 2400)
}

document.addEventListener('click', (event) => {
  const target = event.target as Element
  if (target instanceof HTMLDialogElement) return target.close()
  const turn = target.closest('#farm [class^="turn"]')?.getAttribute('class')
  if (turn) {
    const entry = inFarm()[Number(turn.slice('turn'.length))]
    if (entry) openPig(entry.pig.slug)
    return
  }
  const button = target.closest<HTMLElement>('button')
  if (!button) return
  const { dataset, id } = button
  if (dataset.login !== undefined) void login()
  else if (dataset.other !== undefined) askAgain()
  else if (dataset.save !== undefined) openSaving()
  else if (dataset.install !== undefined && token) void install(token)
  else if (dataset.close !== undefined) button.closest('dialog')?.close()
  else if (!record) return
  else if (dataset.toggle) {
    const isInDialog = button.closest('dialog') !== null
    toggle(dataset.toggle)
    if (isInDialog) {
      openPig(dataset.toggle)
      refocus('#acts .sign')
    } else refocus(`#dex [data-toggle="${dataset.toggle}"]`)
  } else if (dataset.open) openPig(dataset.open)
  else if (dataset.lead) {
    plan = { ...plan, lead: dataset.lead }
    panel = 'ability'
    paintPanels()
    paintYard()
    openPig(dataset.lead)
    say('능력치 카드의 돼지가 바뀌었어요')
  } else if (dataset.panel) {
    panel = PANELS.find((name) => name === dataset.panel) ?? panel
    paintPanels()
  } else if (dataset.tab) {
    tab = TABS.find((name) => name === dataset.tab) ?? tab
    paintDex()
    refocus(`[data-tab="${dataset.tab}"]`)
  } else if (dataset.theme !== undefined) {
    plan = { ...plan, background: BACKGROUNDS.find((name) => name === dataset.theme) }
    paintFarm()
    paintThemes()
    paintYard()
    refocus(`[data-theme="${dataset.theme}"]`)
  } else if (dataset.visible) {
    plan = toggleVisible(plan, dataset.visible as keyof Visibility)
    paintFarm()
    paintYard()
  } else if (dataset.copy) void copy(button, dataset.copy)
  else if (dataset.paste !== undefined) void copyAndOpen()
  else if (id === 'auto') {
    plan = pickAutomatically(record, plan)
    paint()
  } else if (id === 'save') openSaving()
  else if (id === 'manual') showManual()
})

const big = $('big')
const calm = matchMedia('(prefers-reduced-motion: reduce)')
$('space').addEventListener('input', ({ target }) => {
  const { id, value } = target as HTMLInputElement
  plan = { ...plan, space: { ...plan.space, [id as keyof Space]: Number(value) } }
  $(`${id}-now`).textContent = value
  paintFarm()
  paintYard()
})

big.addEventListener('pointermove', ({ clientX, clientY }) => {
  if (calm.matches) return
  const { left, top, width, height } = big.getBoundingClientRect()
  const x = (clientX - left) / width - 0.5
  const y = (clientY - top) / height - 0.5
  big.style.transform = `rotateY(${x * 16}deg) rotateX(${y * -12}deg)`
})
big.addEventListener('pointerleave', () => {
  big.style.transform = ''
})

function showGate(message: string, canBring = false) {
  $('message').textContent = message
  $('ask').hidden = canBring
  $('bring').hidden = !canBring
}

const fetchFile = (user: string, path: string) =>
  fetch(`https://raw.githubusercontent.com/${user}/${user}/HEAD/${path}`, { cache: 'no-cache' })

/** 글자 너비를 재기 전에 쓸 글꼴을 내려받는다. */
async function loadFonts({ card, login }: DexRecord) {
  const text = PIGS.map(({ name, goal, weakness }) => name + goal + weakness).join('')
  const sample = `${text}${card.name}${card.intro ?? ''}${login}0123456789`
  await Promise.all(
    Object.values(FACES).map(({ family, weight }) =>
      document.fonts.load(`${weight} 20px ${family}`, sample),
    ),
  ).catch(() => {})
}

/** 도감을 열었는지, 아직 꿀꿀커밋이 없는지, 읽지 못했는지 */
async function open(user: string): Promise<'열림' | '없음' | '실패'> {
  let response: Response
  try {
    response = await fetchFile(user, `kkulkkul/${RECORD_FILE}`)
  } catch {
    showGate('기록을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.')
    return '실패'
  }
  if (response.status === 404) {
    showGate(
      canLogin
        ? `${user}의 프로필에는 아직 돼지가 없어요.`
        : `${user}의 돼지 기록이 없어요. 프로필에 꿀꿀커밋을 먼저 달아야 해요.`,
      canLogin,
    )
    return '없음'
  }
  let loaded: DexRecord
  try {
    if (!response.ok) throw new Error(String(response.status))
    loaded = parseRecord(await response.text())
    // 남의 기록을 다른 사람의 도감처럼 보여 주지 않는다.
    if (loaded.login.toLowerCase() !== user.toLowerCase()) throw new Error('다른 사람의 기록')
  } catch {
    showGate(`${user}의 돼지 기록을 읽지 못했어요. 잠시 뒤 다시 해 주세요.`)
    return '실패'
  }
  await show(loaded)
  rememberLogin(loaded.login)
  void fetchFile(user, 'README.md')
    .then(async (file) => {
      hasMarks = !file.ok || (await file.text()).includes(START)
    })
    .catch(() => {})
  return '열림'
}

async function show(loaded: DexRecord) {
  record = loaded
  plan = startPlan(record)
  await loadFonts(record)
  document.title = `${record.login}의 돼지 도감`
  $('title').textContent = `${record.login}의 돼지 도감`
  $('met').textContent = `${PIGS.length}마리 중 ${record.card.metCount}마리를 모았어요`
  $('gate').hidden = true
  $('ranch').hidden = false
  track('open')
  paint()
}

/** 아이디를 확인하고 그 사람의 도감을 연다. */
async function enter(user: string) {
  $<HTMLInputElement>('user').value = user
  if (!/^[a-z\d][a-z\d-]{0,38}$/i.test(user)) {
    showGate('GitHub 아이디를 다시 확인해 주세요.')
    return '실패'
  }
  owner = user
  $('message').textContent = '불러오고 있어요'
  return open(user)
}

$('find').addEventListener('submit', (event) => {
  event.preventDefault()
  void enter($<HTMLInputElement>('user').value.trim())
})

/** 로그인하고 돌아온 사람의 도감을 연다. 저장할 때 다시 로그인하지 않는다. */
async function enterByLogin(query: URLSearchParams, { state, verifier }: Pending) {
  const code = query.get('code')
  try {
    if (!code || !verifier || query.get('state') !== state) throw new SaveError('로그인')
    token = await finishLogin(`${HOME}api/login`, code, verifier)
    await enter(await readLogin(token))
  } catch {
    token = undefined
    showGate('로그인하지 못했어요. 다시 하거나 아이디를 적어 주세요.')
  }
}

const GREETERS = pickCrowd(['ghost', 'basic', 'spotted', 'dart'])

async function start() {
  $('marks').textContent = `${START}\n${END}`
  $('sign-in').hidden = !canLogin
  $('scenery').innerHTML = drawBackdrop(today)
  $('greeters').innerHTML = drawCrowd(GREETERS)
  const query = new URLSearchParams(location.search)
  const isBack = ['code', 'error', 'installation_id'].some((name) => query.has(name))
  const pending = isBack ? takePending() : undefined
  track('visit')
  // 남의 프로필에서 돼지를 눌러도 그 사람의 도감을 열지 않게 주소의 아이디는 쓰지 않는다.
  // 한 번 쓴 로그인 코드도 주소와 방문 기록에 남지 않는다.
  if (location.search) history.replaceState(null, '', './')
  if (pending?.login === '') return enterByLogin(query, pending)
  const user = pending?.login ?? rememberedLogin()
  if (user === '') return showGate('커밋을 먹고 자란 내 돼지들을 만나 보세요.')
  const opened = await enter(user)
  if (!pending) return
  if (pending.plan) {
    if (opened !== '열림') return
    plan = pending.plan
    paint()
  } else if (opened !== '없음') return
  openSavingAgain(query, pending)
}

/** GitHub에서 돌아왔으면 하던 저장을 이어서 한다. */
async function openSavingAgain(query: URLSearchParams, { state, verifier }: Pending) {
  const code = query.get('code')
  if (query.has('installation_id') && !code) return login()
  if (!code || !verifier || query.get('state') !== state) {
    return showProblem(new SaveError('로그인'))
  }
  showSaving({ title: '로그인하고 있어요', text: '잠깐만 기다려 주세요.' })
  try {
    token = await finishLogin(`${HOME}api/login`, code, verifier)
  } catch (error) {
    return showProblem(error)
  }
  await send(token)
}

void start()
