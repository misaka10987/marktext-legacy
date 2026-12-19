import Module from 'module'
import path from 'path'

// Initialize paths before the renderer imports modules that read __static.
if (process.env.NODE_ENV === 'production') {
  window.__static = path.join(__dirname, 'static').replace(/\\/g, '\\\\')
} else {
  const { globalPaths } = Module as typeof Module & { globalPaths: string[] }
  globalPaths.push(__nodeModules)
}
