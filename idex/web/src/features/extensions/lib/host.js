/*
 * @Author: Himmeltala
 * @Date: 2026-12-04 15:00:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-04 19:40:00
 * @FilePath: \idex\web\src\features\extensions\lib\host.js
 * @Description: 扩展宿主：登记扩展、归一贡献点，按安装状态交给各处的使用方。
 */

// 宿主接口版本：扩展声明的 apiVersion 高于这个值就不加载，避免旧版 idex 跑新接口。
export const EXTENSION_API = 2

function supports(extension) {
  return !extension.apiVersion || extension.apiVersion <= EXTENSION_API
}

// 贡献点统一成一张表：contributes 里的每一项都按数组存放。
export function contributionsOf(extension) {
  const points = new Map()
  if (!extension.contributes || typeof extension.contributes !== 'object') return points
  for (const [point, value] of Object.entries(extension.contributes)) {
    if (!point) continue
    const values = Array.isArray(value) ? value : [value]
    if (!values.length) continue
    points.set(point, [...(points.get(point) || []), ...values])
  }
  return points
}

// 扩展只拿到一份上下文，不直接摸 idex 的组件与状态。
export function createExtensionHost(initial = [], { settingsFor = null } = {}) {
  let entries = []
  const disposers = new Map()
  // 安装清单：为 null 时全部算启用；App 会按实际的安装状态同步。
  let enabledFilter = null

  // 扩展的设置由设置弹窗渲染；这里只把当前值交给扩展。
  function settingsOf(extension) {
    if (!settingsFor) return null
    try {
      return settingsFor(extension)
    } catch (err) {
      return null
    }
  }

  // 没给安装清单就全用；给了就只算已安装的。
  function active(enabled) {
    if (!Array.isArray(enabled)) return entries
    const set = new Set(enabled)
    return entries.filter((entry) => set.has(entry.extension.id))
  }

  // 某个贡献点上、已安装扩展给出的值，附上所属扩展。
  function contributions(point, enabled) {
    const items = []
    for (const entry of active(enabled)) {
      for (const value of entry.points.get(point) || []) {
        items.push({ extension: entry.extension, value })
      }
    }
    return items
  }

  function point(pointName, enabled) {
    return contributions(pointName, enabled).map((item) => item.value)
  }

  function deactivateAll() {
    for (const [id, dispose] of disposers) {
      try {
        dispose()
      } catch (err) {
        console.warn(`[idex] 扩展 ${id} 的清理函数出错`, err)
      }
    }
    disposers.clear()
  }

  function isActive(id) {
    return !enabledFilter || enabledFilter.has(id)
  }

  // 扩展可选地给 activate(context)，返回的函数在卸载或重载前调用。
  // 只有已安装的扩展才启动，卸载后立即清理。
  function syncActive() {
    for (const entry of entries) {
      const id = entry.extension.id
      if (isActive(id) && !disposers.has(id)) {
        const activate = entry.extension.activate
        if (typeof activate !== 'function') continue
        try {
          const dispose = activate({
            extension: entry.extension,
            settings: settingsOf(entry.extension),
          })
          if (typeof dispose === 'function') disposers.set(id, dispose)
        } catch (err) {
          console.warn(`[idex] 扩展 ${id} 启动出错`, err)
        }
      } else if (!isActive(id) && disposers.has(id)) {
        try {
          disposers.get(id)()
        } catch (err) {
          console.warn(`[idex] 扩展 ${id} 的清理函数出错`, err)
        }
        disposers.delete(id)
      }
    }
  }

  // 扩展是异步加载的，加载完把清单换进来，宿主与各处使用方立即生效。
  function setExtensions(list) {
    deactivateAll()
    entries = (list || [])
      .filter((extension) => extension && supports(extension))
      .map((extension) => ({ extension, points: contributionsOf(extension) }))
    syncActive()
    return entries.map((entry) => entry.extension)
  }

  // 安装状态变化时调用：启用的启动、卸载的清理。
  function setEnabled(list) {
    enabledFilter = Array.isArray(list) ? new Set(list) : null
    syncActive()
  }

  if (Array.isArray(initial) && initial.length) setExtensions(initial)

  return {
    apiVersion: EXTENSION_API,
    get extensions() {
      return entries.map((entry) => entry.extension)
    },
    contributions,
    point,
    settingsOf,
    setExtensions,
    setEnabled,
    dispose: deactivateAll,
  }
}
