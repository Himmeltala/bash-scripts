// idex 扩展接口（第 2 版）。扩展默认导出一个 Extension 对象。

export interface ExtensionServices {
  /** 发一条全局提示。 */
  notify?: (text: string, color?: string) => void
  /** 在资源管理器里按行打开文件。 */
  openFile?: (path: string, line?: number) => void
  [key: string]: unknown
}

export interface ExtensionContext {
  wsId?: string
  path?: string
  text?: string
  line?: number
  character?: number
  trigger?: string
  settings: { get(key: string): unknown }
  services: ExtensionServices
}

export interface SettingRow {
  key: string
  label?: string
  description?: string
  type: 'bool' | 'int' | 'float' | 'string' | 'enum' | 'dir_list'
  default: unknown
  choices?: { title: string; value: string }[]
  minimum?: number
  maximum?: number
  /** 'workspace' 时每个工作区各存一份。 */
  scope?: 'workspace'
  /** 'textarea' 时用多行输入。 */
  renderer?: 'textarea'
}

export interface MenuItem {
  id: string
  label: string
  icon?: string
  /** 右侧提示文字，例如快捷键。 */
  hint?: string
  /** 同一扩展内的排序，小的在前。 */
  order?: number
  when?: (ctx: ExtensionContext) => boolean
  disabled?: boolean | ((ctx: ExtensionContext) => boolean)
  run: (ctx: ExtensionContext) => void
  /** 子菜单。 */
  children?: MenuItem[]
}

export interface Formatter {
  id: string
  extensions?: string[]
  test?: (path: string) => boolean
  format: (ctx: ExtensionContext) => string | null | Promise<string | null>
}

export interface DockView {
  id: string
  title: string
  icon?: string
  placement?: 'bottom' | 'top' | 'left' | 'right'
  available?: (ws: unknown) => boolean
  /** 组件拿 wsId、services（notify、openFile 等）与 settings（本扩展的设置入口）。 */
  load: () => Promise<unknown>
}

export interface LanguageHandler {
  id: string
  title?: string
  extensions: string[]
  server?: string | null
  label?: (path: string) => string
  cmLanguage?: (path: string) => string
  /** 返回 CodeMirror 语言扩展；给了就不再走 cmLanguage 的内置映射。 */
  grammar?: (path: string) => unknown
  formatOptions?: (path: string) => { tabSize?: number; insertSpaces?: boolean }
}

export interface EditorTheme {
  id: string
  title: string
  /** 调色板字段见 lib/exts/idex/themes-ext/README.md */
  palette: Record<string, unknown>
}

export interface ViewerView {
  id: string
  /** 预览时切回源码的按钮文字。 */
  label?: string
  /** raw 取原文件地址，preview 取后端转换后的预览地址。 */
  source?: 'raw' | 'preview'
  extensions?: string[]
  test?: (path: string) => boolean
  /** 组件拿 url、name、path、size 与 settings（本扩展的设置入口）几个 prop。 */
  load: () => Promise<unknown>
}

export interface IconRule {
  icon: string
  color?: string
}

export interface IconResolveState {
  dir: boolean
  open: boolean
}

export interface IconSet {
  names?: Record<string, IconRule>
  extensions?: Record<string, IconRule>
  /**
   * 目录图标：open / closed 是通用样子；names 按目录名特判，命中优先，可以是固定图标，
   * 也可以分 open / closed。都不写就回落内置文件夹图标。
   */
  folders?: {
    open?: IconRule
    closed?: IconRule
    names?: Record<string, IconRule | { open?: IconRule; closed?: IconRule }>
  }
  default?: IconRule
  /** 自定义解析；目录与展开状态在 state 里。返空时回落上面几张表与共享库。 */
  resolve?: (name: string, state: IconResolveState) => IconRule | null | undefined
}

export interface StatusbarItem {
  id: string
  text?: string
  title?: string
  icon?: string
  run: (ctx: ExtensionContext) => void
}

export interface Command {
  id: string
  label: string
  description?: string
  run: (ctx: ExtensionContext) => void
}

export interface Keybinding {
  /** 扩展内部的命令 id。 */
  command: string
  /** 形如 'Ctrl+Alt+K'。 */
  key: string
}

export interface Extension {
  id: string
  /** 必须等于当前宿主接口版本 2。 */
  apiVersion: number
  name?: string
  defaultEnabled?: boolean
  permissions?: ('files' | 'network' | 'clipboard' | 'shell' | string)[]
  settings?: {
    /** 设置弹窗左侧「扩展」下的分类路径：字符串一层，数组可嵌套任意层；缺省用扩展名。 */
    category?: string | string[]
    icon?: string
    /** 绑定语言服务器 id；分类自动带启用、命令、参数、初始化选项与环境变量五项。 */
    server?: string
    schema: SettingRow[]
  }
  contributes?: {
    'editor.menus'?: MenuItem[]
    'editor.formatters'?: Formatter[]
    'editor.completions'?: ((ctx: ExtensionContext) => unknown)[]
    'editor.hovers'?: ((ctx: ExtensionContext) => string | null | Promise<string | null>)[]
    'editor.diagnostics'?: ((ctx: ExtensionContext) => unknown[] | Promise<unknown[]>)[]
    'editor.languages'?: LanguageHandler[]
    'editor.themes'?: EditorTheme[]
    'editor.viewers'?: ViewerView[]
    'ui.fileIcons'?: IconSet[]
    'dock.views'?: DockView[]
    'statusbar.items'?: StatusbarItem[]
    commands?: Command[]
    keybindings?: Keybinding[]
  }
  /** 可选：返回的函数在卸载或重载前调用。 */
  activate?: (context: { extension: Extension; settings: ExtensionContext['settings'] }) => (() => void) | void
}
