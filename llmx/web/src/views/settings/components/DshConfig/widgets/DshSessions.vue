<template>
  <div class="sessions">
    <v-card variant="flat" class="panel">
      <div class="bar">
        <v-text-field
          v-model="search"
          label="搜索会话或项目"
          density="compact"
          variant="outlined"
          hide-details
          clearable
          prepend-inner-icon="mdi-magnify"
          class="search"
        />
        <v-btn variant="text" prepend-icon="mdi-refresh" :loading="busy" @click="refresh">
          刷新
        </v-btn>
        <v-btn variant="text" prepend-icon="mdi-trash-can-outline" @click="garbageOpen = true">
          回收站
        </v-btn>
        <v-spacer />
        <span class="hint">
          已选 {{ selectedIds.length }} 个 · {{ formatBytes(selectedSize) }}
        </span>
        <v-btn
          color="error"
          variant="tonal"
          prepend-icon="mdi-delete-sweep-outline"
          :disabled="!selectedIds.length || !sessions.writable"
          @click="deleteOpen = true"
        >
          移进回收目录
        </v-btn>
      </div>

      <div class="table">
        <v-data-table
          v-model="selected"
          :headers="headers"
          :items="rows"
          item-value="id"
          show-select
          density="compact"
          fixed-header
          :loading="!sessions.loaded"
          :items-per-page="50"
          no-data-text="还没有 DSH 会话"
        >
          <template #[`item.id`]="{ item }">
            <span class="mono" :title="item.id">{{ item.id }}</span>
          </template>
          <template #[`item.project`]="{ item }">
            <span :title="item.project">{{ item.project || '-' }}</span>
          </template>
          <template #[`item.sizeText`]="{ item }">
            {{ item.sizeText }}
          </template>
        </v-data-table>
      </div>
    </v-card>

    <GarbageDialog
      v-model="garbageOpen"
      :load="sessions.garbageList"
      :restore="sessions.restore"
      :purge="sessions.purge"
    />

    <DeleteSessionsDialog
      v-model="deleteOpen"
      :rows="selectedRows"
      :garbage="sessions.garbage"
      :submit="remove"
    />
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { toast } from '../../../../../composables/notice'
import { formatBytes } from '@bash-scripts/web-shared/format'
import { useDshSessions } from '../../../composables/DshConfig/useDshSessions'
import DeleteSessionsDialog from '../../../modals/ClaudeCodeConfig/DeleteSessionsDialog.vue'
import GarbageDialog from '../../../modals/ClaudeCodeConfig/GarbageDialog.vue'

const sessions = useDshSessions()
const search = ref('')
const selected = ref([])
const notice = ref('')
watch(notice, (text) => text && toast(text, 'success'))
watch(
  () => sessions.error,
  (text) => {
    if (text) toast(text, 'error')
  }
)
const deleteOpen = ref(false)
const garbageOpen = ref(false)
const busy = ref(false)

const headers = [
  { title: '会话', key: 'id', width: '32%' },
  { title: '项目', key: 'project' },
  { title: '文件', key: 'files', width: 90 },
  { title: '大小', key: 'sizeText', width: 110 },
  { title: '更新时间', key: 'updated', width: 160 },
]

const rows = computed(() => {
  const text = search.value.trim().toLowerCase()
  return sessions.items
    .filter((row) => {
      if (!text) return true
      return (
        row.id.toLowerCase().includes(text) ||
        String(row.project || '').toLowerCase().includes(text)
      )
    })
    .map((row) => ({ ...row, sizeText: formatBytes(row.size) }))
})

const selectedIds = computed(() =>
  selected.value.map((item) => (typeof item === 'string' ? item : item.id))
)

const selectedRows = computed(() =>
  sessions.items.filter((row) => selectedIds.value.includes(row.id))
)

const selectedSize = computed(() =>
  selectedRows.value.reduce((sum, row) => sum + (row.size || 0), 0)
)

async function refresh() {
  busy.value = true
  try {
    await sessions.refresh()
  } finally {
    busy.value = false
  }
}

async function remove(ids) {
  const data = await sessions.trash(ids ?? selectedIds.value)
  selected.value = []
  notice.value = `已移走 ${data.moved} 个会话到 ${data.garbage}`
  return data
}

onMounted(refresh)
</script>

<style scoped>
.sessions {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.bar {
  flex: none;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding-bottom: 0.5rem;
}

.search {
  flex: 0 1 18rem;
}

.table {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.panel {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 0.5rem;
}

.table :deep(.v-data-table) {
  flex: 1 1 auto;
  min-height: 0;
}

.hint {
  font-size: 0.78rem;
  color: rgb(var(--v-theme-on-surface-variant));
}

.mono {
  font-family: 'JetBrains Mono', Roboto, 'Noto Sans SC', 'Source Han Sans SC',
    'PingFang SC', 'Microsoft YaHei', sans-serif;
  font-size: 0.78rem;
}
</style>
