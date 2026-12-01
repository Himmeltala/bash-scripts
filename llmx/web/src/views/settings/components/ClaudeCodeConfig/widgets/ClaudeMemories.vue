<template>
  <div ref="area" class="memories">
    <v-card variant="flat" class="side-card" :style="{ flexBasis: `${size}px` }">
      <aside class="side">
      <v-select
        v-model="project"
        :items="projectItems"
        label="项目"
        density="compact"
        variant="outlined"
        hide-details
        class="pick"
      />
      <div class="bar">
        <v-btn
          size="small"
          variant="text"
          prepend-icon="mdi-trash-can-outline"
          @click="garbageOpen = true"
        >
          回收站
        </v-btn>
        <v-spacer />
        <v-btn
          size="small"
          color="error"
          variant="tonal"
          prepend-icon="mdi-delete-sweep-outline"
          :disabled="!selected.length"
          @click="deleteOpen = true"
        >
          移进回收目录
        </v-btn>
      </div>
      <div class="files">
        <v-list v-if="files.length" density="compact" nav color="primary" class="list">
          <v-list-item
            v-for="file in files"
            :key="file.name"
            :active="file.name === name"
            @click="open(file.name)"
          >
            <template #prepend>
              <v-checkbox-btn
                :model-value="selected.includes(file.name)"
                @click.stop
                @update:model-value="toggle(file.name)"
              />
            </template>
            <v-list-item-title class="mono">{{ file.name }}</v-list-item-title>
            <v-list-item-subtitle>{{ formatBytes(file.size) }} · {{ file.updated }}</v-list-item-subtitle>
          </v-list-item>
        </v-list>
        <p v-else class="hint">这个项目还没有记忆文件。</p>
      </div>
      </aside>
    </v-card>

    <SplitHandle axis="x" :active="resizing" @start="start" @reset="reset" />

    <div class="editor">
      <v-card variant="flat" class="editor-card">
        <FileEditor
          v-if="name"
          ref="editorRef"
          root-name="Claude Code"
          :loader="loadFile"
          :saver="saveFile"
        />
        <p v-else class="hint pad">左边选一个记忆文件。</p>
      </v-card>
    </div>

    <GarbageDialog
      v-model="garbageOpen"
      what="记忆"
      :load="loadGarbage"
      :restore="restore"
      :purge="purge"
    />
    <DeleteSessionsDialog
      v-model="deleteOpen"
      :rows="selectedRows"
      :garbage="garbagePath"
      what="记忆"
      :note="note"
      :submit="remove"
    />
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { toast } from '../../../../../composables/notice'
import { FileEditor, useSplitPane } from '@bash-scripts/web-shared'
import { SplitHandle } from '@bash-scripts/web-shared/layouts'
import { formatBytes } from '@bash-scripts/web-shared/format'
import { get, post } from '../../../../../composables/useApi'
import DeleteSessionsDialog from '../../../modals/ClaudeCodeConfig/DeleteSessionsDialog.vue'
import GarbageDialog from '../../../modals/ClaudeCodeConfig/GarbageDialog.vue'

const projects = ref([])
const project = ref('')
const name = ref('')
const info = ref({ path: '', exists: false, text: '', size: 0 })
const error = ref('')
watch(error, (text) => text && toast(text, 'error'))
const editorRef = ref(null)
const selected = ref([])
const garbageOpen = ref(false)
const deleteOpen = ref(false)
const garbagePath = ref('')

// 左侧文件列表宽度可拖动，双击分隔条还原。
const area = ref(null)
const { size, resizing, start, reset } = useSplitPane({
  area,
  initial: 260,
  min: 200,
  max: 480,
  rightMin: 420,
  persist: 'llmx.memories-split',
})

const projectItems = computed(() => projects.value.map((item) => ({ title: item.id, value: item.id })))
const current = computed(() => projects.value.find((item) => item.id === project.value) || null)
const files = computed(() => (current.value ? current.value.files : []))
const selectedRows = computed(() =>
  files.value
    .filter((file) => selected.value.includes(file.name))
    .map((file) => ({ id: file.name, name: file.name, project: project.value, size: file.size }))
)
const note = computed(
  () => `文件会移到 ${garbagePath.value}，编辑页里不再显示；要腾空间时自己清。`
)

async function refresh() {
  const data = await get('/claude/memories')
  projects.value = data.projects || []
  garbagePath.value = data.garbage || ''
  if (!projects.value.some((item) => item.id === project.value)) {
    project.value = projects.value.length ? projects.value[0].id : ''
  }
}

function toggle(file) {
  const index = selected.value.indexOf(file)
  if (index >= 0) selected.value.splice(index, 1)
  else selected.value.push(file)
}

async function open(file) {
  if (!project.value || !file) return
  name.value = file
  info.value = await get(
    `/claude/memories?project=${encodeURIComponent(project.value)}&name=${encodeURIComponent(file)}`
  )
  // 第一次选文件时编辑器还没挂上，等这一轮渲染完再打开。
  await nextTick()
  await editorRef.value?.open(info.value.path)
}

function loadFile() {
  return Promise.resolve(info.value)
}

async function saveFile(target, text) {
  const data = await post('/claude/memories', {
    project: project.value,
    name: name.value,
    text,
  })
  info.value = { ...info.value, text, size: data.size, exists: true }
  await refresh()
  return data
}

async function remove(names) {
  const items = names.map((file) => ({ project: project.value, name: file }))
  const data = await post('/claude/memories/delete', { items })
  if (names.includes(name.value)) name.value = ''
  selected.value = []
  await refresh()
  toast(`已移走 ${data.moved} 个记忆文件`, 'success')
  return data
}

const loadGarbage = () => get('/claude/memories/garbage')

async function restore(ids) {
  const data = await post('/claude/memories/restore', { ids })
  await refresh()
  return data
}

const purge = (ids) => post('/claude/memories/purge', { ids })

// 换项目就清空选择，并打开索引文件，没有索引再退到第一个。
watch(project, () => {
  selected.value = []
  const list = files.value
  if (!list.length) {
    name.value = ''
    return
  }
  open((list.find((file) => file.name === 'MEMORY.md') || list[0]).name)
})

onMounted(async () => {
  try {
    await refresh()
  } catch (err) {
    error.value = err.message
  }
})
</script>

<style scoped>
.memories {
  display: flex;
  height: 100%;
  min-height: 0;
}
.side-card {
  flex: 0 0 auto;
  display: flex;
  min-width: 0;
  min-height: 0;
  padding: 0.5rem;
}
.side {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}
.pick {
  flex: none;
  padding-bottom: 0.5rem;
}
.bar {
  flex: none;
  display: flex;
  align-items: center;
  gap: 0.25rem;
  padding-bottom: 0.5rem;
}
/* 小字号按钮里 MDI 图标的盒中心比中文字形视觉中心高，往下补 1px。 */
.bar :deep(.v-btn__prepend) {
  transform: translateY(1px);
}
.files {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
}
.list {
  background: transparent;
}
.editor {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
}
.editor-card {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  padding: 0.5rem;
}
.editor-card > * {
  flex: 1 1 auto;
  min-width: 0;
}
.hint {
  font-size: 0.78rem;
  color: rgb(var(--v-theme-on-surface-variant));
}
.pad {
  padding-top: 0.5rem;
}
.mono {
  font-family: 'JetBrains Mono', Roboto, 'Noto Sans SC', 'Source Han Sans SC',
    'PingFang SC', 'Microsoft YaHei', sans-serif;
  font-size: 0.78rem;
}
</style>
