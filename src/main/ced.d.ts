// Remove when ced ships its own types.
declare module 'ced' {
  function detectEncoding(buffer: Buffer): string
  export = detectEncoding
}
