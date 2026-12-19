import { promisify } from 'node:util'
import path from 'path'
import crypto from 'crypto'
import fs from 'fs-extra'
import { statSync, constants } from 'fs'
import cp from 'child_process'
import { tmpdir } from 'os'
import dayjs from 'dayjs'
import { Octokit } from '@octokit/rest'
import { isImageFile } from 'common/filesystem/paths'
import { isWindows } from './index'

export const create = async (pathname: string, type: 'directory' | 'file') => {
  return type === 'directory'
    ? await fs.ensureDir(pathname)
    : await fs.outputFile(pathname, '')
}

export const paste = async ({ src, dest, type }: { src: string, dest: string, type: 'cut' | 'copy' }) => {
  return type === 'cut'
    ? await fs.move(src, dest)
    : await fs.copy(src, dest)
}

export const rename = async (src: string, dest: string) => {
  return await fs.move(src, dest)
}

export const getHash = (content: string, encoding: BufferEncoding, type: string) => {
  return crypto.createHash(type).update(content, encoding).digest('hex')
}

export const getContentHash = (content: string) => {
  return getHash(content, 'utf8', 'sha1')
}

/**
 * Moves an image to a relative position.
 *
 * @param {String} cwd The relative base path (project root or full folder path of opened file).
 * @param {String} relativeName The relative directory name.
 * @param {String} filePath The full path to the opened file in editor.
 * @param {String} imagePath The image to move.
 * @returns {String} The relative path the the image from given `filePath`.
 */
export const moveToRelativeFolder = async (cwd: string, relativeName: string, filePath: string, imagePath: string) => {
  if (!relativeName) {
    // Use fallback name according settings description
    relativeName = 'assets'
  } else if (path.isAbsolute(relativeName)) {
    throw new Error('Invalid relative directory name.')
  }

  // Path combination:
  //  - markdown file directory + relative directory name or
  //  - root directory + relative directory name
  const absPath = path.resolve(cwd, relativeName)
  const dstPath = path.resolve(absPath, path.basename(imagePath))
  await fs.ensureDir(absPath)
  await fs.move(imagePath, dstPath, { overwrite: true })

  // Find relative path between given file and saved image.
  const dstRelPath = path.relative(path.dirname(filePath), dstPath)

  if (isWindows) {
    // Use forward slashes for better compatibility with websites.
    return dstRelPath.replace(/\\/g, '/')
  }
  return dstRelPath
}

export const moveImageToFolder = async (pathname: string, image: string | File, outputDir: string) => {
  await fs.ensureDir(outputDir)
  const isPath = typeof image === 'string'
  if (isPath) {
    const dirname = path.dirname(pathname)
    const imagePath = path.resolve(dirname, image)
    const isImage = isImageFile(imagePath)
    if (isImage) {
      const filename = path.basename(imagePath)
      const extname = path.extname(imagePath)
      const noHashPath = path.join(outputDir, filename)
      if (noHashPath === imagePath) {
        return imagePath
      }
      const hash = getContentHash(imagePath)
      // To avoid name conflict.
      const hashFilePath = path.join(outputDir, `${hash}${extname}`)
      await fs.copy(imagePath, hashFilePath)
      return hashFilePath
    } else {
      return Promise.resolve(image)
    }
  } else {
    const imagePath = path.join(outputDir, `${dayjs().format('YYYY-MM-DD-HH-mm-ss')}-${image.name}`)
    await fs.writeFile(imagePath, Buffer.from(await image.arrayBuffer()))
    return imagePath
  }
}

interface UploadPreferences {
  currentUploader: string
  imageBed: { github: { owner: string, repo: string, branch: string } }
  githubToken: string | null
  cliScript: string
}

export const uploadImage = async (pathname: string, image: string | File, preferences: UploadPreferences): Promise<string> => {
  const { currentUploader, imageBed, githubToken: auth, cliScript } = preferences
  if (currentUploader === 'none') throw new Error('No image uploader provided.')
  const source = typeof image === 'string' ? path.resolve(path.dirname(pathname), image) : image
  if (typeof source === 'string' && !isImageFile(source)) return String(image)
  const size = typeof source === 'string' ? (await fs.stat(source)).size : source.size
  if (size > 5 * 1024 * 1024) {
    throw new Error('Cannot upload more than 5M image, the image will be copied to the image folder')
  }

  if (currentUploader === 'github') {
    const { owner, repo, branch } = imageBed.github
    const filename = typeof source === 'string' ? path.basename(source) : source.name
    const bytes = typeof source === 'string' ? await fs.readFile(source) : Buffer.from(await source.arrayBuffer())
    const octokit = new Octokit({ auth })
    const result = await octokit.repos.createOrUpdateFileContents({
      owner,
      repo,
      branch: branch || undefined,
      path: dayjs().format('YYYY/MM/DD-HH-mm-ss') + '-' + filename,
      message: `Upload by MarkText at ${dayjs().format('YYYY-MM-DD HH:mm:ss')}`,
      content: bytes.toString('base64')
    })
    const url = result.data.content?.download_url
    if (!url) throw new Error('Upload failed, the image will be copied to the image folder')
    return url
  }

  if (currentUploader !== 'cliScript' && currentUploader !== 'picgo') throw new Error('Unknown uploader')
  const temporary = typeof source !== 'string'
  const filepath = temporary ? path.join(tmpdir(), crypto.randomUUID()) : source
  if (temporary) await fs.writeFile(filepath, Buffer.from(await source.arrayBuffer()))
  try {
    const run = promisify(cp.execFile)
    if (currentUploader === 'cliScript') return (await run(cliScript, [filepath])).stdout.trim()
    const { stdout } = await run('picgo', ['u', filepath])
    const parts = stdout.split('[PicGo SUCCESS]:')
    if (parts.length !== 2) throw new Error('PicGo upload error')
    return parts[1].trim()
  } finally {
    if (temporary) await fs.unlink(filepath)
  }
}

export const isFileExecutableSync = (filepath: string) => {
  try {
    const stat = statSync(filepath)
    return stat.isFile() && (stat.mode & (constants.S_IXUSR | constants.S_IXGRP | constants.S_IXOTH)) !== 0
  } catch {
    // err ignored
    return false
  }
}
