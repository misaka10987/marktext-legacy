import formatter from 'eslint-friendly-formatter'
import path from 'node:path'
import webpack from 'webpack'
import ESLintPlugin from 'eslint-webpack-plugin'

import { getEnvironmentDefinitions } from './marktextEnvironment.js'
import pkg from '../package.json' with { type: 'json' }

const { dependencies } = pkg

const isProduction = process.env.NODE_ENV === 'production'

/** @type {import('webpack').Configuration} */
const mainConfig = {
  mode: 'development',
  devtool: 'eval-cheap-module-source-map',
  optimization: {
    emitOnErrors: false
  },
  entry: {
    main: path.join(import.meta.dirname, '../src/main/index.js')
  },
  externals: [
    ...Object.keys(dependencies || {})
  ],
  module: {
    rules: [
      {
        test: /\.ts$/,
        loader: path.join(import.meta.dirname, 'strip-types.js'),
        exclude: /node_modules/
      },
      {
        test: /\.node$/,
        loader: 'node-loader',
        options: {
          name: '[name].[ext]'
        }
      }
    ]
  },
  node: {
    __dirname: !isProduction,
    __filename: !isProduction
  },
  cache: false,
  output: {
    filename: '[name].js',
    libraryTarget: 'commonjs2',
    path: path.join(import.meta.dirname, '../dist/electron')
  },
  plugins: [
    new ESLintPlugin({
      extensions: ['js', 'ts'],
      files: [
        'src',
        'test'
      ],
      exclude: [
        'node_modules'
      ],
      emitError: true,
      failOnError: true,
      // NB: Threads must be disabled, otherwise no errors are emitted.
      threads: false,
      formatter,
      context: path.resolve(import.meta.dirname, '../'),
      overrideConfigFile: '.eslintrc.json',
      overrideConfig: { rules: { 'no-debugger': isProduction ? 'error' : 'off' } }
    }),
    // Add global environment definitions.
    new webpack.DefinePlugin(getEnvironmentDefinitions())
  ],
  resolve: {
    alias: {
      'common': path.join(import.meta.dirname, '../src/common')
    },
    extensions: ['.js', '.ts', '.json', '.node']
  },
  target: 'electron-main'
}

// Fix debugger breakpoints
if (!isProduction && process.env.MARKTEXT_BUILD_VSCODE_DEBUG) {
  mainConfig.devtool = 'inline-source-map'
}

/**
 * Adjust mainConfig for development settings
 */
if (!isProduction) {
  mainConfig.cache = {
    name: 'main-dev',
    type: 'filesystem'
  }
  mainConfig.plugins.push(
    new webpack.DefinePlugin({
      '__static': `"${path.join(import.meta.dirname, '../static').replace(/\\/g, '\\\\')}"`
    })
  )
}

/**
 * Adjust mainConfig for production settings
 */
if (isProduction) {
  mainConfig.devtool = 'nosources-source-map'
  mainConfig.mode = 'production'
  mainConfig.optimization.minimize = true
}

export default mainConfig
