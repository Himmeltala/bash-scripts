/*
 * @Author: Himmeltala
 * @Date: 2026-12-04 18:00:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-04 18:00:00
 * @FilePath: \idex\web\src\features\extensions\lib\extensionSettings.js
 * @Description: 扩展设置的校验、展平与取值。
 */

export const SETTING_TYPES = ['bool', 'int', 'float', 'string', 'enum', 'dir_list']

// 设置键：extension.<扩展 id>.<扩展自己的键>。
export function extensionSettingKey(pluginId, key) {
  return `extension.${pluginId}.${key}`
}

// 工作区作用域另起一份，后缀是工作区 id。
export function extensionSettingStorageKey(pluginId, row, workspaceId = '') {
  const base = extensionSettingKey(pluginId, row.key)
  return row && row.scope === 'workspace' ? `${base}@${workspaceId || ''}` : base
}

// 新键没值时按 aliases 找旧键，再按行声明校验。
export function extensionSettingValue(values, pluginId, row, workspaceId = '') {
  const store = values || {}
  const keys = [row.key, ...(Array.isArray(row.aliases) ? row.aliases : [])]
  for (const key of keys) {
    const full = extensionSettingStorageKey(pluginId, { ...row, key }, workspaceId)
    if (full in store) return normalizeSettingValue(row, store[full])
  }
  return normalizeSettingValue(row, undefined)
}

// 形状不对的行直接丢掉，别让设置弹窗崩掉。
export function validSettingRow(row) {
  if (!row || typeof row !== 'object') return false
  if (typeof row.key !== 'string' || !row.key.trim()) return false
  if (!SETTING_TYPES.includes(row.type)) return false
  if (row.type === 'enum' && !(Array.isArray(row.choices) && row.choices.length)) return false
  if ((row.type === 'int' || row.type === 'float') && !Number.isFinite(Number(row.default))) {
    return false
  }
  if (row.scope !== undefined && row.scope !== 'workspace') return false
  if (row.aliases !== undefined && !(Array.isArray(row.aliases) && row.aliases.every((key) => typeof key === 'string'))) {
    return false
  }
  return true
}

// 类型、范围、枚举对不上就回默认。
export function normalizeSettingValue(row, value) {
  if (!row) return value
  if (value === undefined || value === null) return row.default
  if (row.type === 'bool') return typeof value === 'boolean' ? value : row.default
  if (row.type === 'int' || row.type === 'float') {
    const number = Number(value)
    if (!Number.isFinite(number)) return row.default
    const rounded = row.type === 'int' ? Math.trunc(number) : number
    if (Number.isFinite(row.minimum) && rounded < row.minimum) return row.minimum
    if (Number.isFinite(row.maximum) && rounded > row.maximum) return row.maximum
    return rounded
  }
  if (row.type === 'enum') {
    const hit = (row.choices || []).some((choice) => choice && choice.value === value)
    return hit ? value : row.default
  }
  return typeof value === 'string' ? value : row.default
}

// 已安装扩展的设置项摊平成登记表。
export function extensionSettingRows(catalog, installed, warn = null) {
  const set = new Set(installed || [])
  const rows = []
  for (const item of catalog || []) {
    if (!set.has(item.id)) continue
    const settings = item.extension && item.extension.settings
    if (!settings || !Array.isArray(settings.schema)) continue
    for (const row of settings.schema) {
      if (!validSettingRow(row)) {
        if (warn) warn(`[idex] 扩展 ${item.id} 的设置项 ${row && row.key} 不合法，已忽略`)
        continue
      }
      rows.push({
        ...row,
        key: extensionSettingKey(item.id, row.key),
        extensionKey: row.key,
        label: row.label || row.key,
        group: settings.group || item.name,
        icon: settings.icon || 'mdi-puzzle-outline',
        extensionId: item.id,
      })
    }
  }
  return rows
}
