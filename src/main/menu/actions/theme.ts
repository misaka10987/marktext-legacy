import { local } from '../../events'

export const selectTheme = (theme: string) => {
  local.emit('set-user-preference', { theme })
}
