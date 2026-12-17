import { isEqualAccelerator } from 'common/keybinding'

// Let Chromium receive the full key sequence on Wayland. Consuming Ctrl+S
// in the native menu can suppress subsequent direct IME commits (fcitx5).
export const useRendererSave = keybindings => {
  if (process.platform !== 'linux' || process.env.XDG_SESSION_TYPE !== 'wayland') return false
  const accelerator = keybindings.getAccelerator('file.save')
  return !!accelerator && isEqualAccelerator(accelerator, 'Ctrl+S')
}
