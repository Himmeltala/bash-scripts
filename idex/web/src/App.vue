<!--
 * @Author: Himmeltala
 * @Date: 2026-11-24 00:56:55
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-11-26 18:40:00
 * @FilePath: \idex\web\src\App.vue
 * @Description: idex 网页入口：工作区列表、页签面板、顶栏指标与主题设置。
-->

<template>
  <v-app>
    <v-app-bar density="comfortable" flat border="b" class="app-bar">
      <v-app-bar-nav-icon
        :title="sideOpen ? '收起左侧列表' : '展开左侧列表'"
        @click="sideOpen = !sideOpen"
      />
      <v-app-bar-title>
        <span class="brand">idex</span>
      </v-app-bar-title>
      <v-spacer />
      <RecentWorkspaces
        v-if="header.recent"
        :workspaces="state.workspaces"
        :ids="recent"
        :current="currentId || ''"
        @select="select"
        @drop="dropRecent"
        @clear="clearRecent"
      />
      <StartingServices
        v-if="header.services"
        :workspaces="state.workspaces"
        @open="openService"
      />
      <Metrics
        v-if="showMetrics"
        :dark="dark"
        :metrics="metrics"
        :visible="header.metrics"
        class="ml-5"
      />
      <v-btn
        v-if="header.theme"
        :icon="dark ? 'mdi-weather-sunny' : 'mdi-weather-night'"
        variant="text"
        title="切换深浅色"
        @click="toggleTheme"
      />
    </v-app-bar>

    <ToastHost v-model="snack.on" :text="snack.text" :color="snack.color" />
    <SettingsDialog v-model="settingsOpen" />
    <CommandPalette v-model="commandOpen" :ws-id="currentId || ''" />
    <QuickOpen v-model="quickOpen" :ws-id="currentId || ''" />

    <v-main class="fill-height">
      <div ref="shellRef" class="shell">
        <div
          class="side-slot"
          :style="{ width: sideOpen ? `${sideWidth}px` : '0px' }"
        />
        <div class="side-layer" :class="{ folded: !sideOpen }" :style="{ width: `${sideWidth}px` }">
          <aside class="side">
            <WorkspaceList
              :workspaces="state.workspaces"
              :groups="state.groups"
              :current="currentId"
              :busy="adding"
              @select="select"
              @add="addWorkspace"
              @remove="removeWorkspace"
              @changed="refresh"
              @groups-change="setGroups"
              @notice="toast($event.text, $event.color)"
            />
          </aside>
        </div>
        <SplitHandle
          v-show="sideOpen"
          axis="x"
          :active="resizing"
          @start="startSplit"
          @reset="resetSplit"
        />
        <main class="content">
          <div v-if="current" class="panelwrap">
            <WorkspacePanel :key="current.id" :ws="current" :focus="focus" />
          </div>
          <EmptyState
            v-else
            icon="mdi-source-branch"
            title="先加一个工作副本"
            hint="选一个 SVN 工作副本、Git 仓库或普通目录，加了之后这里列出它的未提交变更、最近的提交日志，也能拉取、推送、切换分支、更新、提交，以及在资源管理器里看代码；普通目录只有资源管理器。"
            action="添加工作副本"
            @action="addWorkspace()"
          />
        </main>
      </div>
      <DockShell :ws-id="currentId || ''" :ws="current">
        <template #panel-bar="{ view }">
          <TerminalGroups
            v-if="view?.id === 'terminal'"
            :workspaces="state.workspaces"
            :current="currentId || ''"
            @close-dock="dock.open = false"
          />
        </template>
        <template #actions>
          <DockItem icon="mdi-cog-outline" label="设置" @click="settingsOpen = true" />
        </template>
      </DockShell>
    </v-main>
  </v-app>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useLocalStorage } from '@vueuse/core'
import WorkspaceList from './features/workspaces/components/WorkspaceList.vue'
import WorkspacePanel from './features/workspaces/components/WorkspacePanel.vue'
import StartingServices from './features/workspaces/components/StartingServices.vue'
import RecentWorkspaces from './features/workspaces/components/RecentWorkspaces.vue'
import { pruneRecent, pushRecent } from './features/workspaces/lib/recent'
import SettingsDialog from './features/settings/components/SettingsDialog.vue'
import DockItem from './features/dock/components/DockItem.vue'
import DockShell from './features/dock/components/DockShell.vue'
import TerminalGroups from './features/terminal/components/TerminalGroups.vue'
import { useThemeToggle } from '@bash-scripts/web-shared/theme'
import { EmptyState } from '@bash-scripts/web-shared/layouts'
import { ToastHost } from '@bash-scripts/web-shared/feedbacks'
import { SplitHandle } from '@bash-scripts/web-shared/layouts'
import { applyAnimation, useSplitPane } from '@bash-scripts/web-shared'
import { Metrics } from '@bash-scripts/web-shared/metrics'
import { api, metricsEventsUrl, stateEventsUrl } from './utils/api'
import { snack, toast } from './utils/notice'
import { usePreferencesStore } from './stores/preferences'
import { useSettingsStore } from './stores/settings'
import { matchesBinding } from './features/settings/lib/shortcuts'
import {
  useAnimationSettings,
  useEditorSettings,
  useHeaderSettings,
  useShortcutBindings,
} from './features/settings/composables/useSettings'
import { applyEditorFont } from './features/editor/core/fonts'
import { activeEditorSelection, applyActiveEditorEdit } from './features/editor/lib/activeEditor'
import { useTerminalsStore } from './stores/terminals'
import { useDockStore } from './stores/dock'
import { useCommandsStore } from './stores/commands'
import { useExtensionsStore } from './stores/extensions'
import { extensionCommands, extensionHost } from './features/extensions/index.js'
import { setExtensionWorkspace } from './features/extensions/lib/scope.js'
import { setExtensionServices } from './features/extensions/lib/services.js'
import { emitEvent } from './features/extensions/lib/events.js'
import { activeFile } from './features/browse/lib/activeFile.js'
import { createUiBridge } from './features/extensions/lib/ui.js'
import { useTheme } from 'vuetify'
import CommandPalette from './features/extensions/components/CommandPalette.vue'
import QuickOpen from './features/browse/components/QuickOpen.vue'
import { rememberTheme } from './plugins/vuetify'

const VIEW_KEY = 'idex-ws'

const { dark, toggle: toggleTheme } = useThemeToggle({ rememberTheme })
// 插件界面桥接：主题快照、变更订阅、弹层层级与样式注入，随应用一起常驻。
const ui = createUiBridge(useTheme())
const state = reactive({ workspaces: [], groups: [] })
const currentId = useLocalStorage(VIEW_KEY, '', { writeDefaults: false })
// 最近打开的工作区只存 id，按打开顺序排在顶栏菜单里；名称与路径每次从登记表取。
const recent = useLocalStorage('idex-ws-recent', [], { writeDefaults: false })
const adding = ref(false)
const settingsOpen = ref(false)
// 顶栏点正在启动的服务时记下目标，右侧页签据此滚动并高亮那一行。
const focus = ref(null)

// 左侧工作副本列表的宽度随分隔条拖动改变，双击分隔条还原；记在本地下次打开接着用。
const shellRef = ref(null)
// 左侧列表是否展开；用头部按钮收起，收起后正文占满。状态记在浏览器里，下次打开接着用。
const sideOpen = useLocalStorage('idex.side-open', true)
const { size: sideWidth, resizing, start: startSplit, reset: resetSplit } = useSplitPane({
  area: shellRef,
  initial: 268,
  min: 200,
  rightMin: 420,
  persist: 'idex.shell.side-width',
})

// 头部性能指标：CPU、内存、磁盘与网速，单独一条推送。
const metrics = ref(null)
let source = null
let metricsSource = null

function select(id) {
  currentId.value = id || ''
  // 切工作区：这组有终端才跟着换，没有就保持原来那组。
  if (id) terminals.followWorkspace(id)
}

const preferences = usePreferencesStore()
const settings = useSettingsStore()
// 扩展读设置的唯一入口：设置仓库就绪后接上，扩展开关和贡献点都按这里取值。
extensionHost.setSettingsProvider((extension) => settings.settingsFor(extension.id))
const terminals = useTerminalsStore()
const dock = useDockStore()
const extensions = useExtensionsStore()
const commandOpen = ref(false)
// 快速打开是全局的：任何页签下按 Ctrl+P 都能打开，选完文件再切到资源管理器。
const quickOpen = ref(false)
// 扩展能力全局注册一次：换页签、关掉资源管理器后，Dock 视图与扩展命令照样能用。
function openFile(path, line = 0) {
  const target = String(path || '')
  if (!target) return
  preferences.activeTab = 'browse'
  preferences.pendingOpen = { path: target, line: Number(line) || 0, seq: Date.now() }
}

function commandList() {
  return [...commands.items, ...extensionCommands.list(extensions.installed)]
}

setExtensionServices({
  notify: (text, color = 'info') => toast(String(text ?? ''), color),
  openFile,
  // 工作区快照：插件不用自己拼路径，按 id 或当前项取。
  workspace: {
    current: () => current.value,
    list: () =>
      state.workspaces.map(({ id, root, alias, vcs }) => ({ id, root, alias: alias || '', vcs })),
  },
  editor: {
    active: () => activeFile.value,
    open: (path, line = 0) => openFile(path, line),
    // 当前选区与替换：浏览页挂载时登记，没开编辑器时选择为空、改写抛错。
    selection: () => activeEditorSelection(),
    applyEdit: (range, text) => applyActiveEditorEdit(range, text),
  },
  // 按工作区与目录新开终端：目录是工作副本相对路径，空串就用根。
  terminal: {
    open: ({ wsId, dir = '' } = {}) => {
      const target = wsId || currentId.value
      if (!target) throw new Error('先选一个工作区')
      terminals.createSlot(target, dir)
      terminals.setView(target)
      dock.show('terminal')
    },
  },
  // 命令互相调用走这一份；id 与命令面板里看到的一致。
  commands: {
    list: commandList,
    execute: async (id, args = {}) => {
      const hit = commandList().find((item) => item.id === id)
      if (!hit) throw new Error(`没有这个命令：${id}`)
      return hit.run(args)
    },
  },
  // 宿主设置只读入口：扩展自己的设置在 ctx.settings 里。
  settings: { host: { get: (key) => settings.get(key) } },
  ui,
})
// 内置命令：快速打开的 > 模式先列这一批，再接扩展提供的命令。
const commands = useCommandsStore()
commands.register([
  {
    id: 'idex.theme.toggle',
    label: '切换深浅色',
    description: '在浅色与深色之间切换',
    run: () => toggleTheme(),
  },
  {
    id: 'idex.settings.open',
    label: '打开设置',
    description: '编辑器、终端与快捷键设置',
    run: () => {
      settingsOpen.value = true
    },
  },
  {
    id: 'idex.palette.open',
    label: '打开命令面板',
    description: '列出扩展提供的命令',
    run: () => {
      commandOpen.value = true
    },
  },
  {
    id: 'idex.terminal.toggle',
    label: '显示/收起终端',
    description: 'Dock 里的终端面板',
    run: () => {
      if (currentId.value) dock.toggle('terminal')
    },
  },
])
// 扩展启用即启动，卸载即清理。
watch(
  () => extensions.installed,
  (ids) => {
    extensionHost.setEnabled(ids)
    // 后端同一套扩展也跟着装/卸；没开放写权限时忽略同步失败。
    api.setExtensionsEnabled(ids).catch(() => {})
  },
  { deep: true, immediate: true },
)
// 扩展设置整份同步给后端：普通扩展拿到自己的配置，语言服务器认约定键。
function syncExtensionSettings() {
  api.setExtensionSettings(settings.backendSettings).catch(() => {})
}
watch(() => JSON.stringify(settings.backendSettings), syncExtensionSettings, { immediate: true })
// 工作区作用域的扩展设置跟随当前工作区；切换时广播给插件。
watch(
  currentId,
  (id) => {
    setExtensionWorkspace(id)
    emitEvent('workspace.changed', id ? { id } : { id: '' })
  },
  { immediate: true },
)
const shortcuts = useShortcutBindings()
const header = useHeaderSettings()
const editorSettings = useEditorSettings()
const animationSettings = useAnimationSettings()

const current = computed(() => state.workspaces.find((w) => w.id === currentId.value) || null)
// 五个指标一个都不显示时整块隐藏，右上角不留空白。
const showMetrics = computed(() => Object.values(header.value.metrics).some(Boolean))

// 当前工作区一变就记进最近列表；启动时上次选中的那个也补进来。
watch(
  currentId,
  (id) => {
    if (id) recent.value = pushRecent(recent.value, id)
  },
  { immediate: true }
)

// 从最近列表里去掉一个：工作区仍在左侧登记表里，下次打开还会再加回来。
function dropRecent(id) {
  recent.value = recent.value.filter((item) => item !== id)
}

function clearRecent() {
  recent.value = []
}

// 服务端设置的副作用只在这里落一次：动画变量与编辑器字体写根节点。
watch(animationSettings, (value) => applyAnimation(value), { deep: true, immediate: true })
watch(() => editorSettings.value.font, (font) => applyEditorFont(font), { deep: true, immediate: true })
// 代码地图底色透明度：0–100 的百分比换成 CSS alpha，主题切换时底色跟着 surface 走。
watch(
  () => editorSettings.value.minimapOpacity,
  (percent) => {
    const alpha = Math.max(0, Math.min(100, Number(percent) || 0)) / 100
    document.documentElement.style.setProperty('--idex-minimap-alpha', String(alpha))
  },
  { immediate: true },
)

// 终端快捷键是全局的：显示/收起、新建、关闭当前，切工作区不影响。
function onGlobalKey(event) {
  // 命令面板与扩展快捷键优先于内置快捷键。
  if ((event.ctrlKey || event.metaKey) && event.shiftKey && String(event.key).toLowerCase() === 'p') {
    event.preventDefault()
    commandOpen.value = !commandOpen.value
    return
  }
  for (const binding of extensionCommands.keybindings(extensions.installed)) {
    if (!matchesBinding(binding.key, event)) continue
    event.preventDefault()
    try {
      binding.run({ wsId: currentId.value || '' })
    } catch (err) {
      toast(err && err.message ? err.message : '扩展命令出错', 'error')
    }
    return
  }
  const keys = shortcuts.value
  if (matchesBinding(keys.quickOpen, event)) {
    event.preventDefault()
    quickOpen.value = !quickOpen.value
    return
  }
  if (matchesBinding(keys.terminalToggle, event)) {
    if (!currentId.value) return
    event.preventDefault()
    dock.toggle('terminal')
    // 面板挂载时会接回服务端会话，没有才新建；这里不预先建，免得刷新后多一个空终端。
    return
  }
  if (!dock.open || dock.view !== 'terminal' || !currentId.value) return
  // 新建与关闭都作用于 Dock 当前查看的那一组，可能是别的工作区。
  const target = terminals.shown(currentId.value)
  if (!target) return
  if (matchesBinding(keys.terminalNew, event)) {
    event.preventDefault()
    terminals.createSlot(target)
    return
  }
  if (matchesBinding(keys.terminalClose, event)) {
    const slot = terminals.activeSlot(target)
    if (!slot) return
    event.preventDefault()
    terminals.closeSlot(target, slot.key).then(() => {
      if (terminals.list(target).length) return
      if (target === currentId.value) dock.open = false
      else terminals.setView(currentId.value)
    })
  }
}

// 顶栏点一条正在启动的服务：切到它的工作区与 Node / JVM 页签。
function openService(item) {
  if (!item || !item.wsId) return
  select(item.wsId)
  preferences.activeTab = item.kind
  focus.value = { kind: item.kind, svcId: item.svcId, seq: Date.now() }
}

// 分组结构先照着页面的改法摆上，存失败再退回服务端那一份。
async function setGroups(nodes) {
  const before = state.groups
  state.groups = nodes
  try {
    const data = await api.saveGroups(nodes)
    if (data && data.groups) state.groups = data.groups
  } catch (err) {
    state.groups = before
    toast(`保存分组失败：${err.message}`, 'error')
  }
}

function applyState(data) {
  state.workspaces = data.workspaces || []
  state.groups = data.groups || []
  // 登记表里已经没有的工作区，从最近列表里一并清掉，菜单里不留死项。
  const kept = pruneRecent(recent.value, state.workspaces.map((w) => w.id))
  if (kept.length !== recent.value.length) recent.value = kept
  // 工作区被移出后，它名下的终端也跟着收掉，别把 Dock 留在一个不存在的组上。
  for (const wsId of Object.keys(terminals.groups)) {
    if (!state.workspaces.some((w) => w.id === wsId)) terminals.disposeGroup(wsId)
  }
  if (terminals.viewWsId && !state.workspaces.some((w) => w.id === terminals.viewWsId)) {
    terminals.setView(currentId.value)
  }
  // 没选中或选中的已经移出时，落到第一个；列表空着就清空选中。
  if (!currentId.value && state.workspaces.length) select(state.workspaces[0].id)
  else if (currentId.value && !current.value) select('')
  // 列表刚载入时路径才齐，补一次带 root 的事件。
  const ws = current.value
  emitEvent('workspace.changed', ws ? { id: ws.id, root: ws.root, vcs: ws.vcs } : { id: '' })
}

async function refresh() {
  try {
    applyState(await api.state())
  } catch (err) {
    // 取不到就先留着现有列表，下一次推送再补。
  }
}

// 登记表一变就推过来，页面不用再定时来取。
function connectState() {
  source = new EventSource(stateEventsUrl())
  // 后端重启后内存里的扩展设置没了，连上就再推一份。
  source.addEventListener('open', syncExtensionSettings)
  source.addEventListener('state', (ev) => {
    try {
      applyState(JSON.parse(ev.data))
    } catch (err) {
      // 单条坏了跳过，下一次推送再补。
    }
  })
}

function connectMetrics() {
  metricsSource = new EventSource(metricsEventsUrl())
  metricsSource.addEventListener('metrics', (ev) => {
    try {
      metrics.value = JSON.parse(ev.data)
    } catch (err) {
      // 单条坏了跳过，下一份再补。
    }
  })
}

async function addWorkspace(root) {
  const path = typeof root === 'string' ? root : ''
  adding.value = true
  try {
    const data = await api.addWorkspace(path)
    await refresh()
    if (data.workspace) select(data.workspace.id)
    toast('已添加', 'primary')
  } catch (err) {
    toast(`添加失败：${err.message}`, 'error')
  } finally {
    adding.value = false
  }
}

async function removeWorkspace(id) {
  try {
    await api.forgetWorkspace(id)
    if (currentId.value === id) select('')
    toast('已移出列表')
  } catch (err) {
    toast(`移出失败：${err.message}`, 'error')
  }
  await refresh()
}

onMounted(async () => {
  document.addEventListener('keydown', onGlobalKey)
  connectState()
  connectMetrics()
  try {
    await settings.load()
  } catch (err) {
    // 读不到设置就按登记表默认值跑，不影响页面打开。
  }
  await refresh()
})

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onGlobalKey)
  if (source) source.close()
  if (metricsSource) metricsSource.close()
})
</script>

<style scoped>
.app-bar {
  background: rgb(var(--v-theme-surface));
}
.brand {
  font-weight: 600;
  letter-spacing: 0.02em;
}
.shell {
  position: relative;
  display: flex;
  height: calc(100vh - 64px);
  overflow: hidden;
}
.side-slot {
  flex: 0 0 auto;
}
.side-layer {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  z-index: 2;
  transition: transform 0.18s ease, opacity 0.14s ease;
}
.side-layer.folded {
  transform: translateX(-100%);
  opacity: 0;
  pointer-events: none;
}
.side {
  width: 100%;
  height: 100%;
  min-width: 0;
  background: rgb(var(--v-theme-surface));
  overflow: hidden auto;
}
.content {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.panelwrap {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
</style>
