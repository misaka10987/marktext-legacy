import prism from './.electron-vue/prism.mts'
import { defineConfig } from 'vitest/config'
import { resolve } from 'node:path'

export default defineConfig({
  plugins: [prism],
  resolve: { alias: { common: resolve('src/common'), '@': resolve('src/renderer'), muya: resolve('src/muya') } },
  test: {
    server: { deps: { inline: [/prismjs\/components\/prism-/] } },
    include: ['test/unit/specs/**/*.spec.{js,ts}'],
    environment: 'jsdom',
    globals: true
  }
})
