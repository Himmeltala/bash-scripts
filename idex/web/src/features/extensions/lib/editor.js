/*
 * @Author: Himmeltala
 * @Date: 2026-12-04 19:00:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-04 19:40:00
 * @FilePath: \idex\web\src\features\extensions\lib\editor.js
 * @Description: 编辑器上的扩展用法：右键菜单项与格式化器，建立在通用宿主之上。
 */
import { extensionServices } from './services.js'

function extensionOf(path) {
  const name = String(path || '')
  const dot = name.lastIndexOf('.')
  return dot < 0 ? '' : name.slice(dot + 1).toLowerCase()
}

// 格式化器认领哪些文件：给扩展名清单，或给一个自己判断的函数。
function claims(formatter, path) {
  try {
    if (typeof formatter.test === 'function') return !!formatter.test(path)
    return (formatter.extensions || []).includes(extensionOf(path))
  } catch (err) {
    return false
  }
}

export function createEditorApi(host) {
  function menuItems(ctx, enabled) {
    const collected = []
    for (const { extension, value: item } of host.contributions('editor.menus', enabled)) {
      if (!item || !item.id || !item.label) continue
      collected.push({ extension, item, order: Number.isFinite(item.order) ? item.order : 0 })
    }
    // 扩展可以在自己的菜单项里用 order 排先后；同序保持登记顺序。
    collected.sort((left, right) => left.order - right.order)

    const items = []
    for (const { extension, item } of collected) {
      try {
        if (item.when && !item.when(ctx)) continue
        items.push({
          action: `ext.${extension.id}.${item.id}`,
          label: item.label,
          icon: item.icon,
          disabled: typeof item.disabled === 'function' ? !!item.disabled(ctx) : !!item.disabled,
          run: () => item.run({
            ...ctx,
            settings: host.settingsOf(extension),
            services: extensionServices(),
          }),
        })
      } catch (err) {
        // 一个扩展的一项写错，不该把整张菜单拖垮。
        console.warn(`[idex] 扩展 ${extension.id} 的菜单项 ${item.id} 出错`, err)
      }
    }
    return items
  }

  function formattersFor(path, enabled) {
    return host
      .point('editor.formatters', enabled)
      .filter((formatter) => formatter && claims(formatter, path))
  }

  // 依次问能处理这个文件的格式化器；都不接就返回 null，调用方回退语言服务器。
  // 格式化失败原样上抛，用户需要看到是哪条规则或哪段代码不合法。
  async function format(ctx) {
    for (const { extension, value: formatter } of host.contributions('editor.formatters', ctx.enabled)) {
      if (!formatter || !claims(formatter, ctx.path)) continue
      const text = await formatter.format({
        ...ctx,
        settings: host.settingsOf(extension),
        services: extensionServices(),
      })
      if (typeof text === 'string') return text
    }
    return null
  }

  return { menuItems, formattersFor, format }
}
