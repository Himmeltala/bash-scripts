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
import { api } from '../utils/api'
import { toast } from '../utils/notice'
import { extensionState } from '../features/extensions/index.js'
import { emitEvent } from '../features/extensions/lib/events.js'
import {
  normalizeSettingValue,
  extensionSettingRows,
  extensionSettingStorageKey,
  extensionSettingValue,
  extensionSettingValues,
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

  const extensionRows = computed(() => extensionSettingRows(extensionState.catalog, extensions.installed))
  // 所有已安装扩展的设置按扩展 id 收拢，整份同步给后端；后端按约定键处理语言服务器。
  const backendSettings = computed(() => extensionSettingValues(extensionRows.value, get))
  const disabledLanguageServers = computed(() =>
    extensionRows.value
      .filter((row) => row.server && row.extensionKey === 'enabled' && row.type === 'bool')
      .filter((row) => get(row.key) === false)
      .map((row) => row.server),
  )

  // schema 是登记表元数据，values 是服务端已生效值，draft 是未保存修改。
  const schema = computed(() => [...serverSchema.value, ...extensionRows.value])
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
        values.value,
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

  // 扩展视图组件用：按扩展 id 读它自己那几项，值变化时跟着响应。
  // 同一个扩展复用一份入口，别让父组件每次渲染都换引用。
  const settingsAccessors = new Map()
  function settingsFor(id) {
    if (!settingsAccessors.has(id)) {
      settingsAccessors.set(id, { get: (key) => get(`extension.${id}.${key}`) })
    }
    return settingsAccessors.get(id)
  }

  // 扩展设置也走后端：立刻写一次服务端，失败把界面上的值退回去。
  function set(key, value) {
    const item = byKey.value.get(key)
    if (item && item.extensionId) {
      const full = extensionSettingStorageKey(
        item.extensionId,
        { ...item, key: item.extensionKey || item.key },
        extensionWorkspace(),
      )
      const next = normalizeSettingValue(item, value)
      const before = values.value[full]
      if (JSON.stringify(before) === JSON.stringify(next)) return
      values.value = { ...values.value, [full]: next }
      api.saveSettingValues({ [full]: next })
        .then(() => emitEvent('settings.changed', { key: full, value: next }))
        .catch((err) => {
          if (JSON.stringify(values.value[full]) === JSON.stringify(next)) {
            const copy = { ...values.value }
            if (before === undefined) delete copy[full]
            else copy[full] = before
            values.value = copy
          }
          toast(err && err.message ? err.message : '扩展设置保存失败', 'error')
        })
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
      for (const [key, value] of Object.entries(patch)) {
        emitEvent('settings.changed', { key, value })
      }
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
    backendSettings,
    disabledLanguageServers,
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
    settingsFor,
    set,
    reset,
    resetToDefault,
    discard,
    load,
    save,
  }
})
