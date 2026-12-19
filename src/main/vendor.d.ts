// Only the APIs used here. Remove when upstream packages ship declarations.
declare module 'fuzzaldrin' {
  export function filter<T extends { file: string }>(entries: T[], query: string, options: { key: 'file' }): T[]
}

declare module 'command-exists' {
  export function sync(command: string): boolean
}
