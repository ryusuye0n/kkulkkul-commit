import { describe, expect, it } from 'vitest'
import { detectLanguage, isReadme, languagesOf } from '../src/languages.ts'
import { PIGS } from '../src/pigs.ts'

const SAMPLES = [
  'a.js',
  'a.ts',
  'a.py',
  'A.java',
  'A.kt',
  'a.dart',
  'a.go',
  'a.c',
  'a.cpp',
  'A.cs',
  'a.php',
  'A.swift',
  'a.rs',
  'a.rb',
  'a.html',
  'a.css',
  'A.vue',
  'a.ipynb',
  'a.sh',
  'a.scss',
  'A.svelte',
  'Dockerfile',
  'a.R',
  'A.scala',
  'a.lua',
  'a.ps1',
  'a.mm',
  'a.hs',
  'a.ex',
  'a.pl',
  'a.jl',
  'a.clj',
  'a.erl',
  'a.zig',
  'a.ml',
  'a.asm',
  'a.cbl',
  'a.groovy',
  'a.sol',
]

describe('언어 판별', () => {
  it('언어 돼지 40종을 모두 알아낼 수 있다', () => {
    const found = new Set(SAMPLES.map((path) => detectLanguage(`src/${path}`)))
    found.add(detectLanguage('a.m', ['MATLAB']))
    const wanted = PIGS.flatMap((pig) => pig.language ?? [])
    expect([...found].sort()).toEqual([...wanted].sort())
  })

  it('.m 파일은 레포 언어를 보고 정한다', () => {
    expect(detectLanguage('a.m', ['MATLAB'])).toBe('MATLAB')
    expect(detectLanguage('a.m', ['Swift'])).toBe('Objective-C')
  })

  it.each([
    'node_modules/a/index.js',
    'web/dist/app.js',
    'lib/user.g.dart',
    'app.min.js',
    'types/api.d.ts',
    'README.md',
    'Makefile',
    'a.constructor',
  ])('%s는 세지 않는다', (path) => {
    expect(detectLanguage(path)).toBeUndefined()
  })

  it.each([
    ['JavaScript', ['jsx', 'mjs', 'cjs']],
    ['TypeScript', ['tsx', 'mts', 'cts']],
    ['Kotlin', ['kts']],
    ['C', ['h']],
    ['C++', ['cc', 'cxx', 'hpp', 'hh']],
    ['HTML', ['htm']],
    ['Shell', ['bash', 'zsh']],
    ['SCSS', ['sass']],
    ['Dockerfile', ['dockerfile']],
    ['PowerShell', ['psm1']],
    ['Elixir', ['exs']],
    ['Perl', ['pm']],
    ['Clojure', ['cljs', 'cljc']],
    ['Erlang', ['hrl']],
    ['OCaml', ['mli']],
    ['Assembly', ['s']],
    ['COBOL', ['cob']],
    ['Groovy', ['gradle']],
  ])('%s의 다른 확장자도 알아본다', (language, extensions) => {
    for (const extension of extensions) expect(detectLanguage(`a.${extension}`)).toBe(language)
  })

  it('용도를 붙인 Dockerfile도 알아본다', () => {
    expect(detectLanguage('docker/Dockerfile.dev')).toBe('Dockerfile')
  })

  it('빼는 이름이 파일 이름 중간에만 있으면 그대로 센다', () => {
    expect(detectLanguage('src/app.min.js.ts')).toBe('TypeScript')
    expect(detectLanguage('lib/user.g.dart.py')).toBe('Python')
    expect(detectLanguage('src/api.d.ts.js')).toBe('JavaScript')
  })

  it('이름이 비슷한 폴더는 빼지 않는다', () => {
    expect(detectLanguage('src/builder/a.ts')).toBe('TypeScript')
    expect(detectLanguage('src/layout/a.ts')).toBe('TypeScript')
  })

  it('한 커밋에서 같은 언어는 한 번만 센다', () => {
    expect(languagesOf(['a.ts', 'b.tsx', 'c.css', 'd.txt'])).toEqual(['CSS', 'TypeScript'])
  })

  it('README를 알아본다', () => {
    expect(['README.md', 'docs/readme.ko.md', 'README'].every(isReadme)).toBe(true)
    expect(['myreadme.md', 'README.md/a.ts'].some(isReadme)).toBe(false)
  })
})
