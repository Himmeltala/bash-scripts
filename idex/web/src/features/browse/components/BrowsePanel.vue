<!--
 * @Author: Himmeltala
 * @Date: 2026-11-12 18:48:07
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-11-26 18:40:00
 * @FilePath: \idex\web\src\features\browse\components\BrowsePanel.vue
 * @Description: 浏览工作副本目录，预览、编辑、新建、重命名与删除文件。
-->
<template>
  <div
    class="panel"
    @dragover="onDragOver"
    @dragleave="onDragLeave"
    @drop="onDropFiles"
  >
    <div ref="splitRef" class="body" :class="{ resizing }">
      <BrowseTree
        ref="treeRef"
        :ws="ws"
        :active-path="activePath"
        :width="treeWidth"
        :selected-paths="selectedPaths"
        :selection-menu="selectionMenu"
        :drag-on="dragOn"
        :drop-dir="dropDir"
        :icon-of="treeIcon"
        :extra-menu="explorerExtraMenu"
        @update:searching="searching = $event"
        @pick="pick"
        @action="onTreeAction"
        @select="toggleNodeSelection"
        @clear-selection="clearSelection"
        @open="openHit"
      />

      <SplitHandle axis="x" :active="resizing" @start="startSplit" @reset="resetSplit" />

      <div class="main">
        <BrowseTabBar
          ref="tabbarRef"
          :tabs="tabs"
          :active-path="activePath"
          :drag="tabDrag"
          :icon-of="tabIcon"
          @select="onTabClick"
          @pointer-down="onTabPointerDown"
          @close="closeTab"
          @menu="openTabMenu"
        />

        <div class="panes">
          <BrowsePane
            v-for="tab in tabs"
            v-show="tab.path === activePath"
            :key="tab.path"
            :tab="tab"
            :mode="paneMode(tab)"
            :viewer="viewerPane(tab)"
            :held="heldPane(tab)"
            :editor="editorPane(tab)"
            @source="toggleSource(tab.path)"
            @download="downloadHeld"
            @mode-change="rememberViewMode"
            @saved="onSaved"
            @dirty="setDirty"
            @edit="onEdit"
            @definition="onDefinition"
            @menu="openSymbolMenu"
            @rename="openRename"
            @caret="onCaret"
            @hover="onHover"
            @hover-end="onHoverEnd"
            @diffhunk="openDiffHunk"
          />
          <EmptyState
            v-if="!tabs.length"
            icon="mdi-file-outline"
            hint="从左边选一个文件，右边显示它的内容。"
          />
        </div>
      </div>
    </div>

    <BrowseStatusBar
      :visible="!!activePath"
      :caret="caret"
      :language-label="languageLabel"
      :server-ready="serverReady"
      :server-label="serverLabel"
      :server-title="serverTitle"
      :items="statusbarItems"
      @goto="openGotoLine"
      @run="runStatusbarItem"
    />

    <NameDialog
      v-model="nameAsk.on"
      :title="nameTitle"
      :label="nameLabel"
      :initial="nameAsk.value"
      :error="nameAsk.error"
      :busy="nameAsk.busy"
      @submit="onNameSubmit"
    />

    <DeleteDialog
      v-model="delAsk.on"
      :path="delAsk.node ? delAsk.node.path : ''"
      :is-dir="!!(delAsk.node && delAsk.node.type === 'dir')"
      :error="delAsk.error"
      :busy="delAsk.busy"
      @submit="submitDelete"
    />

    <SelectionDeleteDialog
      v-model="selDel.on"
      :count="selectedPaths.length"
      :error="selDel.error"
      :busy="selDel.busy"
      @submit="submitSelectionDelete"
    />

    <DefinitionDialog
      v-model="defAsk.on"
      :word="defAsk.word"
      :title="defAsk.title"
      :list="defAsk.list"
      @pick="openLocation"
    />

    <RenameDialog
      v-model="renameAsk.on"
      :word="renameAsk.word"
      :step="renameAsk.step"
      :value="renameAsk.value"
      :files="renameAsk.files"
      :total="renameAsk.total"
      :error="renameAsk.error"
      :busy="renameAsk.busy"
      @update:value="renameAsk.value = $event"
      @preview="previewRename"
      @apply="applyRename"
      @back="renameAsk.step = 'input'"
    />

    <ProblemsDialog
      v-model="problemsAsk.on"
      :loading="problemsLoading"
      :stats="problemStats"
      :problems="problems"
      @pick="onProblem"
    />

    <OutlineDialog
      v-model="outlineAsk.on"
      :loading="outlineAsk.loading"
      :error="outlineAsk.error"
      :filter="outlineAsk.filter"
      :rows="outlineRows"
      @update:filter="outlineAsk.filter = $event"
      @pick="pickSymbol"
    />


    <Transition name="upload-pop">
      <div v-if="uploads.length" class="upload-panel">
        <div class="upload-head">
          <span>{{ uploadBusy ? '正在上传' : '上传完成' }}</span>
          <button type="button" class="upload-close" title="关闭" @click="clearUploads">
            <v-icon size="14">mdi-close</v-icon>
          </button>
        </div>
        <div v-for="item in uploads" :key="item.id" class="upload-row">
          <div class="upload-line">
            <span class="upload-name" :title="item.error || item.name">{{ item.name }}</span>
            <span class="upload-state" :class="item.state">{{ uploadStateText(item) }}</span>
          </div>
          <v-progress-linear
            v-if="item.state === 'uploading'"
            :model-value="item.percent"
            height="3"
            color="primary"
          />
        </div>
      </div>
    </Transition>

    <UploadConflictDialog
      v-model="uploadAsk.on"
      :name="uploadAsk.name"
      @decide="answerUpload"
    />

    <PropertiesDialog
      v-model="propsAsk.on"
      :loading="propsAsk.loading"
      :error="propsAsk.error"
      :rows="propsRows"
    />

    <GotoLineDialog v-model="gotoOpen" :initial="caret.line || 1" @submit="submitGotoLine" />

    <HoverDialog v-model="hoverAsk.on" :word="hoverAsk.word" :text="hoverAsk.text" />

    <div
      v-if="hoverTip.on"
      class="hover-tip"
      :style="{ left: `${hoverTip.x}px`, top: `${hoverTip.y}px` }"
    >
      <pre class="hover-tip-text mono">{{ hoverTip.text }}</pre>
    </div>

    <ContextMenu
      v-model="tabMenu.on"
      :x="tabMenu.x"
      :y="tabMenu.y"
      :items="TAB_MENU"
      @select="tabAction"
    />

    <ContextMenu
      v-model="symMenu.on"
      :x="symMenu.x"
      :y="symMenu.y"
      :items="symMenu.items"
      @select="runEditorMenu"
    />

    <div
      v-if="diffMenu.on"
      class="sym-menu diff-menu"
      :style="{ left: `${diffMenu.x}px`, top: `${diffMenu.y}px` }"
    >
      <p class="diff-menu-title">这一块的原文</p>
      <pre class="diff-menu-text mono">{{ diffMenu.original }}</pre>
      <div class="diff-menu-actions">
        <v-btn size="small" variant="text" @click="diffMenu.on = false">关闭</v-btn>
        <v-btn
          size="small"
          color="primary"
          variant="flat"
          :loading="diffMenu.busy"
          @click="restoreHunk"
        >
          还原此块
        </v-btn>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { api } from '../../../utils/api'
import { useBrowseProps } from '../composables/useBrowseProps'
import { useBrowseUploads } from '../composables/useBrowseUploads'
import { useBrowseDiskSync } from '../composables/useBrowseDiskSync'
import { FileEditor, copyText, fileIcon } from '@bash-scripts/web-shared'
import { EmptyState, LoadingState, SplitHandle } from '@bash-scripts/web-shared/layouts'
import { ContextMenu } from '@bash-scripts/web-shared/feedbacks'
import './dialogs/dialogStyles.css'
import BrowseTree from './BrowseTree.vue'
import BrowseTabBar from './BrowseTabBar.vue'
import BrowseStatusBar from './BrowseStatusBar.vue'
import BrowsePane from './BrowsePane.vue'
import NameDialog from './dialogs/NameDialog.vue'
import DeleteDialog from './dialogs/DeleteDialog.vue'
import SelectionDeleteDialog from './dialogs/SelectionDeleteDialog.vue'
import DefinitionDialog from './dialogs/DefinitionDialog.vue'
import RenameDialog from './dialogs/RenameDialog.vue'
import ProblemsDialog from './dialogs/ProblemsDialog.vue'
import OutlineDialog from './dialogs/OutlineDialog.vue'
import UploadConflictDialog from './dialogs/UploadConflictDialog.vue'
import PropertiesDialog from './dialogs/PropertiesDialog.vue'
import GotoLineDialog from './dialogs/GotoLineDialog.vue'
import HoverDialog from './dialogs/HoverDialog.vue'
import { formatBytes, formatTimestamp } from '@bash-scripts/web-shared/format'
import { PREVIEW_MAX, extensionOf, isHeldNode } from '../lib/browseOps'
import { compressiblePath } from '../lib/browseCompress'
import { extractablePath } from '../lib/browseArchive'
import { sharesParent, togglePath } from '../lib/browseSelection'
import { SYMBOL_MENU, TAB_MENU } from '../lib/browseMenus'
import { editorHost, extensionHost } from '../../extensions/index.js'
import { iconResolver, themedIconSets } from '../../extensions/lib/fileIcons.js'
import { extensionServices, extensionServicesFor } from '../../extensions/lib/services.js'
import { lazyComponentOf } from '../../extensions/lib/lazyComponent.js'
import { emitEvent } from '../../extensions/lib/events.js'
import { activeFile } from '../lib/activeFile.js'
import { runEditorCommand } from '../../editor/core/commandBridge.js'
import { setActiveEditorApi } from '../../editor/lib/activeEditor.js'
import { matchesBinding } from '../../settings/lib/shortcuts'
import { useDiagnostics } from '../../editor/composables/useDiagnostics'
import { useCodeIndex } from '../../editor/composables/useCodeIndex'
import { handlerOf } from '../../editor/core/handlers/registry'
import CodeEditorShell from '../../editor/components/CodeEditorShell.vue'
import { useBrowseEditors } from '../composables/useBrowseEditors'
import { useBrowseNavigation } from '../composables/useBrowseNavigation'
import { useBrowseDiff } from '../composables/useBrowseDiff'
import { useBrowseTabDrag } from '../composables/useBrowseTabDrag'
import { useBrowseFiles } from '../composables/useBrowseFiles'
import { tabOf, updateTab } from '../lib/browseTabs'
import { saveSession, sessionOf } from '../lib/browseSessions'
import { rememberPath } from '../lib/browseRecent'
import { toast } from '../../../utils/notice'
import { dirName } from '../../../utils/format'
import { usePreferencesStore } from '../../../stores/preferences'
import { useSettingsStore } from '../../../stores/settings'
import { useExtensionsStore } from '../../../stores/extensions'
import { useEditorSettings, useShortcutBindings } from '../../settings/composables/useSettings'
import { useSplitPane } from '@bash-scripts/web-shared'

const props = defineProps({
  ws: { type: Object, required: true },
  // 工作副本的推送计数：外部有变动就加一，浏览页据此重读目录并标记已打开的文件。
  refresh: { type: Number, default: 0 },
  // 这一轮变动的路径；为空表示只知道变了，不知道是哪几处。
  changedPaths: { type: Array, default: () => [] },
})

const treeRef = ref(null)
const tabbarRef = ref(null)
// 打开过的文件各占一个页签，每个页签一个编辑器实例：草稿、视图与滚动都留在各自那份里。
// 面板换走再回来（换工作区、切到别的页签）接上次的样子：页签、停的位置与没保存的草稿都按工作区留着。
const kept = sessionOf(props.ws.id)
// 左侧树上次展开到哪些目录；换回这个工作区时原样摊开。
const keptExpanded = kept && kept.expanded ? kept.expanded : []

// 包装成函数声明：导航历史在下面创建，回调到用户操作时才真正调用。
function recordNav(pos) {
  return navigation.record(pos)
}

function currentPos() {
  return navigation.position()
}

// 页签、编辑器实例与草稿交给组合式函数；读文件内容时顺手刷新诊断。
const {
  tabs,
  activePath,
  activeTab,
  drafts,
  editorOf,
  editorVersion,
  setEditor,
  takeDrafts,
  restoreDraft,
  setDirty,
  show,
  activate,
  closeTab,
  moveTab,
} = useBrowseEditors({
  kept,
  refreshDiagnostics: (path) => refreshDiagnostics(path),
  // 读完文件记下这一代已核对；组合式函数在后面创建，回调到时才用到。
  onLoaded: (path) => diskSync.markSynced(path),
  // 每次跳走前记下当前位置，鼠标侧键与 Ctrl+G 跳行都靠这份历史回去。
  onNavigate: recordNav,
  position: currentPos,
})
// 预览器来自扩展；同一个扩展的组件只创建一次。
const viewerCache = new Map()

function viewerEntryOf(path) {
  if (!path) return null
  return (
    extensionHost.contributions('editor.viewers', extensions.installed).find(({ value }) => {
      if (!value || typeof value.load !== 'function') return false
      return typeof value.test === 'function'
        ? !!value.test(path)
        : (value.extensions || []).includes(extensionOf(path))
    }) || null
  )
}

function viewerOf(path) {
  const entry = viewerEntryOf(path)
  return entry ? entry.value : null
}

// 预览器组件也能读自己扩展的设置：按扩展 id 给一份只读入口。
function viewerSettings(path) {
  const entry = viewerEntryOf(path)
  return entry ? settings.settingsFor(entry.extension.id) : undefined
}

function viewerServices(path) {
  const entry = viewerEntryOf(path)
  return entry ? extensionServicesFor(entry.extension.id) : extensionServices()
}

function viewerComponent(item) {
  if (!item) return null
  if (!viewerCache.has(item.id)) viewerCache.set(item.id, defineAsyncComponent(item.load))
  return viewerCache.get(item.id)
}

// 内容区分三种形态：扩展预览、过大文件占位、编辑器。各自要的数据在这里打包。
function paneMode(tab) {
  if (viewerFor(tab) && !sourceView.has(tab.path)) return 'viewer'
  if (isHeldNode(tab)) return 'held'
  return 'editor'
}

function viewerPane(tab) {
  const component = viewerFor(tab)
  if (!component) return null
  return {
    component,
    url: viewerUrl(tab),
    settings: viewerSettings(tab.path),
    services: viewerServices(tab.path),
  }
}

function heldPane(tab) {
  return isHeldNode(tab) ? { size: tab.size, max: PREVIEW_MAX } : null
}

function editorPane(tab) {
  return {
    rootName: rootName.value,
    loader: loadFile,
    saver: saveFile,
    beforeSave: beforeSaveFile,
    initialMode: preferences.markdownMode,
    settings: editorSettings.value,
    markers: markers.value,
    canDefine,
    viewProps: editorViewProps.value,
    headAction: viewerFor(tab) ? viewerLabel(tab) : '',
    setEditor,
  }
}
// 预览切回源码的页签；不改源码的类型一直走预览。
const sourceView = reactive(new Set())
// 状态栏的光标位置留在这一侧，代码索引那边只读它。
const caret = reactive({ line: 1, column: 1 })
// 前进后退历史：跳转都走这里；navigate 与 show 到调用时才用。
const navigation = useBrowseNavigation({
  activePath: () => activePath.value,
  caret,
  navigate: (target) =>
    show(
      { path: target.path, name: target.path.split('/').pop(), type: 'file' },
      target.line,
      { record: false, column: target.column },
    ),
})
// 鼠标侧键接面板自己的前进后退。
const onNavMouse = navigation.onMouse
// 代码索引：定义、引用、重命名、悬停、大纲与语言服务器状态。
const {
  defining,
  defAsk,
  renameAsk,
  servers,
  serversLoaded,
  outlineAsk,
  outlineRows,
  hoverAsk,
  hoverTip,
  languageLabel,
  serverReady,
  serverLabel,
  serverTitle,
  loadServers,
  onDefinition,
  canDefine,
  askLocations,
  openRename,
  previewRename,
  applyRename,
  openOutline,
  symbolIcon,
  pickSymbol,
  onHover,
  onHoverEnd,
  showHoverAtCaret,
  openHover,
  dispose: disposeCodeIndex,
} = useCodeIndex({
  wsId: () => props.ws.id,
  activePath,
  activeTab,
  editorOf,
  caret,
  openLocation: (loc, origin) => openLocation(loc, origin),
  reloadDir: (path) => treeRef.value?.reloadDir(dirName(path)),
  flash: (text) => flash(text),
  disabledServers: () => lspDisabledServers(),
  hoverProvider: ({ path, text, line, character }) =>
    editorHost.hover({ path, text, line, character }, extensions.installed),
})

// 关掉的语言插件对应的服务器：设置项在各自的扩展分类里。
function lspDisabledServers() {
  return new Set(settings.disabledLanguageServers)
}

// 代码编辑器的补全与格式化适配器：拿当前工作区、当前草稿全文去问服务端。
function capabilitiesOf(path) {
  const id = handlerOf(path).server
  if (id && lspDisabledServers().has(id)) return {}
  const info = id ? servers.value.find((item) => item.id === id) : null
  return (info && info.capabilities) || {}
}

const editorViewProps = computed(() => ({
  // 扩展补全与语言服务器结果合并，同名的先留扩展那条。
  complete: async ({ path, text, line, character, trigger }) => {
    const items = await editorHost.completions(
      { path, text, line, character, trigger },
      extensions.installed,
    )
    // 没装语言服务器时只给扩展补全，不再发必然失败的请求。
    if (!capabilitiesOf(path).completion) return { items }
    try {
      const data = await api.completion(props.ws.id, path, text, line, character, trigger)
      const more = data && Array.isArray(data.items) ? data.items : []
      const seen = new Set(items.map((item) => item && item.label))
      return { items: [...items, ...more.filter((item) => item && !seen.has(item.label))] }
    } catch (err) {
      // 语言服务器临时不可用不该拖累扩展补全。
      return { items }
    }
  },
  // 先问扩展（Prettier 有配置才接），不接再交给语言服务器。
  format: async ({ path, text }) => {
    const formatted = await editorHost.format({
      wsId: props.ws.id,
      path,
      text,
      readFile: loadFile,
      enabled: extensions.installed,
    })
    if (typeof formatted === 'string') return { text: formatted }
    if (!capabilitiesOf(path).formatting) {
      throw new Error('没有可用的格式化工具：未找到 Prettier 配置，语言服务器也不支持格式化')
    }
    const options = handlerOf(path).formatOptions?.(path) || {}
    return api.format(
      props.ws.id,
      path,
      text,
      options.tabSize ?? 4,
      options.insertSpaces ?? true,
    )
  },
  capabilities: capabilitiesOf,
  notice: (text) => flash(text),
  theme: editorSettings.value.theme,
  diff: diffCache.value,
  // 扩展装饰：行样式、行尾文字与 gutter，输入停下再由编辑器来问。
  decorate: (path, text, line) =>
    editorHost.decorations(
      { wsId: props.ws.id, path, text, line },
      extensions.installed,
    ),
}))

const gotoOpen = ref(false)
// 诊断：当前文件的错误与警告，行号前的圆点与问题列表都用这份。
const {
  problems,
  problemsAsk,
  problemsLoading,
  problemStats,
  markers,
  refreshDiagnostics,
  onEdit,
  onProblem,
} = useDiagnostics({
  wsId: () => props.ws.id,
  activePath,
  editorOf,
  onOpen: (loc) => openLocation(loc),
  extraDiagnostics: ({ path, text }) =>
    editorHost.diagnostics({ path, text }, extensions.installed),
  serverDisabled: (path) => {
    const id = handlerOf(path).server
    return !!(id && lspDisabledServers().has(id))
  },
})


// 打开过的文件记进本机的最近清单，快速打开空查询时先列它们；活动文件同时广播给插件。
watch(activePath, (path) => {
  if (path) rememberPath(props.ws.id, path)
  activeFile.value = path || ''
  emitEvent('editor.active', { path: path || '' })
}, { immediate: true })

// 右键菜单的位置、词与来源文件行列。
const symMenu = reactive({ on: false, x: 0, y: 0, path: '', line: 0, character: 0, word: '', items: [] })
// 扩展贡献的菜单动作：点中时按 action 找回扩展给的执行函数。
const menuRuns = new Map()
// 编辑区固定动作，命令经编辑器命令通道执行。
const EDIT_MENU = [
  { action: 'undo', label: '撤销', icon: 'mdi-undo' },
  { action: 'redo', label: '重做', icon: 'mdi-redo' },
  { sep: true },
  { action: 'cut', label: '剪切', icon: 'mdi-content-cut' },
  { action: 'copy', label: '复制', icon: 'mdi-content-copy' },
  { action: 'paste', label: '粘贴', icon: 'mdi-content-paste' },
  { action: 'selectAll', label: '全选', icon: 'mdi-select-all' },
  { sep: true },
]
const EDIT_ACTIONS = new Set(EDIT_MENU.filter((item) => item.action).map((item) => item.action))
// 标签页右键菜单。
const tabMenu = reactive({ on: false, x: 0, y: 0, path: '' })
// 未提交差异：行级标记与改动块菜单都在组合式函数里。
const {
  cache: diffCache,
  menu: diffMenu,
  load: loadDiff,
  openHunk: openDiffHunk,
  restore: restoreHunk,
} = useBrowseDiff({
  ws: () => props.ws,
  activePath,
  editorOf,
  flash,
  markSynced: (path) => diskSync.markSynced(path),
  refreshDiagnostics,
})

// 左侧目录树的宽度随分隔条拖动改变，双击分隔条还原。
const splitRef = ref(null)
const { size: treeWidth, resizing, start: startSplit, reset: resetSplit } = useSplitPane({
  area: splitRef,
  initial: 300,
  min: 180,
  rightMin: 320,
  persist: 'idex.browse.tree-width',
})
// 搜索：query 非空时左侧换成结果列表，模式在文件名与内容之间切换。
const preferences = usePreferencesStore()
const settings = useSettingsStore()
const extensions = useExtensionsStore()
const editorSettings = useEditorSettings()
const shortcuts = useShortcutBindings()
const searching = ref(false)

const rootName = computed(
  () => String(props.ws.root || '').replace(/\/+$/, '').split('/').pop() || '/',
)
onBeforeUnmount(() => {
  cancelTabDrag()
})

function tabIcon(tab) {
  return treeIcon.value(tab.name)
}

// 切换页签时左侧树跟着走：展开到所在目录，把这一行滚进视野；搜索时树是藏着的，等退出搜索再定位。
async function locate(path) {
  if (!path) return
  await nextTick()
  const rows = tabbarRef.value?.rootEl?.querySelectorAll('[data-path]')
  for (const el of rows || []) {
    if (el.dataset.path !== path) continue
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    break
  }
  if (searching.value) return
  await treeRef.value?.reveal(dirName(path))
  if (activePath.value !== path) return
  await nextTick()
  treeRef.value?.scrollTo(path)
}

// 一键收起左树：只合上当前展开的目录，根那层留着，读过的目录还在缓存里。
// 文件的取数与落盘留在这一侧，编辑器只认路径和文本。
const loadFile = (path) => api.file(props.ws.id, path)
const statFile = (path) => api.stat(props.ws.id, path)
// 落盘走这里：保存前给扩展一次改写机会，保存后通知扩展。
const saveFile = async (path, text) => {
  const saved = await api.save(props.ws.id, path, text)
  editorHost.afterSave({ wsId: props.ws.id, path, text }, extensions.installed)
  return saved
}
const beforeSaveFile = (path, text) =>
  editorHost.beforeSave({ wsId: props.ws.id, path, text, readFile: loadFile }, extensions.installed)

const held = computed(() => (isHeldNode(activeTab.value) ? activeTab.value : null))
// 「过大文件」占位上的下载按钮取原文件地址。
const downloadOf = (node) => api.downloadUrl(props.ws.id, node.path)

// 多选：Ctrl/Cmd 点行加入或移出；多选时右键换成压缩、下载、删除这一套菜单。
const selectedPaths = ref([])
const sameParent = computed(() => sharesParent(selectedPaths.value))
const selectionMenu = computed(() => [
  {
    action: 'selection-compress',
    label: '压缩为 zip',
    icon: 'mdi-zip-box-outline',
    disabled: !sameParent.value,
  },
  // 下载不受同目录限制：跨目录时按工作区相对路径打进一个包。
  { action: 'selection-download', label: '下载', icon: 'mdi-download' },
  { action: 'selection-copy', label: '复制相对路径', icon: 'mdi-content-copy' },
  { sep: true },
  { action: 'selection-delete', label: '删除', icon: 'mdi-trash-can-outline', danger: true },
])

// 扩展往资源管理器右键菜单加的项：节点信息与当前多选一起给。
function explorerExtraMenu(node, info) {
  return editorHost.explorerMenuItems(
    {
      wsId: props.ws.id,
      path: String((node && node.path) || ''),
      name: String((node && node.name) || ''),
      isDir: !!(info && info.dir),
      selected: selectedPaths.value.slice(),
    },
    extensions.installed,
  )
}

function toggleNodeSelection(node) {
  const path = String((node && node.path) || '')
  if (!path) return
  selectedPaths.value = togglePath(selectedPaths.value, path)
}

function clearSelection() {
  if (selectedPaths.value.length) selectedPaths.value = []
}

watch(
  () => props.ws.id,
  () => clearSelection(),
)

// 视图偏好属于界面：统一走浏览器存储的单选工具，组件只给参数与事件。
function rememberViewMode(payload) {
  if (!payload || !payload.mode) return
  preferences.markdownMode = payload.mode
}

function pick(node) {
  return show(node)
}

// 预览器拿到的是原始字节，走下载接口；文件换了大小就换地址，免得拿旧的那份。
// 图片直接取原文件；Office 走后端转换后的 PDF。
function viewerUrl(tab) {
  const viewer = viewerOf(tab.path)
  if (viewer && viewer.source === 'preview') return api.previewUrl(props.ws.id, tab.path)
  return rawUrl(tab)
}

function rawUrl(tab) {
  const base = api.downloadUrl(props.ws.id, tab.path)
  return tab.size ? `${base}&v=${tab.size}` : base
}

function viewerFor(tab) {
  return tab ? viewerComponent(viewerOf(tab.path)) : null
}

function viewerLabel(tab) {
  const viewer = tab ? viewerOf(tab.path) : null
  return (viewer && viewer.label) || '查看预览'
}

// 预览与源码之间来回切；切回预览前有没保存的草稿先问一句，切回编辑器时把内容读进来。
async function toggleSource(path) {
  const editor = editorOf(path)
  if (sourceView.has(path)) {
    if (editor && editor.dirty && !(await editor.confirmLeave())) return
    sourceView.delete(path)
    return
  }
  sourceView.add(path)
  await nextTick()
  const opened = editorOf(path)
  if (!opened || opened.path) return
  if (await opened.open(path)) restoreDraft(path, opened)
  refreshDiagnostics(path)
}

// 符号动作、编辑动作、格式化与扩展项合成一张菜单。
function openSymbolMenu(payload) {
  const ctx = {
    wsId: props.ws.id,
    path: payload.path,
    word: payload.word,
    line: payload.line + 1,
    column: payload.character + 1,
    text: editorOf(payload.path)?.text || '',
  }
  Object.assign(symMenu, {
    x: Math.max(0, Math.min(payload.x, window.innerWidth - 208)),
    y: Math.max(0, Math.min(payload.y, window.innerHeight - 220)),
    path: payload.path,
    line: payload.line,
    character: payload.character,
    word: payload.word,
  })
  const items = []
  if (payload.word) items.push(...SYMBOL_MENU, { sep: true })
  const canFormat =
    !!capabilitiesOf(payload.path).formatting ||
    editorHost.formattersFor(payload.path, extensions.installed).length > 0
  items.push(...EDIT_MENU, {
    action: 'format',
    label: '格式化文档',
    icon: 'mdi-format-align-left',
    disabled: !canFormat,
  })
  menuRuns.clear()
  const contributed = editorHost.menuItems(ctx, extensions.installed)
  if (contributed.length) {
    items.push({ sep: true })
    // 不同扩展的菜单项之间空一行；子菜单的动作也登记进来。
    let lastGroup = ''
    for (const item of contributed) {
      if (lastGroup && item.group !== lastGroup) items.push({ sep: true })
      lastGroup = item.group
      registerMenuRuns(item)
      items.push({
        action: item.action,
        label: item.label,
        icon: item.icon,
        hint: item.hint,
        disabled: item.disabled,
        children: (item.children || []).map((child) => ({
          action: child.action,
          label: child.label,
          icon: child.icon,
          hint: child.hint,
          disabled: child.disabled,
        })),
      })
    }
  }
  symMenu.items = items
  symMenu.on = true
}

// 扩展菜单项与子菜单项的执行函数登记到同一张表。
function registerMenuRuns(item) {
  if (item.run) menuRuns.set(item.action, item.run)
  for (const child of item.children || []) registerMenuRuns(child)
}

// 菜单动作分派：扩展项走扩展给的函数，编辑命令走编辑器命令通道，其余是符号动作。
function runEditorMenu(action) {
  closeSymbolMenu()
  const extRun = menuRuns.get(action)
  if (extRun) {
    extRun()
    return
  }
  if (EDIT_ACTIONS.has(action) || action === 'format') {
    runEditorCommand(symMenu.path, action)
    return
  }
  runSymbol(action)
}

function closeSymbolMenu() {
  symMenu.on = false
}

// 右键菜单自己管点外面与 Esc；这里只管下边那块原文浮层。
function onMenuOutside(event) {
  const target = event.target
  if (target && target.closest && target.closest('.diff-menu')) return
  diffMenu.on = false
}

function onMenuKey(event) {
  if (event.key === 'Escape') diffMenu.on = false
}

watch(
  () => diffMenu.on,
  (on) => {
    if (on) {
      window.addEventListener('mousedown', onMenuOutside, true)
      window.addEventListener('keydown', onMenuKey, true)
    } else {
      window.removeEventListener('mousedown', onMenuOutside, true)
      window.removeEventListener('keydown', onMenuKey, true)
    }
  }
)

// 菜单里的动作：复制本地做，其余交给服务端问语言服务器。
async function runSymbol(action) {
  const item = {
    path: symMenu.path,
    line: symMenu.line,
    character: symMenu.character,
    word: symMenu.word,
  }
  closeSymbolMenu()
  if (action === 'copyWord') {
    try {
      await copyText(item.word)
      flash(`已复制「${item.word}」`)
    } catch (err) {
      flash(err.message || '复制失败')
    }
    return
  }
  if (action === 'rename') {
    openRename(item)
    return
  }
  if (action === 'hover') {
    await openHover(item.path, item.line, item.character, item.word)
    return
  }
  await askLocations(action, item)
}

// 状态栏与 IDE 快捷键：快速打开、符号大纲、跳到行。
function onCaret(position) {
  if (!position || position.path !== activePath.value) return
  caret.line = position.line
  caret.column = position.column
}

// 快捷键 ID 到处理函数的对应；绑定本身在设置里改。
const SHORTCUT_RUN = {
  save,
  gotoLine: openGotoLine,
  outline: openOutline,
  problems: () => {
    problemsAsk.on = true
  },
  hover: showHoverAtCaret,
}

function onPanelKey(event) {
  // 输入框、下拉与普通文本框里不抢键；编辑器内的 CodeMirror 快捷键仍照常处理。
  const target = event.target
  if (
    target instanceof Element &&
    target.closest('input, textarea, select, [contenteditable="true"]') &&
    !target.closest('.cm-editor, .find-bar')
  ) {
    return
  }
  for (const [id, run] of Object.entries(SHORTCUT_RUN)) {
    if (!matchesBinding(shortcuts.value[id], event)) continue
    event.preventDefault()
    run()
    return
  }
}

function openGotoLine() {
  if (!activePath.value) return
  gotoOpen.value = true
}

async function submitGotoLine(line) {
  const tab = activeTab.value
  if (!tab) return
  gotoOpen.value = false
  await show(tab, line)
}

// 标签页右键：关闭、关闭其他、关闭全部、复制相对路径与绝对路径。
function openTabMenu(tab, event) {
  symMenu.on = false
  tabMenu.x = Math.max(0, Math.min(event.clientX, window.innerWidth - 208))
  tabMenu.y = Math.max(0, Math.min(event.clientY, window.innerHeight - 200))
  tabMenu.path = tab.path
  tabMenu.on = true
}

// 工作区登记的是绝对目录，拼上相对路径就是文件在磁盘上的位置。
function absolutePath(path) {
  const root = String(props.ws.root || '').replace(/\/+$/, '')
  return root ? `${root}/${path}` : path
}

async function tabAction(action) {
  const path = tabMenu.path
  tabMenu.on = false
  if (action === 'copy') {
    await copyText(path)
    flash(`已复制 ${path}`)
    return
  }
  if (action === 'copy-abs') {
    const abs = absolutePath(path)
    await copyText(abs)
    flash(`已复制 ${abs}`)
    return
  }
  if (action === 'close') {
    const tab = tabOf(tabs.value, path)
    if (tab) await closeTab(tab)
    return
  }
  const keep = action === 'others' ? path : ''
  for (const tab of [...tabs.value]) {
    if (tab.path === keep) continue
    await closeTab(tab)
    // 有未保存草稿时用户可能取消，剩下就停手。
    if (tabOf(tabs.value, tab.path)) return
  }
}

// 跳到定义处：可能是别的文件，新开一个页签并按行定位。
// 带 origin（发起跳转的符号位置）时按它记历史，回退能回到符号上，而不是碰巧停着的光标。
async function openLocation(loc, origin = null) {
  const from = origin || defAsk.origin
  defAsk.origin = null
  defAsk.on = false
  if (from) navigation.record(from)
  await show(
    { path: loc.path, name: loc.path.split('/').pop(), type: 'file' },
    (loc.line || 0) + 1,
    { record: !from }
  )
}

// 提示走全页共用的那条 snackbar，颜色沿用原来提示条的警示色。
function flash(text) {
  toast(text, 'warning')
}

function openHit(hit) {
  return show({ name: hit.name, path: hit.path, type: 'file', size: hit.size }, hit.line || 0)
}

function downloadHeld() {
  if (!held.value) return
  const link = document.createElement('a')
  link.href = downloadOf(held.value)
  link.download = held.value.name
  link.rel = 'noopener'
  document.body.appendChild(link)
  link.click()
  link.remove()
}

watch(activePath, (path) => {
  caret.line = 1
  caret.column = 1
  problems.value = []
  refreshDiagnostics(path)
  locate(path)
  // 换到一个在外部被改过的页签：只打标记，点它才换内容。
  diskSync.markActiveStale()
})

// 其他页签要打开某个文件的某一行：消费一次，打开后清掉。
let pendingSeq = 0
watch(
  () => preferences.pendingOpen,
  async (target) => {
    if (!target || !target.path || target.seq === pendingSeq) return
    pendingSeq = target.seq
    preferences.pendingOpen = null
    const name = String(target.path).split('/').pop()
    await show({ name, path: target.path, type: 'file' }, Number(target.line) || 0)
  },
  { immediate: true },
)
watch(searching, (on) => {
  if (on) clearSelection()
  if (!on) {
    // 搜索期间攒下的外部变化，退出搜索时把目录树补读一遍。
    diskSync.flushSearchStale()
    locate(activePath.value)
  }
})

// 新建、改名、拖动移动与删除交给组合式函数：目录树只报动作，页签跟着路径走。
const {
  nameAsk,
  delAsk,
  nameTitle,
  nameLabel,
  onTreeAction: onBrowseAction,
  moveNode,
  submitName,
  submitDelete,
  deleteMany,
} = useBrowseFiles({
  wsId: () => props.ws.id,
  tabs,
  activePath,
  drafts,
  editorOf,
  show,
  reveal: (dir) => treeRef.value?.reveal(dir),
  reload: (dir) => treeRef.value?.reloadDir(dir),
})

// 名字对话框只负责输入；写回 ask 之后仍走组合函数里的校验与提交。
function onNameSubmit(value) {
  nameAsk.value = value
  submitName()
}

// 目录树右键：上传与属性留在本组件，其余动作照旧交给组合式函数。
function onTreeAction(payload) {
  if (payload.action === 'refresh') {
    // 目录连同下面展开过的层一起重读，文件只重读所在的那层。
    const node = payload.node
    if (!node) return
    if (node.type === 'dir') treeRef.value?.reloadSubtree(node.path)
    else treeRef.value?.reloadDir(dirName(node.path))
    return
  }
  if (payload.action === 'move') {
    moveNode(payload.node, payload.dir).catch((err) => {
      flash(err && err.message ? err.message : '移动失败')
    })
    return
  }
  if (payload.action === 'upload') {
    pickUpload(payload.node && payload.node.path)
    return
  }
  if (payload.action === 'compress') {
    compressDir(payload.node)
    return
  }
  if (payload.action === 'extract') {
    extractArchive(payload.node)
    return
  }
  if (payload.action === 'selection-compress') {
    compressSelection()
    return
  }
  if (payload.action === 'selection-download') {
    downloadSelection()
    return
  }
  if (payload.action === 'selection-copy') {
    copySelection()
    return
  }
  if (payload.action === 'selection-delete') {
    Object.assign(selDel, { on: true, error: '', busy: false })
    return
  }
  if (payload.action === 'props') {
    openProps(payload.node ? payload.node.path : '')
    return
  }
  return onBrowseAction(payload)
}

// 压缩目录：包落在同级，成功后提示包路径并重读父目录，让新包出现在树里。
async function compressDir(node) {
  const path = compressiblePath(node)
  if (!path) return
  try {
    const data = await api.compress(props.ws.id, path)
    flash(`已生成 ${data.path}`)
    treeRef.value?.reloadDir(dirName(path))
  } catch (err) {
    flash(err && err.message ? err.message : '压缩失败')
  }
}

// 解压 zip：解到同级同名目录，目标已存在时服务端会拒绝；成功后重读父目录。
async function extractArchive(node) {
  const path = extractablePath(node)
  if (!path) return
  try {
    const data = await api.extract(props.ws.id, path)
    flash(`已解压到 ${data.path}`)
    treeRef.value?.reloadDir(dirName(path))
  } catch (err) {
    flash(err && err.message ? err.message : '解压失败')
  }
}

// 多选压缩：服务端要求同一目录，包名按「名字.zip」或「父目录名-选中.zip」。
async function compressSelection() {
  const paths = [...selectedPaths.value]
  if (!paths.length) return
  try {
    const data = await api.compressSelection(props.ws.id, paths)
    flash(`已生成 ${data.path}`)
    reloadParents(paths)
    clearSelection()
  } catch (err) {
    flash(err && err.message ? err.message : '压缩失败')
  }
}

// 多选下载：单个文件直接下发，其余打成 zip 再下发。
async function downloadSelection() {
  const paths = [...selectedPaths.value]
  if (!paths.length) return
  try {
    api.downloadSelection(props.ws.id, paths)
    flash('已开始下载所选内容')
    clearSelection()
  } catch (err) {
    flash(err && err.message ? err.message : '下载失败')
  }
}

async function copySelection() {
  const ok = await copyText(selectedPaths.value.join('\n'))
  flash(ok ? `已复制 ${selectedPaths.value.length} 条路径` : '复制失败，浏览器不允许写剪贴板')
}

function reloadParents(paths) {
  for (const dir of new Set(paths.map((path) => dirName(path)))) {
    treeRef.value?.reloadDir(dir)
  }
}

// 多选删除：先问清有草稿的页签，删完关掉对应页签并重读各自目录。
const selDel = reactive({ on: false, error: '', busy: false })

async function submitSelectionDelete() {
  if (selDel.busy) return
  selDel.busy = true
  selDel.error = ''
  try {
    const data = await deleteMany([...selectedPaths.value])
    if (data === false) return
    selDel.on = false
    clearSelection()
    if (data.failed && data.failed.length) {
      flash(`已删除 ${data.deleted.length} 项，${data.failed.length} 项失败：${data.failed[0].message}`)
    } else {
      flash(`已删除 ${data.deleted.length} 项`)
    }
  } catch (err) {
    selDel.error = err && err.message ? err.message : '删除失败'
  } finally {
    selDel.busy = false
  }
}

// 属性：文件或目录的基础信息，只有看的份，不改磁盘上的东西。
const { propsAsk, propsRows, openProps } = useBrowseProps({
  wsId: () => props.ws.id,
})

function save() {
  editorOf(activePath.value)?.save()
}

// 保存成功后刷新：页签与目录树里记着的那一份要跟上。
function onSaved({ path, data }) {
  // 保存期间可能已经切到别的页签，那边的内容不能被这份草稿盖掉。
  if (tabOf(tabs.value, path)) tabs.value = updateTab(tabs.value, path, { size: data.size })
  treeRef.value?.reloadDir(dirName(path))
  refreshDiagnostics(path)
  loadDiff(path)
  emitEvent('file.saved', { path, size: data.size })
}

// 图标主题在设置里选；只把选中那套交给解析器。
const treeIcon = computed(() =>
  iconResolver(
    themedIconSets(
      extensionHost.contributions('ui.fileIcons', extensions.installed),
      settings.get('ui.icon_theme'),
    ),
    fileIcon,
  ),
)


// 外部变化的重读：事件合并、只重读展开的层、打开的文件只打标记，细节在同名组合式函数里。
const diskSync = useBrowseDiskSync({
  refresh: () => props.refresh,
  changedPaths: () => props.changedPaths,
  tabs,
  activeTab,
  editorOf,
  loadFile,
  statFile,
  refreshDiagnostics,
  activate,
  searching,
  treeRef,
})
const { activateTab } = diskSync

// 页签拖拽的按住、落点与切换都在组合式函数里。
const tabDragApi = useBrowseTabDrag({
  tabs,
  tabbar: () => tabbarRef.value?.rootEl || null,
  activate: activateTab,
  move: moveTab,
})
const {
  drag: tabDrag,
  onClick: onTabClick,
  onPointerDown: onTabPointerDown,
  cancel: cancelTabDrag,
} = tabDragApi

// 上传：选文件或拖进来，逐个传，各自显示进度；同名文件逐个问要不要覆盖。
const {
  uploadInput,
  uploads,
  uploadBusy,
  dragOn,
  dropDir,
  uploadAsk,
  pickUpload,
  onUploadPicked,
  onDragOver,
  onDragLeave,
  onDropFiles,
  uploadStateText,
  clearUploads,
  answerUpload,
} = useBrowseUploads({
  wsId: () => props.ws.id,
  activeDir: () => (activeTab.value && activeTab.value.path ? dirName(activeTab.value.path) : ''),
  reload: async (dir) => {
    await treeRef.value?.reloadDir(dir)
    await treeRef.value?.reveal(dir)
  },
})

// 回来时把树摊回原来的层次，读出停着的那一个页签，草稿跟着放回去；其余页签等点开再读。
// 浏览页给扩展的常用能力：发提示、按行打开文件。

// 状态栏上的扩展条目，点一下执行自己的命令。文案可以是函数，跟着当前文件变。
const statusbarEntries = computed(() =>
  extensionHost
    .contributions('statusbar.items', extensions.installed)
    .filter(({ value }) => value && value.id && (value.text || value.title || value.component)),
)

const activeEditorText = computed(() => {
  // 实例挂上来之后才算得到内容；序号让它跟着登记变化重算。
  editorVersion.value
  const path = activePath.value
  if (!path) return ''
  const editor = editorOf(path)
  return editor && editor.path ? editor.text : ''
})

function statusbarContext(extensionId) {
  const entry = statusbarEntries.value.find(({ extension }) => extension.id === extensionId)
  const editor = activePath.value ? editorOf(activePath.value) : null
  return {
    wsId: props.ws.id,
    path: activePath.value,
    text: activeEditorText.value,
    // 磁盘上的换行风格：编辑器草稿里已经统一成 \n。
    newline: editor && editor.newline ? editor.newline : '',
    settings: entry ? extensionHost.settingsOf(entry.extension) : { get: () => undefined },
    services: extensionId ? extensionServicesFor(extensionId) : extensionServices(),
  }
}

const statusbarItems = computed(() =>
  statusbarEntries.value
    .map(({ extension, value }) => {
      const ctx = statusbarContext(extension.id)
      try {
        const text = typeof value.text === 'function' ? value.text(ctx) : value.text
        const title = typeof value.title === 'function' ? value.title(ctx) : value.title
        // 插件给了组件就整块交给它画；没给才用 text / icon 的通用样子。
        const component = value.component ? lazyComponentOf(value.component.load) : null
        if (!text && !title && !component) return null
        return {
          ...value,
          extension: extension.id,
          text: String(text || ''),
          title: String(title || ''),
          component,
          props: component ? value.component.props || {} : {},
        }
      } catch (err) {
        console.warn(`[idex] 扩展 ${extension.id} 的状态栏条目 ${value.id} 出错`, err)
        return null
      }
    })
    .filter(Boolean),
)

function runStatusbarItem(item) {
  try {
    item.run(statusbarContext(item.extension || ''))
  } catch (err) {
    toast(err && err.message ? err.message : '扩展命令出错', 'error')
  }
}

onMounted(async () => {
  window.addEventListener('keydown', onPanelKey)
  window.addEventListener('mousedown', onNavMouse, true)
  window.addEventListener('mouseup', onNavMouse, true)
  window.addEventListener('auxclick', onNavMouse, true)
  window.addEventListener('pagehide', rememberSession)
  // 插件经 services.editor 读写当前编辑器时走这里。
  setActiveEditorApi({
    selection: () => {
      const editor = activePath.value ? editorOf(activePath.value) : null
      return editor && typeof editor.selection === 'function' ? editor.selection() : null
    },
    applyEdit: (range, text) => {
      const editor = activePath.value ? editorOf(activePath.value) : null
      if (!editor || typeof editor.applyEdit !== 'function') throw new Error('当前没有打开的编辑器')
      return editor.applyEdit(range, text)
    },
  })
  loadServers()
  if (keptExpanded.length) treeRef.value?.restoreExpanded(keptExpanded)
  const tab = tabOf(tabs.value, activePath.value) || tabs.value[0] || null
  if (!tab) return
  if (tab.path !== activePath.value) activePath.value = tab.path
  // 回到这个工作区不是一次跳转，别把开局位置记进历史。
  await show(tab, 0, { record: false })
  locate(activePath.value)
})

// 换走或刷新之前把页签、草稿与树的展开层次收进这个工作区的 session，下次回来接着用。
function rememberSession() {
  takeDrafts()
  saveSession(props.ws.id, {
    tabs: tabs.value.map((tab) => ({ ...tab, dirty: drafts.has(tab.path) })),
    active: activePath.value,
    drafts,
    expanded: treeRef.value ? treeRef.value.expandedKeys() : keptExpanded,
  })
}

onBeforeUnmount(() => {
  rememberSession()
  setActiveEditorApi(null)
  window.removeEventListener('keydown', onPanelKey)
  window.removeEventListener('mousedown', onNavMouse, true)
  window.removeEventListener('mouseup', onNavMouse, true)
  window.removeEventListener('auxclick', onNavMouse, true)
  window.removeEventListener('pagehide', rememberSession)
  disposeCodeIndex()
  window.removeEventListener('mousedown', onMenuOutside, true)
  window.removeEventListener('keydown', onMenuKey, true)
})
</script>

<style scoped>
.panel {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
}
.panel :deep(.row.drop-target) {
  outline: 2px dashed rgb(var(--v-theme-primary));
  outline-offset: -2px;
  border-radius: 4px;
  background: rgba(var(--v-theme-primary), 0.08);
}
.upload-pop-enter-active,
.upload-pop-leave-active {
  transition: opacity var(--bash-anim-dur-fast) var(--bash-anim-ease),
    transform var(--bash-anim-dur-fast) var(--bash-anim-ease);
}
.upload-pop-enter-from,
.upload-pop-leave-to {
  opacity: 0;
  transform: translateY(8px);
}
.upload-panel {
  position: absolute;
  right: 16px;
  bottom: 32px;
  z-index: 20;
  width: 280px;
  max-height: 240px;
  overflow-y: auto;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.12);
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
}
.upload-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
  font-size: 0.8rem;
  color: rgb(var(--v-theme-on-surface-variant));
}
.upload-close {
  display: flex;
  padding: 2px;
  border: 0;
  border-radius: 4px;
  background: none;
  color: inherit;
  cursor: pointer;
}
.upload-row + .upload-row {
  margin-top: 6px;
}
.upload-line {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.8rem;
}
.upload-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.upload-state {
  flex: 0 0 auto;
  color: rgb(var(--v-theme-on-surface-variant));
}
.upload-state.done {
  color: rgb(var(--v-theme-ready));
}
.upload-state.failed {
  color: rgb(var(--v-theme-error));
}
.busy {
  flex: 0 0 auto;
  margin-right: 4px;
}
.problems-btn {
  min-width: 0;
  padding: 0 8px;
}
.hover-tip {
  position: fixed;
  z-index: 3000;
  max-width: 440px;
  max-height: 260px;
  overflow: hidden;
  padding: 8px 10px;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.12);
  border-radius: 8px;
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.24);
  pointer-events: none;
}
.hover-tip-text {
  margin: 0;
  max-height: 244px;
  overflow: hidden;
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 0.76rem;
}
.sym-menu {
  position: fixed;
  z-index: 3000;
  min-width: 196px;
  padding: 4px;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.12);
  border-radius: 8px;
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.24);
}
.diff-menu {
  width: 320px;
  padding: 10px;
}
.diff-menu-title {
  margin: 0 0 6px;
  font-size: 12px;
  color: rgb(var(--v-theme-on-surface-variant));
}
.diff-menu-text {
  max-height: 180px;
  margin: 0;
  overflow: auto;
  white-space: pre;
  font-size: 12px;
  line-height: 1.5;
}
.diff-menu-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 10px;
}
.sym-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 10px;
  border: 0;
  border-radius: 6px;
  background: none;
  color: inherit;
  font-size: 0.8rem;
  text-align: left;
  cursor: pointer;
}
.sym-item:hover {
  background: rgba(var(--v-theme-primary), 0.12);
}
.sym-sep {
  height: 1px;
  margin: 4px 6px;
  background: rgba(var(--v-theme-on-surface), 0.1);
}
.body {
  flex: 1 1 auto;
  display: flex;
  min-height: 0;
}
.body.resizing {
  cursor: col-resize;
  user-select: none;
}
.main {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.panes {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
}
.hint {
  margin: 16px;
  font-size: 0.84rem;
  color: rgb(var(--v-theme-on-surface-variant));
}
.hint.bad {
  color: rgb(var(--v-theme-error));
}

</style>
