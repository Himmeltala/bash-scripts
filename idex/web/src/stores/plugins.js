/*
 * @Author: Himmeltala
 * @Date: 2026-12-04 16:30:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-04 19:40:00
 * @FilePath: \idex\web\src\stores\plugins.js
 * @Description: 扩展的安装状态；扩展随构建打进来，安装只记在本机。
 */
import { computed } from 'vue'
import { defineStore } from 'pinia'
import { useLocalStorage } from '@vueuse/core'
import { extensionState } from '../features/extensions/index.js'

export const usePluginsStore = defineStore('plugins', () => {
  // 显式安装写 true、显式卸载写 false；没记过的按扩展自报的默认值。
  const stored = useLocalStorage('idex.plugins.installed', {})
  // 扩展是异步加载的，这里读的是响应式清单，加载完自动补进列表。
  const catalog = computed(() => extensionState.catalog)

  function itemOf(id) {
    return catalog.value.find((item) => item.id === id) || null
  }

  function isInstalled(id) {
    const item = itemOf(id)
    if (!item || !item.compatible) return false
    const value = stored.value ? stored.value[id] : undefined
    return value === undefined ? item.defaultEnabled : value === true
  }

  const installed = computed(() =>
    extensionState.catalog.filter((item) => isInstalled(item.id)).map((item) => item.id),
  )

  function install(id) {
    const item = itemOf(id)
    if (!item || !item.compatible || isInstalled(id)) return
    stored.value = { ...(stored.value || {}), [id]: true }
  }

  function uninstall(id) {
    if (!isInstalled(id)) return
    stored.value = { ...(stored.value || {}), [id]: false }
  }

  return { catalog, installed, isInstalled, install, uninstall }
})
