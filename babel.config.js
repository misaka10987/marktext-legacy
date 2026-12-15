const isTanbul = require('babel-plugin-istanbul')
const component = require('babel-plugin-component')
const presetEnv = require('@babel/preset-env')

const presetsHash = {
  test: [
    [presetEnv,
    {
      targets: { 'node': 24 }
    }]
  ],
  main: [
    [presetEnv,
    {
      targets: { 'node': 24 }
    }]
  ],
  renderer: [
    [presetEnv,
    {
      useBuiltIns: false,
      targets: {
        electron: require('electron/package.json').version,
        node: 24
      }
    }]
  ]
}

module.exports = function (api) {
  const plugins = []
  const env = api.env()
  const presets = presetsHash[env]

  if (env === 'test') {
    plugins.push(isTanbul)
  } else if (env === 'renderer') {
    plugins.push(
      [component, {
        style: false,
        libraryName: 'element-ui'
      }
    ])
  }

  return {
    presets,
    overrides: [
      { test: /\.ts$/, presets: [require('@babel/preset-typescript')] }
    ],
    plugins
  }
}
