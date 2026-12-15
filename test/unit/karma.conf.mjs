import fs from 'node:fs'
import path from 'node:path'
import { merge } from 'webpack-merge'
import webpack from 'webpack'

import baseConfig from '../../.electron-vue/webpack.renderer.config.js'

// Keep Karma's HTML and scripts separate from the application bundle.
const outputPath = path.resolve(import.meta.dirname, '../../dist/unit')
fs.mkdirSync(outputPath, { recursive: true })

const webpackConfig = merge(baseConfig, {
  devtool: 'inline-source-map',
  cache: false,
  module: {
    rules: [{
      enforce: 'post',
      test: /\.[jt]s$/,
      include: path.resolve(import.meta.dirname, '../../src'),
      exclude: /assets[\\/]libs/,
      loader: path.resolve(import.meta.dirname, 'coverage-loader.mjs')
    }]
  },
  output: {
    path: outputPath,
    publicPath: '/'
  },
  plugins: [
    new webpack.DefinePlugin({
      'process.env.NODE_ENV': '"development"'
    })
  ]
})

// ripgrep resolves the platform-specific executable relative to its own package.
delete webpackConfig.entry
webpackConfig.externals = { '@vscode/ripgrep': 'commonjs @vscode/ripgrep' }
delete webpackConfig.output.libraryTarget

export default config => {
  config.set({
    browserNoActivityTimeout: 120000,
    browserDisconnectTimeout: 60000,
    browsers: ['CustomElectron'],
    customLaunchers: {
      CustomElectron: {
        base: 'Electron',
        browserWindowOptions: {
          webPreferences: {
            contextIsolation: false,
            spellcheck: false,
            nodeIntegration: true,
            webSecurity: false,
            sandbox: false
          }
        }
      }
    },
    mode: 'development',
    client: {
      useIframe: false
    },
    coverageReporter: {
      dir: './coverage',
      reporters: [
        { type: 'lcov', subdir: '.' },
        { type: 'text-summary' }
      ]
    },
    frameworks: ['mocha', 'webpack'],
    files: ['./index.js'],
    preprocessors: {
      './index.js': ['webpack', 'sourcemap']
    },
    reporters: ['spec', 'coverage'],
    singleRun: true,
    webpack: webpackConfig,
    webpackMiddleware: {
      noInfo: true
    }
  })
}
