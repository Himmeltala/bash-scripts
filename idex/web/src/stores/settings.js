/*
 * @Author: Himmeltala
 * @Date: 2026-11-28 10:05:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-11-28 10:05:00
 * @FilePath: \idex\web\src\stores\settings.js
 * @Description: 服务端设置的唯一内存模型：启动读一次，组件只读，保存只走 save()。
 */

import { defineStore } from 'pinia'
import { computed, reactive, ref } from 'vue'
import { useLocalStorage } from '@vueuse/core'
import { api } from '../utils/api'
import { extensionHost, extensionState } from '../features/extensions/index.js'
import {
  normalizeSettingValue,
  extensionSettingRows,
  extensionSettingStorageKey,
  extensionSettingValue,
} from '../features/extensions/lib/extensionSettings.js'
import { extensionWorkspace } from '../features/extensions/lib/scope.js'
import { useExtensionsStore } from './extensions'

// 深拷贝默认值：指标表、快捷键是引用类型，别让界面改到登记表本身。
function clone(value) {
  return value === undefined ? value : JSON.parse(JSON.stringify(value))
}

export const useSettingsStore = defineStore('settings', () => {
  // 已安装扩展也贡献设置项。
  const serverSchema = ref([])
  const extensions = useExtensionsStore()
  // 扩展设置只存本机。
  const extensionValues = useLocalStorage('idex.extensions.settings', {})

  const extensionRows = computed(() => extensionSettingRows(extensionState.catalog, extensions.installed))

  // schema 是登记表元数据，values 是服务端已生效值，draft 是未保存修改。
  // 扩展提供的配色追加到「代码配色」的下拉里，其余登记表原样。
  const schema = computed(() => {
    const rows = [...serverSchema.value, ...extensionRows.value]
    if (!extensionState.catalog.length) return rows
    const themes = extensionHost.point('editor.themes')
    if (!themes.length) return rows
    return rows.map((item) => {
      if (item.key !== 'editor.theme') return item
      const known = new Set((item.choices || []).map((choice) => choice.value))
      const extra = themes
        .filter((theme) => !known.has(theme.id))
        .map((theme) => ({ title: theme.title || theme.id, value: theme.id }))
      return extra.length ? { ...item, choices: [...(item.choices || []), ...extra] } : item
    })
  })
  const values = ref({})
  const draft = reactive({})
  const loaded = ref(false)
  const saving = ref(false)

  const byKey = computed(() => new Map(schema.value.map((item) => [item.key, item])))
  const defaults = computed(() => {
    const out = {}
    for (const item of schema.value) out[item.key] = item.default
    return out
  })
  const dirtyKeys = computed(() => Object.keys(draft))
  const dirtyCount = computed(() => dirtyKeys.value.length)

  // 读取顺序：草稿 → 服务端 → 默认值；扩展项只看本机。
  function get(key) {
    const item = byKey.value.get(key)
    if (item && item.extensionId) {
      return extensionSettingValue(
        extensionValues.value,
        item.extensionId,
        { ...item, key: item.extensionKey || item.key },
        extensionWorkspace(),
      )
    }
    if (key in draft) return draft[key]
    if (key in values.value) return values.value[key]
    return item ? item.default : undefined
  }

  function isDirty(key) {
    return key in draft
  }

  // 扩展设置立即生效，不进服务端保存。
  function set(key, value) {
    const item = byKey.value.get(key)
    if (item && item.extensionId) {
      const full = extensionSettingStorageKey(
        item.extensionId,
        { ...item, key: item.extensionKey || item.key },
        extensionWorkspace(),
      )
      extensionValues.value = {
        ...(extensionValues.value || {}),
        [full]: normalizeSettingValue(item, value),
      }
      return
    }
    if (!isDirty(key) && JSON.stringify(value) === JSON.stringify(get(key))) return
    draft[key] = value
  }

  // 放弃这一项的修改，回到服务端值。
  function reset(key) {
    delete draft[key]
  }

  // 恢复这一项的默认值（先记进 draft，保存后才落盘）；已经等于默认就不用记脏。
  function resetToDefault(key) {
    const item = byKey.value.get(key)
    if (!item) return
    if (item.extensionId) {
      set(key, clone(item.default))
      return
    }
    const stored = key in values.value ? values.value[key] : item.default
    if (JSON.stringify(clone(item.default)) === JSON.stringify(stored)) {
      delete draft[key]
      return
    }
    draft[key] = clone(item.default)
  }

  function discard() {
    for (const key of Object.keys(draft)) delete draft[key]
  }

  async function load(force = false) {
    if (loaded.value && !force) return
    const data = await api.settings()
    serverSchema.value = Array.isArray(data.schema) ? data.schema : []
    values.value = data.values || {}
    loaded.value = true
  }

  // 一次提交全部脏项；先乐观应用，失败回滚并把修改放回 draft。
  async function save() {
    const patch = clone(draft)
    if (!Object.keys(patch).length) return true
    saving.value = true
    const before = { ...values.value }
    const previousDraft = patch
    Object.assign(values.value, patch)
    discard()
    try {
      const data = await api.saveSettingValues(patch)
      if (data && data.values) values.value = data.values
      return true
    } catch (err) {
      values.value = before
      Object.assign(draft, previousDraft)
      throw err
    } finally {
      saving.value = false
    }
  }

  return {
    schema,
    values,
    draft,
    loaded,
    saving,
    byKey,
    defaults,
    dirtyKeys,
    dirtyCount,
    get,
    isDirty,
    set,
    reset,
    resetToDefault,
    discard,
    load,
    save,
  }
})
