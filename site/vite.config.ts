import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url))
const loginServer = process.env.VITE_LOGIN_SERVER

export default defineConfig({
  root: at('.'),
  // GitHub Pages에서는 /kkulkkul-commit/ 아래에 올라간다.
  base: './',
  resolve: { alias: [{ find: /^\.\/glyphs\.ts$/, replacement: at('glyphs.ts') }] },
  build: { outDir: at('../dist/site'), emptyOutDir: true, assetsInlineLimit: 0 },
  plugins: [
    {
      name: 'content-security-policy',
      apply: 'build',
      transformIndexHtml: () => {
        const connect = ['https://raw.githubusercontent.com', 'https://api.github.com']
        if (loginServer) connect.push(new URL(loginServer).origin)
        const rules = [
          "default-src 'none'",
          "script-src 'self'",
          // 농장 그림이 움직임을 style 태그로 담고 있다.
          "style-src 'self' 'unsafe-inline'",
          "font-src 'self'",
          "img-src 'self' data:",
          `connect-src ${connect.join(' ')}`,
          "base-uri 'none'",
          "form-action 'self'",
        ]
        return [
          {
            tag: 'meta',
            attrs: { 'http-equiv': 'Content-Security-Policy', content: rules.join('; ') },
            injectTo: 'head-prepend',
          },
        ]
      },
    },
  ],
})
