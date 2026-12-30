/** 받침이 있으면 `이`, 없으면 `가`를 붙인다. */
export function withSubject(name: string): string {
  const code = (name.codePointAt(name.length - 1) ?? 0) - 0xac00
  const hasFinal = code >= 0 && code < 11172 && code % 28 !== 0
  return `${name}${hasFinal ? '이' : '가'}`
}
