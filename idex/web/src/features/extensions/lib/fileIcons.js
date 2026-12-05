/*
 * @Author: Himmeltala
 * @Date: 2026-12-04 23:00:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-05 23:50:00
 * @FilePath: \idex\web\src\features\extensions\lib\fileIcons.js
 * @Description: 文件与目录图标解析：先用扩展提供的表，没命中回落共享库。
 */
export function iconResolver(contributions, fallbackIcon = null) {
  const names = {}
  const extensions = {}
  const folders = {}
  let fallback = null
  let resolver = null
  for (const item of contributions || []) {
    if (!item) continue
    if (!resolver && typeof item.resolve === 'function') resolver = item.resolve
    Object.assign(names, item.names || {})
    Object.assign(extensions, item.extensions || {})
    Object.assign(folders, item.folders || {})
    if (item.default) fallback = item.default
  }
  // 自定义解析函数自己处理目录与展开状态；返空时由调用方回落内置文件夹图标。
  if (resolver) return (name, state) => resolver(name, state)
  return (name, state = {}) => {
    const base = String(name || '').split('/').pop().toLowerCase()
    const exact = names[base]
    if (exact) return exact
    if (state.dir) return folders[state.open ? 'open' : 'closed'] || null
    const dot = base.lastIndexOf('.')
    const fallbackOf = fallbackIcon ? fallbackIcon(name) : { icon: 'mdi-file-outline', color: '' }
    if (dot < 0) return fallback || fallbackOf
    return extensions[base.slice(dot + 1)] || fallback || fallbackOf
  }
}
