<!--
 * @Author: Himmeltala
 * @Date: 2026-12-04 16:30:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-04 16:30:00
 * @FilePath: \idex\web\src\features\extensions\components\ExtensionsPanel.vue
 * @Description: 扩展面板：列出随构建打进来的插件，按本机安装状态启用或停用。
-->
<template>
  <div class="ext-panel">
    <div v-if="state.errors.length" class="ext-errors">
      <p class="ext-errors-title">有扩展没能加载</p>
      <p v-for="(error, index) in state.errors" :key="index" class="ext-error mono">
        {{ error.file.split('/').slice(-3).join('/') }}：{{ error.message }}
      </p>
    </div>
    <div v-if="!state.loaded" class="ext-empty">正在加载扩展…</div>
    <div v-else-if="!plugins.catalog.length" class="ext-empty">还没有可用的插件。</div>
    <template v-else>
      <v-text-field
        v-model="filter"
        density="compact"
        variant="outlined"
        hide-details
        clearable
        placeholder="搜索扩展（名称、id 或说明）"
        prepend-inner-icon="mdi-magnify"
      />
      <div v-if="!visible.length" class="ext-empty">没有匹配的扩展。</div>
    </template>
    <div v-for="item in visible" :key="item.id" class="ext-row">
      <v-icon size="22" color="primary">mdi-puzzle-outline</v-icon>
      <div class="ext-main">
        <div class="ext-title">
          <span class="ext-name">{{ item.name }}</span>
          <v-chip v-if="!item.compatible" size="x-small" variant="flat" color="warning">
            不兼容
          </v-chip>
          <v-chip v-else-if="plugins.isInstalled(item.id)" size="x-small" variant="flat" color="primary">
            已安装
          </v-chip>
          <span v-if="item.version" class="ext-version mono">v{{ item.version }}</span>
        </div>
        <p class="ext-desc">{{ item.description || '未填写说明。' }}</p>
        <p class="ext-id mono">{{ item.id }}</p>
      </div>
      <v-btn
        v-if="!item.compatible"
        size="small"
        variant="text"
        disabled
        title="插件要求的接口版本高于当前 idex"
      >
        不可用
      </v-btn>
      <v-btn
        v-else-if="plugins.isInstalled(item.id)"
        size="small"
        variant="text"
        color="error"
        @click="plugins.uninstall(item.id)"
      >
        卸载
      </v-btn>
      <v-btn
        v-else
        size="small"
        variant="flat"
        color="primary"
        @click="plugins.install(item.id)"
      >
        安装
      </v-btn>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { usePluginsStore } from '../../../stores/plugins'
import { extensionState } from '../index.js'

const plugins = usePluginsStore()
// 加载进度、坏扩展的原因都直接读接入点那份状态。
const state = extensionState
const filter = ref('')

const visible = computed(() => {
  const query = filter.value.trim().toLowerCase()
  if (!query) return plugins.catalog
  return plugins.catalog.filter((item) =>
    [item.name, item.id, item.description].join(' ').toLowerCase().includes(query),
  )
})
</script>

<style scoped>
.ext-panel {
  height: 100%;
  overflow: auto;
  padding: 10px 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ext-errors {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid rgba(var(--v-theme-warning), 0.4);
  background: rgba(var(--v-theme-warning), 0.08);
}
.ext-errors-title {
  margin: 0;
  font-size: 12px;
  font-weight: 600;
  color: rgb(var(--v-theme-warning));
}
.ext-error {
  margin: 0;
  font-size: 11px;
  line-height: 1.5;
  opacity: 0.8;
  word-break: break-all;
}
.ext-empty {
  padding: 24px 0;
  text-align: center;
  font-size: 13px;
  opacity: 0.6;
}
.ext-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.1);
  background: rgba(var(--v-theme-surface), 0.6);
}
.ext-main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ext-title {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.ext-name {
  font-size: 13px;
  font-weight: 600;
}
.ext-version {
  font-size: 11px;
  opacity: 0.55;
}
.ext-desc {
  margin: 0;
  font-size: 12px;
  line-height: 1.45;
  opacity: 0.8;
}
.ext-id {
  font-size: 11px;
  opacity: 0.45;
}
</style>
