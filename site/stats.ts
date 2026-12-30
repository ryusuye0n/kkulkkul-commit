// 사이트 주인이 GitHub으로 로그인해서 여는 이용 통계 화면. 누구인지는 서버가 확인한다.
import './style.css'
import './stats.css'
import { createClock } from '../src/calendar.ts'
import { seasonOf } from '../src/farm-scenery.ts'
import { startLogin } from './github.ts'
import { drawBackdrop, drawCrowd, GITHUB_MARK, pickCrowd } from './scene.ts'
import type { SiteEvent } from './track.ts'

const NAMES: Readonly<Record<SiteEvent, string>> = {
  visit: '들어옴',
  open: '도감 봄',
  try: '골라 봄',
  save: '저장',
  copy: '설정 복사',
}
const EVENTS = Object.keys(NAMES) as SiteEvent[]

type Day = Record<SiteEvent, { people: number; count: number }> & { day: string }

const PROBLEMS: Readonly<Record<number, string>> = {
  401: '로그인이 끝나지 않았어요. 다시 로그인해 주세요.',
  403: '이 계정으로는 볼 수 없어요.',
  503: '아직 통계를 켜지 않았어요. docs/deploy.md의 3번을 해 주세요.',
}

const $ = (id: string) => document.getElementById(id) as HTMLElement
const format = (value: number) => value.toLocaleString('ko-KR')

function add(parent: HTMLElement, name: string, text = ''): HTMLElement {
  const element = document.createElement(name)
  element.textContent = text
  parent.append(element)
  return element
}

function addNumbers(parent: HTMLElement, { people, count }: Day[SiteEvent]) {
  add(parent, 'b', format(people))
  add(parent, 'small', `${format(count)}번`)
}

function paint(days: Day[]) {
  const [today] = days
  if (!today) return
  $('today').replaceChildren()
  $('days').replaceChildren()
  $('names').replaceChildren()
  const names = add($('names'), 'tr')
  add(names, 'th', '날짜')
  for (const event of EVENTS) {
    add(names, 'th', NAMES[event])
    const box = add($('today'), 'div')
    add(box, 'dt', NAMES[event])
    addNumbers(add(box, 'dd'), today[event])
  }
  for (const day of days) {
    const row = add($('days'), 'tr')
    const [, month, date] = day.day.split('-').map(Number)
    add(row, 'th', `${month}월 ${date}일`)
    for (const event of EVENTS) {
      const cell = add(row, 'td')
      // 좁은 화면에서는 제목 줄 대신 칸마다 이름을 보인다.
      cell.dataset.name = NAMES[event]
      if (day[event].count > 0) addNumbers(cell, day[event])
      else cell.textContent = '0'
    }
  }
  $('enter').hidden = true
  $('result').hidden = false
}

// 로그인하고 돌아왔을 때 내가 시작한 로그인인지 확인하는 값
const PENDING = 'kkulkkul-stats'
const HERE = location.origin + location.pathname

function say(text: string) {
  $('message').textContent = text
}

async function login() {
  const clientId = import.meta.env.VITE_GITHUB_CLIENT_ID
  if (!clientId) return say('아직 GitHub 로그인을 켜지 않았어요. docs/deploy.md의 2번을 해 주세요.')
  const { url, state, verifier } = await startLogin(clientId, '', HERE)
  sessionStorage.setItem(PENDING, JSON.stringify({ state, verifier }))
  location.assign(url)
}

async function load(code: string, verifier: string) {
  say('불러오고 있어요.')
  $('guards').classList.add('busy')
  try {
    const response = await fetch('./api/report', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code, verifier }),
    })
    if (response.ok) return paint(((await response.json()) as { days: Day[] }).days)
    say(PROBLEMS[response.status] ?? '저장소에서 통계를 읽지 못했어요.')
  } catch {
    say('서버에 연결하지 못했어요.')
  } finally {
    $('guards').classList.remove('busy')
  }
}

$('scenery').innerHTML = drawBackdrop(seasonOf(createClock()(new Date()).day))
$('guards').innerHTML = drawCrowd(pickCrowd(['detective']))
$('crowd').innerHTML = drawCrowd(pickCrowd(['mini', 'detective', 'scholar']))
$('login').insertAdjacentHTML('afterbegin', GITHUB_MARK)
$('login').addEventListener('click', () => void login())

const query = new URLSearchParams(location.search)
const pending = JSON.parse(sessionStorage.getItem(PENDING) ?? '{}') as Record<string, string>
sessionStorage.removeItem(PENDING)
if (location.search) history.replaceState(null, '', HERE)
const code = query.get('code')
if (code && pending.verifier && query.get('state') === pending.state) {
  void load(code, pending.verifier)
} else if (query.has('code') || query.has('error')) say(PROBLEMS[401] ?? '')
