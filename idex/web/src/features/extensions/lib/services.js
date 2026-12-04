/*
 * @Author: Himmeltala
 * @Date: 2026-12-04 19:40:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-04 19:40:00
 * @FilePath: \idex\web\src\features\extensions\lib\services.js
 * @Description: 扩展能用的 idex 能力：由各功能登记，扩展通过 ctx.services 调用。
 */

// Dock 视图等组件用 provide/inject 拿同一入口。
export const EXTENSION_SERVICES_KEY = Symbol('idex.extension.services')

let services = {}

// 各功能登记自己那几项，同名后者覆盖。
export function setExtensionServices(next) {
  if (!next || typeof next !== 'object') return
  services = { ...services, ...next }
}

// 卸载时只摘自己登记的，不碰别人的能力。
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
