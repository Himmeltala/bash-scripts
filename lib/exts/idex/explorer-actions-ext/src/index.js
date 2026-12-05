/*
 * @Author: Himmeltala
 * @Date: 2026-12-06 13:30:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-06 13:30:00
 * @FilePath: \lib\exts\idex\explorer-actions-ext\src\index.js
 * @Description: 资源管理器动作扩展：在此打开终端、复制相对路径。
 */

// 非安全上下文（局域网 http）没有 navigator.clipboard，退回老办法。
async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text)
    return true
  }
  const area = document.createElement('textarea')
  area.value = text
  area.style.position = 'fixed'
  area.style.opacity = '0'
  document.body.appendChild(area)
  area.select()
  let ok = false
  try {
    ok = document.execCommand('copy')
  } catch (err) {
    ok = false
  }
  area.remove()
  return ok
}

function dirOf(path) {
  const value = String(path || '')
  const index = value.lastIndexOf('/')
  return index < 0 ? '' : value.slice(0, index)
}

function terminalAt(ctx, dir) {
  try {
    ctx.services.terminal.open({ wsId: ctx.wsId, dir })
  } catch (err) {
    ctx.services.notify(err && err.message ? err.message : '打不开终端', 'error')
  }
}

async function copyPaths(ctx) {
  const paths = ctx.selected.length ? ctx.selected : [ctx.path]
  let ok = false
  try {
    ok = await copyText(paths.join('\n'))
  } catch (err) {
    ok = false
  }
  ctx.services.notify(
    ok ? `已复制 ${paths.length} 条相对路径` : '复制失败，浏览器不允许写剪贴板',
    ok ? 'success' : 'error',
  )
}

export default {
  id: 'explorer-actions',
  // 面向 idex 扩展接口第 3 版。
  apiVersion: 3,
  name: '资源管理器动作',
  defaultEnabled: true,
  // 复制路径要写剪贴板。
  permissions: ['clipboard'],
  contributes: {
    'explorer.menus': [
      {
        id: 'terminal-dir',
        label: '在此打开终端',
        icon: 'mdi-console',
        when: (ctx) => ctx.isDir,
        run: (ctx) => terminalAt(ctx, ctx.path),
      },
      {
        id: 'terminal-file',
        label: '在所在目录打开终端',
        icon: 'mdi-console',
        when: (ctx) => !ctx.isDir,
        run: (ctx) => terminalAt(ctx, dirOf(ctx.path)),
      },
      {
        id: 'copy-path',
        label: '复制相对路径',
        icon: 'mdi-content-copy',
        hint: '多选时一行一条',
        run: (ctx) => copyPaths(ctx),
      },
    ],
  },
}
