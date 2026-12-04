/*
 * @Author: Himmeltala
 * @Date: 2026-12-04 19:40:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-04 19:40:00
 * @FilePath: \idex\web\src\features\extensions\lib\services.js
 * @Description: 扩展能用的 idex 能力：由各功能登记，扩展通过 ctx.services 调用。
 */

// Dock 视图等组件用 provide/inject 拿同一个入口。
export const EXTENSION_SERVICES_KEY = Symbol('idex.extension.services')

let services = {}

// 多个功能各登记自己的那几项，后登记的覆盖同名项。
export function setExtensionServices(next) {
  if (!next || typeof next !== 'object') return
  services = { ...services, ...next }
}

// 功能卸载时只摘掉自己登记的，别把别人的能力一起清掉。
export function clearExtensionServices(keys = null) {
  if (!keys) {
    services = {}
    return
  }
  const next = { ...services }
  for (const key of keys) delete next[key]
  services = next
}

export function extensionServices() {
  return services
}
