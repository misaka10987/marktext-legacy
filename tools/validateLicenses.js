import path from 'node:path'
import thirdPartyChecker from '../.electron-vue/thirdPartyChecker.js'
const rootDir = path.resolve(import.meta.dirname, '..')

thirdPartyChecker.validateLicenses(rootDir)
