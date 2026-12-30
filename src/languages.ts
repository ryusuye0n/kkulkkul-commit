// 파일 경로로 돼지 언어를 알아낸다. 이름은 pigs.ts의 language와 같다.

const EXTENSIONS: Record<string, string> = {
  js: 'JavaScript',
  jsx: 'JavaScript',
  mjs: 'JavaScript',
  cjs: 'JavaScript',
  ts: 'TypeScript',
  tsx: 'TypeScript',
  mts: 'TypeScript',
  cts: 'TypeScript',
  py: 'Python',
  java: 'Java',
  kt: 'Kotlin',
  kts: 'Kotlin',
  dart: 'Dart',
  go: 'Go',
  c: 'C',
  h: 'C',
  cpp: 'C++',
  cc: 'C++',
  cxx: 'C++',
  hpp: 'C++',
  hh: 'C++',
  cs: 'C#',
  php: 'PHP',
  swift: 'Swift',
  rs: 'Rust',
  rb: 'Ruby',
  html: 'HTML',
  htm: 'HTML',
  css: 'CSS',
  vue: 'Vue',
  ipynb: 'Jupyter',
  sh: 'Shell',
  bash: 'Shell',
  zsh: 'Shell',
  scss: 'SCSS',
  sass: 'SCSS',
  svelte: 'Svelte',
  dockerfile: 'Dockerfile',
  r: 'R',
  scala: 'Scala',
  lua: 'Lua',
  ps1: 'PowerShell',
  psm1: 'PowerShell',
  mm: 'Objective-C',
  hs: 'Haskell',
  ex: 'Elixir',
  exs: 'Elixir',
  pl: 'Perl',
  pm: 'Perl',
  jl: 'Julia',
  clj: 'Clojure',
  cljs: 'Clojure',
  cljc: 'Clojure',
  erl: 'Erlang',
  hrl: 'Erlang',
  zig: 'Zig',
  ml: 'OCaml',
  mli: 'OCaml',
  asm: 'Assembly',
  s: 'Assembly',
  cbl: 'COBOL',
  cob: 'COBOL',
  groovy: 'Groovy',
  gradle: 'Groovy',
  sol: 'Solidity',
}

/** 직접 쓴 코드가 아니라서 세지 않는 폴더와 파일 */
const IGNORED =
  /(^|\/)(node_modules|vendor|third_party|Pods|dist|build|out|target|coverage|\.dart_tool|\.next)\/|\.min\.(js|css)$|\.(g|freezed)\.dart$|\.d\.ts$/

/**
 * repositoryLanguages는 GitHub가 판단한 레포 언어다. .m처럼 확장자만으로 알 수 없을 때 쓴다.
 */
export function detectLanguage(
  path: string,
  repositoryLanguages: readonly string[] = [],
): string | undefined {
  if (IGNORED.test(path)) return undefined
  const name = path.slice(path.lastIndexOf('/') + 1).toLowerCase()
  if (name === 'dockerfile' || name.startsWith('dockerfile.')) return 'Dockerfile'
  const dot = name.lastIndexOf('.')
  if (dot < 0) return undefined
  const extension = name.slice(dot + 1)
  if (extension === 'm') {
    return repositoryLanguages.includes('MATLAB') ? 'MATLAB' : 'Objective-C'
  }
  return Object.hasOwn(EXTENSIONS, extension) ? EXTENSIONS[extension] : undefined
}

export function languagesOf(
  files: readonly string[],
  repositoryLanguages: readonly string[] = [],
): string[] {
  const found = files.map((file) => detectLanguage(file, repositoryLanguages))
  return [...new Set(found.filter((language) => language !== undefined))].sort()
}

export function isReadme(path: string): boolean {
  return /(^|\/)readme(\.[^/]*)?$/i.test(path)
}
