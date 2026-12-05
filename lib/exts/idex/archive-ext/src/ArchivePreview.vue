<!--
 * @Author: Himmeltala
 * @Date: 2026-12-05 23:30:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-05 23:30:00
 * @FilePath: \lib\exts\idex\archive-ext\src\ArchivePreview.vue
 * @Description: 归档预览：左列条目树，右侧看文本、图片或二进制提示。
-->
<template>
  <div class="ar-pane">
    <div class="ar-side">
      <div class="ar-meta">
        <span class="ar-name" :title="name">{{ name }}</span>
        <span v-if="loaded">{{ entries.length }} 项</span>
        <button type="button" class="ar-act" @click="emit('source')">查看源码</button>
      </div>
      <div v-if="loading" class="ar-tip">正在读归档…</div>
      <div v-else-if="error" class="ar-tip bad">{{ error }}</div>
      <div v-else class="ar-tree">
        <p v-if="truncated" class="ar-warn">只列出前 {{ entries.length }} 项，包更大</p>
        <button
          v-for="row in rows"
          :key="row.node.path"
          type="button"
          class="ar-row"
          :class="{ dir: row.node.dir, on: active === row.node.path }"
          :style="{ paddingLeft: `${8 + row.depth * 12}px` }"
          :title="row.node.path"
          @click="onRow(row.node)"
        >
          <v-icon size="14" :class="{ caret: row.node.dir, folded: collapsed.has(row.node.path) }">
            {{ row.node.dir ? 'mdi-chevron-down' : 'mdi-file-outline' }}
          </v-icon>
          <span class="ar-row-name">{{ row.node.name }}</span>
          <span v-if="!row.node.dir" class="ar-size">{{ formatBytes(row.node.size) }}</span>
        </button>
      </div>
    </div>

    <div class="ar-view">
      <div v-if="!active" class="ar-tip">从左边选一个条目。</div>
      <div v-else-if="entryLoading" class="ar-tip">正在读条目…</div>
      <div v-else-if="entryError" class="ar-tip bad">{{ entryError }}</div>
      <template v-else-if="entry">
        <div class="ar-view-meta">
          <span class="ar-name" :title="active">{{ active }}</span>
          <span>{{ formatBytes(entry.size) }}</span>
          <span v-if="entryMtime">{{ formatTime(entryMtime) }}</span>
        </div>
        <div v-if="entry.kind === 'text'" class="ar-code">
          <div v-for="(line, index) in codeLines" :key="index" class="ar-line">
            <span class="ar-no">{{ index + 1 }}</span>
            <span class="ar-text">{{ line }}</span>
          </div>
          <p v-if="textCut" class="ar-warn">文本太长，只显示前 {{ MAX_RENDER_LINES }} 行</p>
        </div>
        <div v-else-if="entry.kind === 'image'" class="ar-image">
          <img :src="entry.dataUrl" :alt="active" />
        </div>
        <div v-else-if="entry.kind === 'too-large'" class="ar-tip">
          条目有 {{ formatBytes(entry.size) }}，超过 {{ formatBytes(entry.limit) }} 的预览上限。
        </div>
        <div v-else class="ar-tip">二进制条目，不能当文本看；有 {{ formatBytes(entry.size) }}。</div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { buildTree, flattenTree } from './archiveTree.js'

const props = defineProps({
  url: { type: String, required: true },
  name: { type: String, default: '' },
  path: { type: String, default: '' },
  size: { type: Number, default: 0 },
  settings: { type: Object, default: () => ({}) },
})
const emit = defineEmits(['source'])

const API = '/__idex/api'
const MAX_RENDER_LINES = 20000

const loading = ref(true)
const error = ref('')
const truncated = ref(false)
const entries = ref([])
const tree = ref([])
const collapsed = ref(new Set())
const active = ref('')
const entry = ref(null)
const entryMtime = ref(0)
const entryLoading = ref(false)
const entryError = ref('')
const cache = new Map()

function setting(key, fallback) {
  const value = props.settings && typeof props.settings.get === 'function'
    ? props.settings.get(key)
    : undefined
  return value === undefined || value === null ? fallback : value
}

const maxEntries = computed(() => Number(setting('maxEntries', 5000)) || 5000)
const maxTextKB = computed(() => Number(setting('maxTextKB', 512)) || 512)
const wsId = computed(() => {
  try {
    return new URL(props.url, window.location.href).searchParams.get('ws') || ''
  } catch {
    return ''
  }
})

const rows = computed(() => flattenTree(tree.value, collapsed.value))
const loaded = computed(() => !loading.value && !error.value)
const codeLines = computed(() => {
  if (!entry.value || entry.value.kind !== 'text') return []
  return String(entry.value.text).split('\n').slice(0, MAX_RENDER_LINES)
})
const textCut = computed(() => {
  if (!entry.value || entry.value.kind !== 'text') return false
  return String(entry.value.text).split('\n').length > MAX_RENDER_LINES
})

function archiveUrl(route, extra) {
  const params = new URLSearchParams({ ws: wsId.value, path: props.path, ...extra })
  return `${API}/${route}?${params.toString()}`
}

async function loadList() {
  loading.value = true
  error.value = ''
  try {
    const response = await fetch(archiveUrl('archive/list', { max: String(maxEntries.value) }))
    const data = await response.json()
    if (data.error) {
      error.value = data.error
      entries.value = []
      tree.value = []
      return
    }
    entries.value = Array.isArray(data.entries) ? data.entries : []
    truncated.value = !!data.truncated
    tree.value = buildTree(entries.value)
    // 选中的条目被新的上限截掉时回到空视图。
    if (active.value && !entries.value.some((item) => item.name === active.value)) {
      active.value = ''
      entry.value = null
    }
  } catch (err) {
    error.value = `读归档失败：${err.message}`
  } finally {
    loading.value = false
  }
}

function onRow(node) {
  if (node.dir) {
    const next = new Set(collapsed.value)
    if (next.has(node.path)) next.delete(node.path)
    else next.add(node.path)
    collapsed.value = next
    return
  }
  openEntry(node)
}

async function openEntry(node) {
  active.value = node.path
  entryMtime.value = node.mtime || 0
  entryError.value = ''
  const key = `${node.path}\u0000${maxTextKB.value}`
  if (cache.has(key)) {
    entry.value = cache.get(key)
    return
  }
  entryLoading.value = true
  entry.value = null
  try {
    const response = await fetch(
      archiveUrl('archive/entry', { entry: node.path, text: String(maxTextKB.value) }),
    )
    const data = await response.json()
    if (data.error) {
      entryError.value = data.error
      return
    }
    cache.set(key, data)
    entry.value = data
  } catch (err) {
    entryError.value = `读条目失败：${err.message}`
  } finally {
    entryLoading.value = false
  }
}

function formatBytes(size) {
  const value = Number(size) || 0
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`
  return `${(value / 1024 / 1024).toFixed(1)} MB`
}

function formatTime(seconds) {
  if (!seconds) return ''
  return new Date(seconds * 1000).toLocaleString()
}

function findNode(nodes, path) {
  for (const node of nodes) {
    if (node.path === path) return node
    const hit = findNode(node.children, path)
    if (hit) return hit
  }
  return null
}

onMounted(loadList)
watch(maxEntries, loadList)
// 文本上限变了，缓存的条目作废，正在看的那个重新取一次。
watch(maxTextKB, () => {
  cache.clear()
  const node = active.value ? findNode(tree.value, active.value) : null
  if (node && !node.dir) openEntry(node)
})
</script>

<style scoped>
.ar-pane {
  height: 100%;
  min-height: 0;
  display: flex;
}
.ar-side {
  flex: 0 0 320px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  border-right: 1px solid rgba(var(--v-theme-on-surface), 0.12);
}
.ar-meta,
.ar-view-meta {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 10px;
  font-size: 0.76rem;
  color: rgb(var(--v-theme-on-surface-variant));
  border-bottom: 1px solid rgba(var(--v-theme-on-surface), 0.08);
}
.ar-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: rgb(var(--v-theme-on-surface));
}
.ar-act {
  flex: 0 0 auto;
  border: 0;
  background: none;
  padding: 0;
  color: rgb(var(--v-theme-primary));
  font-size: 0.76rem;
  cursor: pointer;
}
.ar-tree {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  padding: 4px 4px 8px 0;
}
.ar-row {
  display: flex;
  align-items: center;
  gap: 4px;
  width: 100%;
  padding: 3px 8px;
  border: 0;
  border-radius: 4px;
  background: none;
  color: inherit;
  font-size: 0.78rem;
  text-align: left;
  cursor: pointer;
}
.ar-row:hover {
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.ar-row.on {
  background: rgba(var(--v-theme-primary), 0.12);
  color: rgb(var(--v-theme-primary));
}
.ar-row-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ar-row .caret {
  transition: transform 0.12s ease;
}
.ar-row .caret.folded {
  transform: rotate(-90deg);
}
.ar-size {
  flex: 0 0 auto;
  color: rgb(var(--v-theme-on-surface-variant));
  font-size: 0.7rem;
}
.ar-view {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: auto;
}
.ar-view-meta {
  border-bottom: 1px solid rgba(var(--v-theme-on-surface), 0.08);
}
.ar-code {
  flex: 1 1 auto;
  min-height: 0;
  padding: 6px 0;
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-size: 0.78rem;
  line-height: 1.25;
}
.ar-line {
  display: flex;
  gap: 10px;
  padding: 0 12px 0 0;
  white-space: pre;
}
.ar-line:hover {
  background: rgba(var(--v-theme-on-surface), 0.04);
}
.ar-no {
  flex: 0 0 48px;
  padding-right: 10px;
  text-align: right;
  color: rgba(var(--v-theme-on-surface), 0.35);
  user-select: none;
}
.ar-text {
  flex: 1 1 auto;
  min-width: 0;
}
.ar-image {
  flex: 1 1 auto;
  padding: 12px;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  overflow: auto;
}
.ar-image img {
  max-width: 100%;
  object-fit: contain;
}
.ar-tip {
  padding: 16px;
  font-size: 0.82rem;
  color: rgb(var(--v-theme-on-surface-variant));
}
.ar-tip.bad,
.ar-warn {
  color: rgb(var(--v-theme-error));
}
.ar-warn {
  margin: 4px 10px 6px;
  font-size: 0.72rem;
}
</style>
