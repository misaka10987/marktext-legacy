import type parseArgs from '../cli/parser'
import path from 'path'
import AppPaths, { ensureAppDirectoriesSync } from './paths'

let envId = 0

const patchEnvPath = () => {
  if (process.platform === 'darwin') {
    const current = process.env.PATH || ''
    process.env.PATH = current + (current.endsWith(path.delimiter) ? '' : path.delimiter) + '/Library/TeX/texbin'
  }
}

export class AppEnvironment {
  private readonly _id: number
  private readonly _appPaths: AppPaths
  private readonly _debug: boolean
  private readonly _verbose: boolean
  private readonly _safeMode: boolean

  constructor (options: { debug: boolean, verbose: number, safeMode?: boolean, userDataPath?: string }) {
    this._id = envId++
    this._appPaths = new AppPaths(options.userDataPath)
    this._debug = !!options.debug
    this._verbose = !!options.verbose
    this._safeMode = !!options.safeMode
  }

  /**
   * Returns an unique identifier that can be used with IPC to identify messages from this environment.
   *
   * @returns {number} Returns an unique identifier.
   */
  get id () {
    return this._id
  }

  /**
   * @returns {AppPaths}
   */
  get paths () {
    return this._appPaths
  }

  /**
   * @returns {boolean}
   */
  get debug () {
    return this._debug
  }

  /**
   * @returns {boolean}
   */
  get verbose () {
    return this._verbose
  }

  /**
   * @returns {boolean}
   */
  get safeMode () {
    return this._safeMode
  }
}

/**
 * Create a (global) application environment instance and bootstraps the application.
 *
 * @param {arg.Result} args The parsed application arguments.
 * @returns {AppEnvironment} The current (global) environment.
 */
const setupEnvironment = (args: ReturnType<typeof parseArgs>) => {
  patchEnvPath()

  const debug = args['--debug'] || !!process.env.MARKTEXT_DEBUG || process.env.NODE_ENV !== 'production'
  const verbose = args['--verbose'] || 0
  const safeMode = args['--safe']
  const userDataPath = args['--user-data-dir'] // or null (= default user data path)

  const appEnvironment = new AppEnvironment({
    debug,
    verbose,
    safeMode,
    userDataPath
  })

  ensureAppDirectoriesSync(appEnvironment.paths)

  // Keep this for easier access.
  global.MARKTEXT_DEBUG = debug
  global.MARKTEXT_DEBUG_VERBOSE = verbose
  global.MARKTEXT_SAFE_MODE = safeMode

  return appEnvironment
}

export default setupEnvironment
