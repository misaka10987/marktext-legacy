import formatter from 'eslint-friendly-formatter'
import path from 'node:path'
import webpack from 'webpack'
import CopyWebpackPlugin from 'copy-webpack-plugin'
import MiniCssExtractPlugin from 'mini-css-extract-plugin'
import HtmlWebpackPlugin from 'html-webpack-plugin'
import VueLoaderPlugin from 'vue-loader/lib/plugin.js'
import SpritePlugin from 'svg-sprite-loader/plugin.js'
import postcssPresetEnv from 'postcss-preset-env'
import { BundleAnalyzerPlugin } from 'webpack-bundle-analyzer'
import ESLintPlugin from 'eslint-webpack-plugin'

import { getRendererEnvironmentDefinitions } from './marktextEnvironment.js'
import pkg from '../package.json' with { type: 'json' }

const { dependencies } = pkg

const isProduction = process.env.NODE_ENV === 'production'
/**
 * List of node_modules to include in webpack bundle
 * Required for specific packages like Vue UI libraries
 * that provide pure *.vue files that need compiling
 * https://simulatedgreg.gitbooks.io/electron-vue/content/en/webpack-configurations.html#white-listing-externals
 */
const whiteListedModules = ['vue', 'vega-embed', 'mermaid']

/** @type {import('webpack').Configuration} */
const rendererConfig = {
  mode: 'development',
  devtool: 'eval-cheap-module-source-map',
  optimization: {
    emitOnErrors: false
  },
  infrastructureLogging: {
    level: 'warn',
  },
  entry: {
    renderer: path.join(import.meta.dirname, '../src/renderer/main.js')
  },
  externals: [
    ...Object.keys(dependencies || {}).filter(d => !whiteListedModules.includes(d))
  ],
  module: {
    rules: [
      {
        test: path.join(import.meta.dirname, '../src/muya/lib/assets/libs/snap.svg-min.js'),
        use: { loader: 'imports-loader', options: { wrapper: 'window', additionalCode: 'var module = { exports: 0 }' } }
      },
      {
        test: /\.vue$/,
        use: {
          loader: 'vue-loader',
          options: {
            sourceMap: true
          }
        }
      },
      {
        test: /(theme\-chalk(?:\/|\\)index|exportStyle|katex|github\-markdown|prism[\-a-z]*|\.theme|headerFooterStyle)\.css$/,
        use: [
          'to-string-loader',
          'css-loader'
        ]
      },
      {
        test: /\.css$/,
        exclude: /(theme\-chalk(?:\/|\\)index|exportStyle|katex|github\-markdown|prism[\-a-z]*|\.theme|headerFooterStyle)\.css$/,
        use: [
          isProduction ? MiniCssExtractPlugin.loader : 'style-loader',
          {
            loader: 'css-loader',
            options: { importLoaders: 1 }
          },
          {
            loader: 'postcss-loader',
            options: {
              postcssOptions: {
                plugins: [
                  postcssPresetEnv({ stage: 0 })
                ],
              },
            }
          }
        ]
      },
      {
        test: /\.html$/,
        use: 'vue-html-loader'
      },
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
      },
      {
        test: /\.svg$/,
        use: [
          {
            loader: 'svg-sprite-loader',
            options: {
              extract: true,
              publicPath: './static/'
            }
          },
          'svgo-loader'
        ]
      },
      {
        test: /\.(png|jpe?g|gif)(\?.*)?$/,
        type: 'asset',
        generator: {
          filename: 'images/[name].[contenthash:8][ext]'
        }
      },
      {
        test: /\.(mp4|webm|ogg|mp3|wav|flac|aac)(\?.*)?$/,
        type: 'asset/resource',
        generator: {
          filename: 'media/[name].[contenthash:8][ext]'
        }
      },
      {
        test: /\.(woff2?|eot|ttf|otf)(\?.*)?$/,
        type: 'asset/resource',
        generator: {
          filename: 'fonts/[name].[contenthash:8][ext]'
        }
      },
      {
        test: /\.md$/,
        type: 'asset/source'
      }
    ]
  },
  node: {
    __dirname: !isProduction,
    __filename: !isProduction
  },
  plugins: [
    new ESLintPlugin({
      cache: !isProduction,
      extensions: ['js', 'ts', 'vue'],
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
    new SpritePlugin(),
    new HtmlWebpackPlugin({
      filename: 'index.html',
      template: path.resolve(import.meta.dirname, '../src/index.ejs'),
      minify: {
        collapseWhitespace: true,
        removeAttributeQuotes: true,
        removeComments: true,
        minifyJS: true,
        minifyCSS: true
      }
    }),
    new webpack.DefinePlugin(getRendererEnvironmentDefinitions()),
    new VueLoaderPlugin()
  ],
  cache: false,
  output: {
    filename: '[name].js',
    libraryTarget: 'commonjs2',
    path: path.join(import.meta.dirname, '../dist/electron'),
    assetModuleFilename: 'assets/[name].[contenthash:8][ext]',
    asyncChunks: true
  },
  resolve: {
    alias: {
      'main': path.join(import.meta.dirname, '../src/main'),
      '@': path.join(import.meta.dirname, '../src/renderer'),
      'common': path.join(import.meta.dirname, '../src/common'),
      'muya': path.join(import.meta.dirname, '../src/muya'),
      snapsvg: path.join(import.meta.dirname, '../src/muya/lib/assets/libs/snap.svg-min.js'),
      'vue$': 'vue/dist/vue.esm.js'
    },
    extensions: ['.js', '.ts', '.vue', '.json', '.css', '.node']
  },
  target: 'electron-renderer'
}

/**
 * Adjust rendererConfig for development settings
 */
if (!isProduction) {
  rendererConfig.cache = { type: 'memory' }
  // NOTE: Caching between builds is currently not possible because all SVGs are invalid on second build due to svgo-loader.
  // rendererConfig.cache = {
  //   name: 'renderer-dev',
  //   type: 'filesystem'
  // }
  rendererConfig.plugins.push(
    new webpack.DefinePlugin({
      '__nodeModules': JSON.stringify(path.resolve(import.meta.dirname, '../node_modules')),
      '__static': `"${path.join(import.meta.dirname, '../static').replace(/\\/g, '\\\\')}"`
    })
  )
}

if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test' &&
  !process.env.MARKTEXT_DEV_HIDE_BROWSER_ANALYZER) {
  rendererConfig.plugins.push(
    new BundleAnalyzerPlugin()
  )
}

// Fix debugger breakpoints
if (!isProduction && process.env.MARKTEXT_BUILD_VSCODE_DEBUG) {
  rendererConfig.devtool = 'inline-source-map'
}

/**
 * Adjust rendererConfig for production settings
 */
if (isProduction) {
  rendererConfig.devtool = 'nosources-source-map'
  rendererConfig.mode = 'production'
  rendererConfig.optimization.minimize = true

  rendererConfig.plugins.push(
    new webpack.DefinePlugin({
      'process.env.UNSPLASH_ACCESS_KEY': JSON.stringify(process.env.UNSPLASH_ACCESS_KEY)
    }),
    new MiniCssExtractPlugin({
      // Options similar to the same options in webpackOptions.output
      // both options are optional
      filename: '[name].[contenthash].css',
      chunkFilename: '[id].[contenthash].css'
    }),
    new CopyWebpackPlugin({
      patterns: [
        {
          from: path.join(import.meta.dirname, '../static'),
          to: path.join(import.meta.dirname, '../dist/electron/static'),
          globOptions: {
            ignore: ['.*']
          }
        },
        {
          from: path.resolve(import.meta.dirname, '../node_modules/codemirror/mode/*/*').replace(/\\/g, '/'),
          to: path.join(import.meta.dirname, '../dist/electron/codemirror/mode/[name]/[name][ext]')
        }
      ]
    })
  )
}

export default rendererConfig
