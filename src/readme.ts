// 프로필 README에서 정해진 표시 사이만 고쳐, 켠 그림은 넣고 끈 그림은 뺀다.
import type { Space } from './farm-roam.ts'
import type { Visibility } from './visibility.ts'

export const SITE_URL = 'https://kkulkkul-commit.vercel.app/'
export const START = '<!-- kkulkkul:start -->'
export const END = '<!-- kkulkkul:end -->'

const ALTS = { farm: '꿀꿀커밋 돼지 농장', card: '꿀꿀커밋 능력치 카드' } as const

/** 표시가 없으면 맨 아래에 넣는다. 하나라도 있으면 직접 정한 자리로 보고 그대로 둔다. */
export function addMarks(readme: string): string {
  if (readme.includes(START) || readme.includes(END)) return readme
  const newline = readme.includes('\r\n') ? '\r\n' : '\n'
  const before = readme.trim() === '' ? '' : readme.trimEnd() + newline + newline
  return `${before}${START}${newline}${END}${newline}`
}

/**
 * 표시가 없거나 짝이 안 맞으면 아무것도 고치지 않는다.
 * space는 배경 없이 돼지만 나올 때의 공간이다.
 * 시작 표시가 줄 중간에 있으면 앞의 그림과 틈 없이 이어지도록 문단을 새로 만들지 않는다.
 */
export function fillReadme(
  readme: string,
  login: string,
  visible: Visibility,
  space?: Space,
): string {
  const start = readme.indexOf(START)
  const end = readme.indexOf(END)
  if (start < 0 || end < start) return readme
  const newline = readme.includes('\r\n') ? '\r\n' : '\n'
  const sizes = {
    // GitHub은 너비와 높이를 적은 외부 주소의 그림에만 둥근 네모 바탕을 깔아 준다.
    farm: space
      ? `src="https://raw.githubusercontent.com/${login}/${login}/HEAD/kkulkkul/farm.svg" width="${space.width}" height="${space.height}"`
      : 'src="kkulkkul/farm.svg" width="100%"',
    card: 'src="kkulkkul/card.svg" width="300"',
  }
  const isInline = !/(^|\n)[ \t]*$/.test(readme.slice(0, start))
  const align = isInline ? ' align="top"' : ''
  const draw = (name: keyof Visibility) =>
    `<a href="${SITE_URL}?user=${login}"><img ${sizes[name]}${align} alt="${ALTS[name]}"></a>`
  const images = (['farm', 'card'] as const).filter((name) => visible[name]).map(draw)
  const paragraphs = images.map((image) => `<p align="center">${image}</p>`)
  const body = isInline
    ? images.join('<br>')
    : images.length > 0
      ? ['', ...paragraphs, ''].join(newline + newline)
      : newline
  return readme.slice(0, start + START.length) + body + readme.slice(end)
}
