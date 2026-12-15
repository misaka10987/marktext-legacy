import { expect } from 'chai'
import Vue from 'vue'
window.expect = expect
Vue.config.devtools = false
Vue.config.productionTip = false

// Load all unit tests.
const testsContext = import.meta.webpackContext('./specs', { recursive: true, regExp: /\.spec\.[jt]s$/ })
testsContext.keys().forEach(testsContext)

// Load all src files except main.js for coverage.
const srcContext = import.meta.webpackContext('../../src/renderer', { recursive: true, regExp: /^\.\/(?!main(\.js)?$).+\.(?:js|ts|vue)$/ })
srcContext.keys().forEach(srcContext)
