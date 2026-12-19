import type { AppEnvironment } from './env'
import WindowManager from '../app/windowManager'
import Preference from '../preferences'
import DataCenter from '../dataCenter'
import Keybindings from '../keyboard/shortcutHandler'
import AppMenu from '../menu'

class Accessor {
  readonly env: AppEnvironment
  readonly paths: AppEnvironment['paths']
  readonly preferences: Preference
  readonly dataCenter: DataCenter
  readonly keybindings: Keybindings
  readonly menu: AppMenu
  readonly windowManager: WindowManager

  /**
   * @param {AppEnvironment} appEnvironment The application environment instance.
   */
  constructor (appEnvironment: AppEnvironment) {
    const userDataPath = appEnvironment.paths.userDataPath

    this.env = appEnvironment
    this.paths = appEnvironment.paths // export paths to make it better accessible
    this.preferences = new Preference(this.paths)
    this.dataCenter = new DataCenter(this.paths)
    this.keybindings = new Keybindings(userDataPath)
    this.menu = new AppMenu(this.preferences, this.keybindings, userDataPath)
    this.windowManager = new WindowManager(this.menu, this.preferences)
  }
}

export default Accessor
