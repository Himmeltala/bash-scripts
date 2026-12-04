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
import { pluginSettingsAccess } from './lib/pluginValues.js'
import { sanitizeExtension } from './lib/validate.js'

// 约定：扩展放在 lib/exts/idex/<名称>-ext/src/index.js，默认导出扩展对象。
// 按目录自动收编，新扩展不用改 idex 的代码；构建时打进来，运行时按安装状态启用。
//
// 贡献点是字符串，目前有人认领的：
//   editor.menus / editor.formatters —— 浏览器里的代码编辑器
//   dock.views                       —— 底部 Dock 的视图入口
//   statusbar.items                  —— 资源管理器底部状态栏的小条目
// 设置不占贡献点，用 extension.settings 声明，由设置弹窗统一渲染。
// 其他功能要接扩展时，用 extensionHost.point('<自己的点>', plugins.installed) 取。
//
// 扩展异步逐个加载：某一个在顶层抛错只记一条错误，不影响页面与其余扩展。

const loaders = import.meta.glob('../../../../../lib/exts/idex/*-ext/src/index.js')

// 面板与设置弹窗读这份状态；加载完成前列表为空。
export const extensionState = reactive({ loaded: false, catalog: [], errors: [] })

const host = createExtensionHost([])
export const extensionHost = host
export const editorHost = createEditorApi(host)
export { EXTENSION_API }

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
    registry.push(clean)
  })

  registry.sort((left, right) => left.id.localeCompare(right.id))
  const catalog = registry.map((extension) => ({
    id: extension.id,
    name: extension.name || extension.id,
    version: extension.version || '',
    description: extension.description || '',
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
