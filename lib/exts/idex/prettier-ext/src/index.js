/*
 * @Author: Himmeltala
 * @Date: 2026-12-04 15:00:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-04 15:00:00
 * @FilePath: \lib\editor-ext-prettier\src\index.js
 * @Description: idex 编辑器扩展：工作区有 Prettier 配置时用 Prettier 格式化。
 */
import { findConfig } from './config.js'
import { languageExtensions, languageOf } from './languages.js'

// 插件按用到的语言才加载，不进首屏。
const PLUGIN_LOADERS = {
  babel: () => import('prettier/plugins/babel'),
  estree: () => import('prettier/plugins/estree'),
  typescript: () => import('prettier/plugins/typescript'),
  postcss: () => import('prettier/plugins/postcss'),
  markdown: () => import('prettier/plugins/markdown'),
  yaml: () => import('prettier/plugins/yaml'),
  html: () => import('prettier/plugins/html'),
}

// 同一目录找到的配置按工作区记一份；改配置不想重启页面的话，等过期重读。
const configCache = new Map()
const CONFIG_TTL = 30 * 1000

async function configFor(ctx) {
  const dir = String(ctx.path || '').includes('/')
    ? String(ctx.path).slice(0, String(ctx.path).lastIndexOf('/'))
    : ''
  const key = `${ctx.wsId}\u0000${dir}`
  const cached = configCache.get(key)
  if (cached && Date.now() - cached.at < CONFIG_TTL) return cached.found
  const found = await findConfig(ctx.readFile, ctx.path)
  configCache.set(key, { found, at: Date.now() })
  return found
}

async function loadPlugins(names) {
  const modules = await Promise.all(names.map((name) => PLUGIN_LOADERS[name]()))
  return modules.map((mod) => mod.default || mod)
}

// 设置项与 Prettier 选项同名；工作区的配置文件优先，插件设置只补配置里没写的。
const OPTIONS = [
  {
    key: 'requireConfig',
    label: '有配置文件才启用',
    description: '打开时只在工作区找到 Prettier 配置才接管格式化；关掉后按 Prettier 默认值格式化。',
    type: 'bool',
    default: true,
  },
  { key: 'semi', label: '语句末尾加分号', description: '对应 Prettier 的 semi。', type: 'bool', default: true },
  { key: 'singleQuote', label: '优先用单引号', description: '对应 Prettier 的 singleQuote。', type: 'bool', default: false },
  {
    key: 'printWidth',
    label: '每行宽度',
    description: '超过这个宽度换行，对应 Prettier 的 printWidth。',
    type: 'int',
    default: 80,
    minimum: 40,
    maximum: 200,
  },
  {
    key: 'tabWidth',
    label: '缩进宽度',
    description: '一个缩进几个空格，对应 Prettier 的 tabWidth。',
    type: 'int',
    default: 2,
    minimum: 1,
    maximum: 8,
  },
  { key: 'useTabs', label: '缩进用制表符', description: '对应 Prettier 的 useTabs。', type: 'bool', default: false },
  {
    key: 'trailingComma',
    label: '尾随逗号',
    description: '多行结构的最后一个元素后加不加逗号，对应 Prettier 的 trailingComma。',
    type: 'enum',
    default: 'all',
    choices: [
      { title: '全部', value: 'all' },
      { title: 'ES5 允许处', value: 'es5' },
      { title: '不加', value: 'none' },
    ],
  },
  {
    key: 'bracketSpacing',
    label: '对象花括号内留空格',
    description: '{ foo: 1 } 还是 {foo: 1}，对应 Prettier 的 bracketSpacing。',
    type: 'bool',
    default: true,
  },
  {
    key: 'arrowParens',
    label: '箭头函数单参数括号',
    description: '对应 Prettier 的 arrowParens。',
    type: 'enum',
    default: 'always',
    choices: [
      { title: '总是带括号', value: 'always' },
      { title: '能省就省', value: 'avoid' },
    ],
  },
  {
    key: 'endOfLine',
    label: '换行符',
    description: '对应 Prettier 的 endOfLine；auto 保留文件原来的换行符。',
    type: 'enum',
    default: 'lf',
    choices: [
      { title: 'LF', value: 'lf' },
      { title: 'CRLF', value: 'crlf' },
      { title: '跟随原文件', value: 'auto' },
    ],
  },
]

export default {
  id: 'prettier',
  // 面向 idex 扩展接口第 2 版。
  apiVersion: 2,
  name: 'Prettier 格式化',
  version: '0.1.0',
  description: '工作区存在 Prettier 配置文件时，用 Prettier 格式化文档；没有配置则仍走语言服务器。',
  defaultEnabled: true,
  // 插件自己那套设置：设置弹窗按这张表生成行，值只存本机。
  settings: {
    group: 'Prettier',
    icon: 'mdi-code-json',
    schema: OPTIONS,
  },
  // 贡献点：以后要插到别处，就在这张表里加自己的点，idex 对应位置认领。
  contributes: {
    'editor.menus': [],
    'editor.formatters': [
    {
      id: 'prettier',
      extensions: languageExtensions(),
      // 返回格式化后的整篇文本；没有配置或语言不支持就返回 null，交回语言服务器。
      async format(ctx) {
        const language = languageOf(ctx.path)
        if (!language) return null
        const found = await configFor(ctx)
        // JS 配置读不了就交回语言服务器，别的开关也救不了。
        if (found.jsConfig) return null
        const requireConfig = !ctx.settings || ctx.settings.get('requireConfig') !== false
        if (!found.config && requireConfig) return null
        // 配置里的 overrides/plugins 交给页面不成立：这里按当前文件解析器与自带的插件。
        const { overrides, plugins: ignored, ...options } = found.config || {}
        // 插件设置只当兜底，工作区配置文件里写了的以配置为准。
        const preferred = {}
        if (ctx.settings) {
          for (const row of OPTIONS) {
            if (row.key === 'requireConfig') continue
            const value = ctx.settings.get(row.key)
            if (value !== undefined) preferred[row.key] = value
          }
        }
        const plugins = await loadPlugins(language.plugins)
        const { format } = await import('prettier/standalone')
        return format(String(ctx.text ?? ''), {
          ...preferred,
          ...options,
          parser: language.parser,
          plugins,
        })
      },
    },
    ],
  },
}

// 测试用：换个工作区或改了配置，清掉缓存。
export function clearConfigCache() {
  configCache.clear()
}
