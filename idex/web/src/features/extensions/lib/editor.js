/*
 * @Author: Himmeltala
 * @Date: 2026-12-04 19:00:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-04 19:40:00
 * @FilePath: \idex\web\src\features\extensions\lib\editor.js
 * @Description: 编辑器上的扩展用法：右键菜单项与格式化器，建立在通用宿主之上。
 */
import { extensionServicesFor } from './services.js'

function extensionOf(path) {
  const name = String(path || '')
  const dot = name.lastIndexOf('.')
  return dot < 0 ? '' : name.slice(dot + 1).toLowerCase()
}

// 格式化器认领文件：扩展名清单或自定义判断。
function claims(formatter, path) {
  try {
    if (typeof formatter.test === 'function') return !!formatter.test(path)
    return (formatter.extensions || []).includes(extensionOf(path))
  } catch (err) {
    return false
  }
}

export function createEditorApi(host) {
  // 菜单项可带 hint 与 children，子项同样走行动作表。
  function mapMenuItem(extension, item, ctx, prefix) {
    if (!item || !item.id || !item.label) return null
    if (item.when && !item.when(ctx)) return null
    const settings = host.settingsOf(extension)
    const services = extensionServicesFor(extension.id)
    const mapped = {
      action: `ext.${extension.id}.${prefix}`,
      group: extension.id,
      label: item.label,
      icon: item.icon,
      hint: item.hint || '',
      disabled: typeof item.disabled === 'function' ? !!item.disabled(ctx) : !!item.disabled,
      run: () => item.run({ ...ctx, settings, services }),
    }
    if (Array.isArray(item.children) && item.children.length) {
      mapped.children = item.children
        .map((child, index) => mapMenuItem(
          extension,
          child,
          ctx,
          `${prefix}.${child && child.id ? child.id : index}`,
        ))
        .filter(Boolean)
    }
    return mapped
  }

  function menuItems(ctx, enabled) {
    const collected = []
    for (const { extension, value: item } of host.contributions('editor.menus', enabled)) {
      if (!item || !item.id || !item.label) continue
      collected.push({ extension, item, order: Number.isFinite(item.order) ? item.order : 0 })
    }
    // order 决定先后，同序保持登记顺序。
    collected.sort((left, right) => left.order - right.order)

    const items = []
    for (const { extension, item } of collected) {
      try {
        const mapped = mapMenuItem(extension, item, ctx, item.id)
        if (mapped) items.push(mapped)
      } catch (err) {
        // 一个扩展的一项写错，不该把整张菜单拖垮。
        console.warn(`[idex] 扩展 ${extension.id} 的菜单项 ${item.id} 出错`, err)
      }
    }
    return items
  }

  // 提供者值是函数或 { provide } 对象。
  function providers(point, enabled) {
    return host
      .contributions(point, enabled)
      .map(({ extension, value }) => ({
        extension,
        provide: typeof value === 'function' ? value : value && value.provide,
      }))
      .filter((entry) => typeof entry.provide === 'function')
  }

  async function completions(ctx, enabled) {
    const items = []
    for (const { extension, provide } of providers('editor.completions', enabled)) {
      try {
        const out = await provide({
          ...ctx,
          settings: host.settingsOf(extension),
          services: extensionServicesFor(extension.id),
        })
        if (Array.isArray(out)) items.push(...out)
        else if (out && Array.isArray(out.items)) items.push(...out.items)
      } catch (err) {
        console.warn(`[idex] 扩展 ${extension.id} 的补全提供者出错`, err)
      }
    }
    return items
  }

  async function hover(ctx, enabled) {
    for (const { extension, provide } of providers('editor.hovers', enabled)) {
      try {
        const text = await provide({
          ...ctx,
          settings: host.settingsOf(extension),
          services: extensionServicesFor(extension.id),
        })
        if (typeof text === 'string' && text) return text
      } catch (err) {
        console.warn(`[idex] 扩展 ${extension.id} 的悬停提供者出错`, err)
      }
    }
    return ''
  }

  async function diagnostics(ctx, enabled) {
    const found = []
    for (const { extension, provide } of providers('editor.diagnostics', enabled)) {
      try {
        const list = await provide({
          ...ctx,
          settings: host.settingsOf(extension),
          services: extensionServicesFor(extension.id),
        })
        if (Array.isArray(list)) found.push(...list)
      } catch (err) {
        console.warn(`[idex] 扩展 ${extension.id} 的诊断提供者出错`, err)
      }
    }
    return found
  }

  function formattersFor(path, enabled) {
    return host
      .point('editor.formatters', enabled)
      .filter((formatter) => formatter && claims(formatter, path))
  }

  // 都不接返回 null 交回语言服务器；格式化失败原样上抛。
  async function format(ctx) {
    for (const { extension, value: formatter } of host.contributions('editor.formatters', ctx.enabled)) {
      if (!formatter || !claims(formatter, ctx.path)) continue
      const text = await formatter.format({
        ...ctx,
        settings: host.settingsOf(extension),
        services: extensionServicesFor(extension.id),
      })
      if (typeof text === 'string') return text
    }
    return null
  }

  return { menuItems, formattersFor, format, completions, hover, diagnostics }
}
