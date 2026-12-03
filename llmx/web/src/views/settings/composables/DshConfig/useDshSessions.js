// DSH 会话清单与回收目录。

import { reactive, ref } from 'vue'
import { get, post } from '../../../../composables/useApi'

export function useDshSessions() {
  const items = ref([])
  const dir = ref('')
  const garbage = ref('')
  const writable = ref(true)
  const loaded = ref(false)
  const error = ref('')

  async function refresh() {
    try {
      const data = await get('/dsh/sessions')
      items.value = data.sessions
      dir.value = data.dir
      garbage.value = data.garbage
      writable.value = data.writable
      error.value = ''
    } catch (err) {
      error.value = err.message
    } finally {
      loaded.value = true
    }
  }

  function garbageList() {
    return get('/dsh/sessions/garbage')
  }

  async function restore(ids) {
    const data = await post('/dsh/sessions/restore', { ids })
    await refresh()
    return data
  }

  async function purge(ids) {
    return post('/dsh/sessions/purge', { ids })
  }

  async function trash(ids) {
    const data = await post('/dsh/sessions/delete', { ids })
    await refresh()
    return data
  }

  return reactive({
    items,
    dir,
    garbage,
    writable,
    loaded,
    error,
    refresh,
    garbageList,
    restore,
    purge,
    trash,
  })
}
