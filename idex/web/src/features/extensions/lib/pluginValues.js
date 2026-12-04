/*
 * @Author: Himmeltala
 * @Date: 2026-12-04 17:00:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-04 20:10:00
 * @FilePath: \idex\web\src\features\extensions\lib\pluginValues.js
 * @Description: 扩展设置的只读入口：宿主把当前扩展那份配置交给扩展，扩展不碰存储。
 */
import { normalizeSettingValue } from './pluginSchema.js'

const STORAGE_KEY = 'idex.plugins.settings'

function readAll() {
  if (typeof localStorage === 'undefined') return {}
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const data = raw ? JSON.parse(raw) : {}
    return data && typeof data === 'object' ? data : {}
  } catch (err) {
    return {}
  }
}

// 键的形状与设置弹窗一致：plugin.<扩展 id>.<扩展自己的键>。
export function pluginSettingsAccess(extension) {
  const rows = new Map()
  for (const row of (extension.settings && extension.settings.schema) || []) {
    if (row && row.key) rows.set(row.key, row)
  }
  return {
    get(key) {
      const full = `plugin.${extension.id}.${key}`
      const row = rows.get(key)
      if (!row) return undefined
      const values = readAll()
      return normalizeSettingValue(row, full in values ? values[full] : undefined)
    },
  }
}
