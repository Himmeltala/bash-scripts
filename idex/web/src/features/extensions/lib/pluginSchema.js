/*
 * @Author: Himmeltala
 * @Date: 2026-12-04 18:00:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-04 18:00:00
 * @FilePath: \idex\web\src\features\editor\extensions\pluginSchema.js
 * @Description: 插件声明的设置项校验与展平，设置弹窗只吃这里筛过的行。
 */

export const SETTING_TYPES = ['bool', 'int', 'float', 'string', 'enum', 'dir_list']

// 插件设置键：plugin.<插件 id>.<插件自己的键>。
export function pluginSettingKey(pluginId, key) {
  return `plugin.${pluginId}.${key}`
}

// 形状不对的行直接丢掉，免得设置弹窗渲染到一半崩掉。
export function validSettingRow(row) {
  if (!row || typeof row !== 'object') return false
  if (typeof row.key !== 'string' || !row.key.trim()) return false
  if (!SETTING_TYPES.includes(row.type)) return false
  if (row.type === 'enum' && !(Array.isArray(row.choices) && row.choices.length)) return false
  if ((row.type === 'int' || row.type === 'float') && !Number.isFinite(Number(row.default))) {
    return false
  }
  return true
}

// 读回本地值时按行声明校验：类型不对、超出范围、枚举值退役都回默认，别让旧值弄坏控件。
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

// 把已安装插件的设置项摊平成设置登记表的行；一个插件一个分类。
export function pluginSettingRows(catalog, installed, warn = null) {
  const set = new Set(installed || [])
  const rows = []
  for (const plugin of catalog || []) {
    if (!set.has(plugin.id)) continue
    const settings = plugin.extension && plugin.extension.settings
    if (!settings || !Array.isArray(settings.schema)) continue
    for (const row of settings.schema) {
      if (!validSettingRow(row)) {
        if (warn) warn(`[idex] 插件 ${plugin.id} 的设置项 ${row && row.key} 不合法，已忽略`)
        continue
      }
      rows.push({
        ...row,
        key: pluginSettingKey(plugin.id, row.key),
        label: row.label || row.key,
        group: settings.group || plugin.name,
        icon: settings.icon || 'mdi-puzzle-outline',
        plugin: plugin.id,
      })
    }
  }
  return rows
}
