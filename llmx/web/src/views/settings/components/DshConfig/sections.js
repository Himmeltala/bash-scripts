// DeepSeek Harness 的功能分区；配置档交给 DSH 自己的设置页。
import { defineAsyncComponent } from 'vue'

export const DSH_SECTIONS = [
  {
    key: 'instructions',
    title: '指令',
    icon: 'mdi-note-text-outline',
    component: defineAsyncComponent(() => import('./widgets/DshInstructions.vue')),
  },
  {
    key: 'sessions',
    title: '会话',
    icon: 'mdi-forum-outline',
    component: defineAsyncComponent(() => import('./widgets/DshSessions.vue')),
  },
]
