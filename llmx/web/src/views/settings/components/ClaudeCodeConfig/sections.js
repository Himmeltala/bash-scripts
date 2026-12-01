// 一个工具的功能分区都挂在这里；加功能就是加一项。
import { defineAsyncComponent } from 'vue'

export const SECTIONS = [
  {
    key: 'profiles',
    title: '配置档',
    icon: 'mdi-file-cog-outline',
    component: defineAsyncComponent(() => import('./widgets/SettingsProfiles.vue')),
  },
  {
    key: 'memory',
    title: 'CLAUDE.md',
    icon: 'mdi-note-text-outline',
    component: defineAsyncComponent(() => import('./widgets/ClaudeMemory.vue')),
  },
  {
    key: 'sessions',
    title: '会话',
    icon: 'mdi-forum-outline',
    component: defineAsyncComponent(() => import('./widgets/Sessions.vue')),
  },
  {
    key: 'memories',
    title: '记忆',
    icon: 'mdi-brain',
    component: defineAsyncComponent(() => import('./widgets/ClaudeMemories.vue')),
  },
]
