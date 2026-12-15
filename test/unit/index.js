import { expect } from 'chai'
import Vue from 'vue'
window.expect = expect
Vue.config.devtools = false
Vue.config.productionTip = false

// require all test files (files that end with .spec.js or .spec.ts)
const testsContext = require.context('./specs', true, /\.spec$/)
testsContext.keys().forEach(testsContext)

// require all src files except main.js for coverage.
// you can also change this to match only the subset of files that
// you want coverage for.
const srcContext = require.context('../../src/renderer', true, /^\.\/(?!main(\.js)?$).+\.(?:js|ts|vue)$/)
srcContext.keys().forEach(srcContext)
