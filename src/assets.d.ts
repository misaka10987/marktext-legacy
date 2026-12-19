declare module '*.png' {
  const url: string
  export default url
}

declare module '@/assets/icons/*.svg' {
  const symbol: { url: string, viewBox?: string }
  export default symbol
}

declare module '*.css?inline' {
  const css: string
  export default css
}

declare module '*.html?raw' {
  const html: string
  export default html
}
declare module '*.md?raw' { const markdown: string; export default markdown }

declare module '*.svg?url' {
  const url: string
  export default url
}
