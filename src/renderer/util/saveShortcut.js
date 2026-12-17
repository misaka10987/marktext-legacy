export const handleSaveShortcut = (event, save) => {
  if (event.defaultPrevented || event.isComposing || event.keyCode === 229 ||
      !event.ctrlKey || event.altKey || event.shiftKey || event.metaKey ||
      (event.key !== 's' && event.key !== 'S')) return

  event.preventDefault()
  if (!event.repeat) save()
}
