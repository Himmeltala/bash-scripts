/*
 * @Author: Himmeltala
 * @Date: 2026-11-25 00:00:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-11-26 18:40:00
 * @FilePath: \idex\web\src\stores\terminals.js
 * @Description: 跨工作区的终端会话表；xterm、连接与 DOM 都由这里持有，切页签不销毁。
 */
import { defineStore } from 'pinia'
import { reactive, ref } from 'vue'
import { useLocalStorage } from '@vueuse/core'
import { api } from '../utils/api'
import { hasAnyTerminal, missingSessions, resolveView } from '../features/terminal/lib/groups'

let slotSeq = 0

function emptyGroup() {
  return { items: [], activeKey: '' }
}

export const useTerminalsStore = defineStore('terminals', () => {
  // wsId -> { items: [slot], activeKey }
  const groups = reactive({})
  // Dock 当前查看哪一组；记在本机，刷新后还看这一组。
  const viewWsId = useLocalStorage('idex.dock-view-ws', '')
  // 用户改过的终端名，按会话 id 记，刷新接回会话时还叫这个名字。
  const names = useLocalStorage('idex.terminal-names', {})
  // Dock 里给工作区组起的名字，单独一份，不改左侧列表的别名。
  const groupNames = useLocalStorage('idex.terminal-group-names', {})

  function group(wsId) {
    if (!groups[wsId]) groups[wsId] = emptyGroup()
    return groups[wsId]
  }

  // 改 Dock 里的工作区组名：只影响终端面板这一处。
  function renameGroup(wsId, text) {
    const name = String(text || '').trim().slice(0, 40)
    if (!wsId || !name) return
    groupNames.value = { ...groupNames.value, [wsId]: name }
  }

  // 改终端名：本地立即生效，有会话 id 就一并记下来。
  function renameSlot(key, text) {
    const name = String(text || '').trim().slice(0, 40)
    if (!name) return
    for (const found of Object.values(groups)) {
      const slot = found.items.find((item) => item.key === key)
      if (!slot) continue
      slot.title = name
      slot.renamed = true
      if (slot.id) names.value = { ...names.value, [slot.id]: name }
      return
    }
  }

  function setView(wsId) {
    viewWsId.value = wsId || ''
  }

  // 切工作区：这组有终端才跟着换；没有就先接回服务端会话，
  // 还是空的就保持原来那组，别把面板清成空的。
  async function followWorkspace(wsId) {
    if (!wsId) return
    if ((groups[wsId]?.items?.length || 0) > 0) {
      viewWsId.value = wsId
      return
    }
    const items = await restore(wsId)
    if (items.length) {
      viewWsId.value = wsId
      return
    }
    if (!hasAnyTerminal(groups)) viewWsId.value = wsId
  }

  // 调用方实际该显示哪组：查看组失效时回落到当前工作区。
  function shown(currentId) {
    const next = resolveView(viewWsId.value, currentId, groups)
    if (next !== viewWsId.value) viewWsId.value = next
    return next
  }

  // 读的时候不建组：渲染期改响应式状态会触发多余的更新。
  function list(wsId) {
    return groups[wsId]?.items || []
  }

  function activeSlot(wsId) {
    const found = groups[wsId]
    if (!found) return null
    return found.items.find((item) => item.key === found.activeKey) || found.items[0] || null
  }

  function createSlot(wsId, dir = '') {
    slotSeq += 1
    const slot = reactive({
      key: `term-${slotSeq}`,
      wsId,
      // 新开时的起始目录（工作副本相对路径）；接回的旧会话不带。
      dir: String(dir || ''),
      id: '',
      title: '终端',
      // 用户改过名字之后，重连拿到的 shell 名不再覆盖它。
      renamed: false,
      status: 'connecting',
      since: 0,
      term: null,
      fit: null,
      el: null,
      conn: null,
      search: null,
      webgl: null,
    })
    const found = group(wsId)
    found.items.push(slot)
    found.activeKey = slot.key
    viewWsId.value = wsId
    return slot
  }

  // 刷新页面后界面是空的，但服务端的 PTY 还活着；把会话接回成本地标签。
  async function restore(wsId) {
    if (!wsId) return []
    const found = group(wsId)
    try {
      const data = await api.terminalSessions(wsId)
      const extra = missingSessions(found.items, data?.sessions)
      found.items.unshift(
        ...extra.map((item) => {
          slotSeq += 1
          return reactive({
            key: `term-${slotSeq}`,
            wsId,
            dir: '',
            id: item.id,
            title: names.value?.[item.id] || item.title || '终端',
            renamed: !!names.value?.[item.id],
            status: item.done ? 'exited' : 'running',
            since: 0,
            term: null,
            fit: null,
            el: null,
            conn: null,
            search: null,
            webgl: null,
          })
        }),
      )
    } catch (err) {
      // 取不到列表就当作这组没有会话，交给调用方决定要不要新建。
    }
    if (found.items.length && !found.items.some((item) => item.key === found.activeKey)) {
      found.activeKey = found.items[0].key
    }
    return found.items
  }

  // 每次加载只自动补一次：头一回打开面板、且哪都没有终端时才建。
  // 之后切换工作区不再自动建，等用户点 +。
  const bootstrapped = ref(false)
  function bootstrap(wsId) {
    if (bootstrapped.value || !wsId) return null
    bootstrapped.value = true
    if (hasAnyTerminal(groups)) return null
    return createSlot(wsId)
  }

  function ensureSlot(wsId) {
    const found = group(wsId)
    if (!found.items.length) return createSlot(wsId)
    if (!found.activeKey) found.activeKey = found.items[0].key
    return activeSlot(wsId)
  }

  function setActive(wsId, key) {
    const found = group(wsId)
    if (!found.items.some((item) => item.key === key)) return
    found.activeKey = key
    viewWsId.value = wsId
  }

  async function closeSlot(wsId, key) {
    const found = group(wsId)
    const index = found.items.findIndex((item) => item.key === key)
    if (index < 0) return
    const slot = found.items[index]
    slot.conn?.close()
    slot.term?.dispose()
    if (slot.id) {
      api.terminalClose(wsId, slot.id).catch(() => {})
    }
    found.items.splice(index, 1)
    if (!found.items.length) {
      found.activeKey = ''
      return
    }
    if (found.activeKey === key) {
      found.activeKey = found.items[Math.max(0, index - 1)].key
    }
  }

  // 工作区被移出：断连接、销毁终端，再把这一组从表里删掉。
  function disposeGroup(wsId) {
    const found = groups[wsId]
    if (!found) return
    for (const slot of found.items) {
      slot.conn?.close()
      slot.term?.dispose()
    }
    if (viewWsId.value === wsId) viewWsId.value = ''
    delete groups[wsId]
  }

  // 移除一组终端：本地标签与服务端会话一起关掉，组名一并清掉。
  async function removeGroup(wsId) {
    const found = groups[wsId]
    if (!found) return
    const ids = found.items.map((item) => item.id).filter(Boolean)
    disposeGroup(wsId)
    if (groupNames.value[wsId]) {
      const next = { ...groupNames.value }
      delete next[wsId]
      groupNames.value = next
    }
    await Promise.all(ids.map((id) => api.terminalClose(wsId, id).catch(() => {})))
  }

  function disposeAll() {
    for (const found of Object.values(groups)) {
      for (const slot of found.items) {
        slot.conn?.close()
        slot.term?.dispose()
      }
      found.items = []
      found.activeKey = ''
    }
  }

  return {
    groups,
    viewWsId,
    groupNames,
    list,
    activeSlot,
    createSlot,
    ensureSlot,
    bootstrap,
    followWorkspace,
    restore,
    setActive,
    setView,
    renameSlot,
    renameGroup,
    shown,
    closeSlot,
    removeGroup,
    disposeGroup,
    disposeAll,
  }
})

