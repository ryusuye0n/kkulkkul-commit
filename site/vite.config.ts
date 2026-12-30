import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig({
  root: at('.'),
  base: './',
  resolve: { alias: [{ find: /^\.\/glyphs\.ts$/, replacement: at('glyphs.ts') }] },
  build: {
    outDir: at('../dist/site'),
    emptyOutDir: true,
    assetsInlineLimit: 0,
    rolldownOptions: { input: [at('index.html'), at('stats.html')] },
  },
  plugins: [
    {
      name: 'content-security-policy',
      apply: 'build',
      transformIndexHtml: () => {
        const rules = [
          "default-src 'none'",
          "script-src 'self'",
          // 농장 그림이 움직임을 style 태그로 담고 있다.
          "style-src 'self' 'unsafe-inline'",
          "font-src 'self'",
          "img-src 'self' data:",
          "connect-src 'self' https://raw.githubusercontent.com https://api.github.com",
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
