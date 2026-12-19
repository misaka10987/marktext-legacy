export const showAboutDialog = (win: Electron.BrowserWindow | undefined) => {
  if (win && win.webContents) {
    win.webContents.send('mt::about-dialog')
  }
}

export const showTweetDialog = (win: Electron.BrowserWindow | undefined, type: string) => {
  if (win && win.webContents) {
    win.webContents.send('mt::tweet', type)
  }
}
