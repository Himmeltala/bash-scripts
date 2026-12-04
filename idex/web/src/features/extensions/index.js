/*
 * @Author: Himmeltala
 * @Date: 2026-12-04 15:00:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-04 19:40:00
 * @FilePath: \idex\web\src\features\extensions\index.js
 * @Description: idex 扩展的接入点：自动收编 lib/exts/idex/*-ext 下的扩展。
 */
import { reactive } from 'vue'
import { EXTENSION_API, createExtensionHost } from './lib/host.js'
import { createEditorApi } from './lib/editor.js'
import { createCommandApi } from './lib/commands.js'
import { extensionSettingsAccess } from './lib/extensionValues.js'
import { sanitizeExtension } from './lib/validate.js'

// 扩展放在 lib/exts/idex/<名称>-ext/src/index.js，构建期自动收编；贡献点见 extension-api.d.ts。
// 扩展异步逐个加载，一个失败只记错误，不影响页面与其余扩展。

const loaders = import.meta.glob('../../../../../lib/exts/idex/*-ext/src/index.js')
// 名称之外的元数据只认 package.json。
const manifests = import.meta.glob('../../../../../lib/exts/idex/*-ext/package.json', { eager: true })
// 每个扩展的 README.md 是它的说明文档，扩展面板里直接展示。
const readmes = import.meta.glob('../../../../../lib/exts/idex/*-ext/README.md', {
  eager: true,
  query: '?raw',
  import: 'default',
})

function dirOf(file) {
  return String(file).replace(/\/src\/index\.js$/, '')
}

function manifestOf(file) {
  const mod = manifests[`${dirOf(file)}/package.json`]
  return (mod && mod.default) || null
}

function readmeOf(file) {
  return readmes[`${dirOf(file)}/README.md`] || ''
}

// 面板与设置弹窗读这份状态。
export const extensionState = reactive({ loaded: false, catalog: [], errors: [] })

const host = createExtensionHost([])
export const extensionHost = host
export const editorHost = createEditorApi(host)
export const extensionCommands = createCommandApi(host)

function fail(errors, file, message) {
  errors.push({ file, message })
  console.warn(`[idex] 扩展 ${file}：${message}`)
}

export async function loadExtensions() {
  const files = Object.entries(loaders)
  const results = await Promise.allSettled(files.map(async ([file, load]) => ({ file, mod: await load() })))
  const registry = []
  const errors = []
  const seen = new Set()

  results.forEach((result, index) => {
    const file = files[index][0]
    if (result.status === 'rejected') {
      fail(errors, file, result.reason && result.reason.message ? result.reason.message : '加载失败')
      return
    }
    const extension = result.value.mod && result.value.mod.default
    if (!extension || typeof extension !== 'object' || typeof extension.id !== 'string' || !extension.id) {
      fail(errors, file, '没有默认导出扩展对象')
      return
    }
    if (seen.has(extension.id)) {
      fail(errors, file, `扩展 id 重复：${extension.id}`)
      return
    }
    seen.add(extension.id)
    const { extension: clean, warnings } = sanitizeExtension(extension)
    for (const warning of warnings) fail(errors, file, warning)
    const manifest = manifestOf(file)
    if (!manifest || !manifest.version) {
      fail(errors, file, 'package.json 缺少 version，按 0.0.0 登记')
    }
    const readme = readmeOf(file)
    if (!readme.trim()) fail(errors, file, '缺少 README.md')
    registry.push({ extension: clean, manifest, readme })
  })

  registry.sort((left, right) => left.extension.id.localeCompare(right.extension.id))
  const catalog = registry.map(({ extension, manifest, readme }) => ({
    id: extension.id,
    // 展示名给界面用，其余元数据只认 package.json。
    name: extension.name || (manifest && manifest.name) || extension.id,
    version: (manifest && manifest.version) || '0.0.0',
    description: extension.description || (manifest && manifest.description) || '',
    permissions: Array.isArray(extension.permissions) ? extension.permissions : [],
    readme,
    defaultEnabled: extension.defaultEnabled !== false,
    compatible: !extension.apiVersion || extension.apiVersion <= EXTENSION_API,
    extension,
  }))

  extensionState.catalog.splice(0, extensionState.catalog.length, ...catalog)
  extensionState.errors.splice(0, extensionState.errors.length, ...errors)
  extensionState.loaded = true

  // 接口版本对不上的扩展只显示在列表里，不接进宿主。
  host.setExtensions(catalog.filter((item) => item.compatible).map((item) => item.extension))
  return catalog
}

void loadExtensions()
