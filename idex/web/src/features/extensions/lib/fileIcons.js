/*
 * @Author: Himmeltala
 * @Date: 2026-12-04 23:00:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-04 23:00:00
 * @FilePath: \idex\web\src\features\extensions\lib\fileIcons.js
 * @Description: 文件图标解析：先用扩展提供的表，没命中回落共享库。
 */
export function iconResolver(contributions, fallbackIcon = null) {
  const names = {}
  const extensions = {}
  let fallback = null
  let resolver = null
  for (const item of contributions || []) {
    if (!item) continue
    if (!resolver && typeof item.resolve === 'function') resolver = item.resolve
    Object.assign(names, item.names || {})
    Object.assign(extensions, item.extensions || {})
    if (item.default) fallback = item.default
  }
  if (resolver) return resolver
  return (name) => {
    const base = String(name || '').split('/').pop().toLowerCase()
    const exact = names[base]
    if (exact) return exact
    const dot = base.lastIndexOf('.')
    const fallbackOf = fallbackIcon ? fallbackIcon(name) : { icon: 'mdi-file-outline', color: '' }
    if (dot < 0) return fallback || fallbackOf
    return extensions[base.slice(dot + 1)] || fallback || fallbackOf
  }
}
