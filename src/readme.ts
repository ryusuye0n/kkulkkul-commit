// 프로필 README에서 정해진 표시 사이만 고쳐, 켠 그림은 넣고 끈 그림은 뺀다.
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

/** 표시가 없거나 짝이 안 맞으면 아무것도 고치지 않는다. */
export function fillReadme(
  readme: string,
  login: string,
  visible: Visibility,
  farmWidth = '100%',
): string {
  const start = readme.indexOf(START)
  const end = readme.indexOf(END)
  if (start < 0 || end < start) return readme
  const newline = readme.includes('\r\n') ? '\r\n' : '\n'
  const widths = { farm: farmWidth, card: '300' }
  const draw = (name: keyof Visibility) =>
    `<img src="kkulkkul/${name}.svg" width="${widths[name]}" alt="${ALTS[name]}">`
  const images = (['farm', 'card'] as const)
    .filter((name) => visible[name])
    .map((name) => `<p align="center"><a href="${SITE_URL}?user=${login}">${draw(name)}</a></p>`)
  const body = images.length > 0 ? ['', ...images, ''].join(newline + newline) : newline
  return readme.slice(0, start + START.length) + body + readme.slice(end)
}
