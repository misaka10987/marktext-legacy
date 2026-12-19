declare module '*.png' {
  const url: string
  export default url
}

declare module '@/assets/icons/*.svg' {
  const symbol: { url: string, viewBox?: string }
  export default symbol
}
