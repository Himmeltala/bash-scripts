<template>
  <v-container fluid class="pa-2 page">
    <v-card variant="flat" class="head">
      <v-tabs v-model="tab" density="compact" show-arrows>
        <v-tab
          v-for="item in tabs"
          :key="item.key"
          :value="item.key"
          :disabled="!item.enabled"
        >
          <BrandIcon :name="item.brand" :size="18" class="mr-2" />
          {{ item.title }}
          <v-chip v-if="!item.enabled" size="x-small" variant="tonal" class="ml-2">未接入</v-chip>
        </v-tab>
      </v-tabs>
      <div v-if="sections.length" class="section-nav">
        <SectionNav v-model="section" :items="sections" />
      </div>
    </v-card>

    <div class="body">
      <template v-if="active">
        <keep-alive>
          <component :is="active" :key="`${tab}:${section}`" />
        </keep-alive>
      </template>
      <p v-else class="hint">这个页签还没接入。</p>
    </div>
  </v-container>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BrandIcon from '../../components/BrandIcon.vue'
import SectionNav from '../../components/SectionNav.vue'
import { SECTIONS } from './components/ClaudeCodeConfig/sections.js'
import { DSH_SECTIONS } from './components/DshConfig/sections.js'

// 加一个工具就是加一项；未接入的先留禁用占位。
const TABS = [
  { key: 'claude', title: 'Claude Code', brand: 'claude', enabled: true },
  { key: 'dsh', title: 'DeepSeek Harness', brand: 'dsh', enabled: true },
  { key: 'opencode', title: 'opencode', brand: 'opencode', enabled: false },
]
const tabs = TABS
const SECTIONS_BY_TAB = { claude: SECTIONS, dsh: DSH_SECTIONS }

const route = useRoute()
const router = useRouter()

const tab = computed({
  get: () => TABS.find((item) => item.key === route.query.tab && item.enabled)?.key || 'claude',
  // 换工具页签就把分区参数清掉，回到新工具自己的默认分区。
  set: (value) =>
    router.replace({ query: { ...route.query, tab: value, section: undefined } }),
})

const sections = computed(() => SECTIONS_BY_TAB[tab.value] ?? [])

const section = computed({
  get: () =>
    sections.value.find((item) => item.key === route.query.section)?.key ||
    sections.value[0]?.key ||
    'profiles',
  set: (value) => router.replace({ query: { ...route.query, section: value } }),
})

const active = computed(
  () => sections.value.find((item) => item.key === section.value)?.component || null,
)
</script>

<style scoped>
.hint {
  margin: 16px 0;
  font-size: 0.84rem;
  color: rgb(var(--v-theme-on-surface-variant));
}

.page {
  display: flex;
  flex-direction: column;
  height: calc(100vh - var(--v-layout-top));
  overflow: hidden;
}

.head {
  flex: none;
  padding: 0;
}

.section-nav {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.body {
  flex: 1 1 auto;
  min-height: 0;
  padding-top: 0.75rem;
}
</style>
