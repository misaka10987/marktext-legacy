import { stripTypeScriptTypes } from 'node:module'

// Strip only type syntax and preserve source positions for webpack's maps.
export default function stripTypes (source) {
  return stripTypeScriptTypes(source)
}
