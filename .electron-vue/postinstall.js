import fs from 'node:fs'
import path from 'node:path'

// WORKAROUND: electron-builder downloads the wrong prebuilt architecture on macOS and the reason is unknown.
//   For now, we rebuild all native libraries from source.
const keytarPath = path.resolve(import.meta.dirname, '../node_modules/keytar')
if (process.platform === 'darwin' && fs.existsSync(keytarPath)) {
  const keytarPackageJsonPath = path.join(keytarPath, 'package.json')
  let packageText = fs.readFileSync(keytarPackageJsonPath, { encoding : 'utf-8' })

  packageText = packageText.replace(/"install": "prebuild-install \|\| npm run build",/i, '"install": "npm run build",')
  fs.writeFileSync(keytarPackageJsonPath, packageText, { encoding : 'utf-8' })
}
