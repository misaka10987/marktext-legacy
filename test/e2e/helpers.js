import os from 'os'
import path from 'path'
import { _electron } from 'playwright'
import electronPath from 'electron'

const mainEntrypoint = 'dist/electron/main.js'

const getDateAsFilename = () => {
  const date = new Date()
  return '' + date.getFullYear() + (date.getMonth() + 1) + date.getDay()
}

const getTempPath = () => {
  const name = 'marktext-e2etest-' + getDateAsFilename()
  return path.join(os.tmpdir(), name)
}

const launchElectron = async userArgs => {
  userArgs = userArgs || []
  const args = [mainEntrypoint, '--user-data-dir', getTempPath()].concat(userArgs)
  // Keep native window visibility and focus checks working without showing windows on the desktop.
  if (process.platform === 'linux' && process.env.MARKTEXT_E2E_HEADED !== '1') {
    args.push('--ozone-platform=headless')
  }
  const app = await _electron.launch({
    executablePath: electronPath,
    args,
    timeout: 30000
  })
  const page = await app.firstWindow()
  await page.waitForLoadState('domcontentloaded')
  await new Promise((resolve) => setTimeout(resolve, 500))
  return { app, page }
}

export { launchElectron }
