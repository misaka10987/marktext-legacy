import { createInstrumenter } from 'istanbul-lib-instrument'

export default function instrument (source, map) {
  const instrumenter = createInstrumenter({ esModules: true, produceSourceMap: true })
  const code = instrumenter.instrumentSync(source, this.resourcePath, map)
  this.callback(null, code, instrumenter.lastSourceMap())
}
