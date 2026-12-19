import type { Plugin } from 'vite'
import { readFile } from 'node:fs/promises'

// Rollup inlines dynamic imports in UMD libraries. Prism grammars must still
// run only when Prism's dependency loader has installed their prerequisites.
export default {
  name: 'prism-grammars',
  enforce: 'pre',
  async load (id) {
    if (!/\/prismjs\/components\/prism-[\w-]+\.min\.js$/.test(id)) return
    const code = await readFile(id, 'utf8')
    return `export default function (Prism) {\n${code}\n}`
  }
} satisfies Plugin
