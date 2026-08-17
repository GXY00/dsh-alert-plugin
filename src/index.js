// alert-plugin host 入口：把用户提供的提示音文件通过 webServer 路由提供给浏览器
// （客户端无法直接读本地文件）。两个音效，路由各自独立：
//   /alert-sound          回答完毕提示音 —— assets/alert.mp3（或任意音频，或 config.soundPath）
//   /alert-approval-sound 审批提示音     —— assets/sp.mp3（或 sp.* 音频，或 config.approvalSoundPath）
// 只依赖 node: 内置模块，无外部依赖，可被 loader 从任意位置加载。

import { readdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { extname, join } from 'node:path'

export const name = 'alert-plugin'
export const inject = ['webServer']

/** 支持的音频扩展名 → Content-Type。 */
const AUDIO_TYPES = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.oga': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.flac': 'audio/flac'
}

/** 解析回答完毕提示音路径：config.soundPath 优先，否则 assets/ 里挑一个。 */
async function resolveSoundPath(ctx, config) {
  if (config?.soundPath) return config.soundPath

  // src/index.js → 插件根目录
  const pluginDir = fileURLToPath(new URL('..', import.meta.url))
  const assetsDir = join(pluginDir, 'assets')

  let chosen
  try {
    const entries = (await readdir(assetsDir))
      .filter((name) => Object.hasOwn(AUDIO_TYPES, extname(name).toLowerCase()))
    chosen = entries.includes('alert.mp3') ? 'alert.mp3' : entries.sort()[0]
  } catch {
    chosen = undefined
  }

  if (chosen === undefined) {
    ctx.logger.warn(
      'alert-plugin: 在 %s 未找到提示音文件（支持 %s），请放入 alert.mp3 或任意音频文件，或配置 config.soundPath',
      assetsDir,
      Object.keys(AUDIO_TYPES).join(' / ')
    )
    return undefined
  }
  ctx.logger.info('alert-plugin: 使用提示音文件 %s', join(assetsDir, chosen))
  return join(assetsDir, chosen)
}

/** 解析审批提示音路径：config.approvalSoundPath 优先，否则 assets/ 里名为 sp.* 的文件。 */
async function resolveApprovalSoundPath(ctx, config) {
  if (config?.approvalSoundPath) return config.approvalSoundPath

  const pluginDir = fileURLToPath(new URL('..', import.meta.url))
  const assetsDir = join(pluginDir, 'assets')

  let chosen
  try {
    const entries = (await readdir(assetsDir))
      .filter((name) => Object.hasOwn(AUDIO_TYPES, extname(name).toLowerCase()))
    chosen = entries.includes('sp.mp3') ? 'sp.mp3' : entries.find((name) => name.toLowerCase().startsWith('sp.'))
  } catch {
    chosen = undefined
  }

  if (chosen === undefined) {
    ctx.logger.warn(
      'alert-plugin: 审批提示音未找到（请在 %s 放入 sp.mp3 或 sp.* 音频文件，或配置 config.approvalSoundPath）',
      assetsDir
    )
    return undefined
  }
  ctx.logger.info('alert-plugin: 使用审批提示音文件 %s', join(assetsDir, chosen))
  return join(assetsDir, chosen)
}

/** 注册一个音频路由：每次请求重新读盘，替换文件即生效，无需重启。 */
function serveAudioRoute(ctx, path, getPath, missingMessage) {
  return ctx.webServer.register({
    kind: 'exact',
    path,
    handler: async (req, res) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405)
        res.end()
        return
      }
      const soundPath = getPath()
      if (!soundPath) {
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
        res.end(missingMessage)
        return
      }
      try {
        const body = await readFile(soundPath)
        res.writeHead(200, {
          'content-type': AUDIO_TYPES[extname(soundPath).toLowerCase()] ?? 'application/octet-stream',
          'content-length': body.length,
          'cache-control': 'no-cache'
        })
        res.end(req.method === 'HEAD' ? undefined : body)
      } catch {
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
        res.end('alert-plugin: 提示音文件不存在')
      }
    }
  })
}

export function apply(ctx, config = {}) {
  let soundPath
  let approvalSoundPath

  ctx.effect(
    () => serveAudioRoute(ctx, '/alert-sound', () => soundPath,
      'alert-plugin: 提示音文件未配置（请放入 assets/alert.mp3 或配置 soundPath）'),
    'alert-plugin: sound route'
  )
  ctx.effect(
    () => serveAudioRoute(ctx, '/alert-approval-sound', () => approvalSoundPath,
      'alert-plugin: 审批提示音文件未配置（请放入 assets/sp.mp3 或配置 approvalSoundPath）'),
    'alert-plugin: approval sound route'
  )

  // 应用期解析一次；文件缺失时路由仍在，放入文件后即可用。
  resolveSoundPath(ctx, config).then((path) => { soundPath = path })
  resolveApprovalSoundPath(ctx, config).then((path) => { approvalSoundPath = path })
}
