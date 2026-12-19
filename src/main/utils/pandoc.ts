// Copy from https://github.com/utatti/simple-pandoc/blob/master/index.js
import { spawn } from 'child_process'
import commandExists from 'command-exists'
import { isFile2 } from 'common/filesystem'

const pandocCommand = 'pandoc'

const getOverride = () => {
  const override = process.env.MARKTEXT_PANDOC
  if (override && isFile2(override)) {
    return override
  }
}

const pandoc = (from: string, to: string, ...args: string[]) => {
  const command = getOverride() ?? pandocCommand
  const option = ['-s', from, '-t', to].concat(args)

  const converter = () => new Promise<string>((resolve, reject) => {
    const proc = spawn(command, option)
    proc.on('error', reject)
    let data = ''
    proc.stdout.on('data', chunk => {
      data += chunk.toString()
    })
    proc.stdout.on('end', () => resolve(data))
    proc.stdout.on('error', reject)
    proc.stdin.end()
  })

  converter.stream = (srcStream: NodeJS.ReadableStream) => {
    const proc = spawn(command, option)
    srcStream.pipe(proc.stdin)
    return proc.stdout
  }

  return converter
}

pandoc.exists = () => {
  return !!getOverride() || commandExists.sync(pandocCommand)
}

export default pandoc
