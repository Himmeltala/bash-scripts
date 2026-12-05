# idex 扩展

idex 的扩展目录。每个扩展一个目录，构建期自动收编；安装状态只记在本机。

## 目录结构

```
lib/exts/idex/
  extension-api.d.ts     扩展接口类型说明
  _template/             新扩展骨架，复制改名后使用
  <名称>-ext/
    package.json         名称、版本、说明（版本与说明只写这里）
    README.md            扩展文档，扩展面板里「文档」按钮展示
    src/index.js         默认导出扩展对象
    backend/index.py     可选：后端贡献点（语言服务器、路由）
    tests/               可选：这一插件自己的前端 / 后端回归
    node_modules/        本扩展自己的依赖
```

一个插件目录就是一个安装单元：`src/` 是前端，`backend/` 是可缺省的后端，两边共用一个 `id`、一个安装开关、一个版本和一份文档，启停时同时生效或同时下线；测试跟插件放在一起，`node_modules` 不入库。

## 新建扩展

1. 复制 `_template/` 为 `<名称>-ext/`。
2. 改 `package.json` 的 `name`、`version`、`description`。
3. 改 `src/index.js` 的 `id`、`name` 与贡献点。
4. 写 `README.md`：做什么、怎么用、设置项、需要的权限。
5. 在扩展目录里 `npm install` 装自己的依赖。

`id` 全局唯一，重复的会被跳过。`README.md` 缺失时扩展面板会把它列为问题。

## 安装与卸载

- 所有插件在构建期收编，`install.sh` 会给每个 `*-ext` 装依赖并打包；`_template` 不参与。
- 安装状态只存本机 `idex.extensions.installed`，未记录时按 `defaultEnabled`。
- 「安装」「卸载」只是启停：不下载代码、不增删依赖、不删插件目录；停用后不接贡献点、不 `activate`，后端也不注册。
- 设置值存服务端 `settings.json`，重装后恢复。
- 当前不支持运行时从外部安装插件。

## 贡献点

贡献点写在 `contributes` 里，idex 对应位置按名字取。当前有人认领的：

| 贡献点 | 用在哪 |
| --- | --- |
| `editor.menus` | 编辑器右键菜单 |
| `editor.formatters` | 格式化文档 |
| `editor.completions` | 补全 |
| `editor.hovers` | 悬停提示 |
| `editor.diagnostics` | 诊断 |
| `editor.decorations` | 编辑器行样式、行尾文字、区间标记与 gutter；上下文带光标行，可带 `hover` 插槽（卡片组件由插件提供） |
| `editor.saveHooks` | 保存前改写文本、保存后跑动作 |
| `explorer.menus` | 资源管理器右键菜单 |
| `workspace.symbols` | 全局符号搜索（快速打开 `@`），与语言服务器合并 |
| `editor.languages` | 语言支持：语法着色、语言服务器、格式化选项 |
| `editor.themes` | 编辑器配色 |
| `editor.viewers` | 文件预览器 |
| `ui.fileIcons` | 资源管理器文件与目录图标 |
| `dock.views` | 底部 Dock 视图；组件拿 `wsId` 与 `services` |
| `statusbar.items` | 资源管理器状态栏；`text` / `title` 可给函数，也可给 `component` 插槽自己画 |
| `commands` / `keybindings` | 命令面板与全局快捷键 |

各贡献点的字段见 `extension-api.d.ts` 与 `_template/src/index.js`；候选插件见 `idex/docs/插件路线图.md`。

UI 归属：视图与浮层由插件组件画（`editor.viewers`、`dock.views`、装饰的 `hover`、状态栏的 `component`），宿主只给挂载点、层级、主题变量与 props；菜单、图标、诊断、状态栏 `text` 走数据。宿主不写死插件的业务界面。

## 后端贡献点

扩展可选地放 `backend/index.py`，导出 `extension` 字典：

```python
extension = {
    "id": "demo",
    "apiVersion": 3,
    "contributes": {
        "lsp.servers": {"demo": {...}},                # 语言服务器定义
        "routes.read": {"demo/status": handler},       # GET 路由
        "routes.write": {"demo/action": handler},      # POST 路由
        "preview.converters": {"docx": convert},       # 文件预览转换
        "settings.choices": {"editor.theme": [("x", "X")]},  # 设置下拉的选项
    },
    "activate": activate,                              # 可选，返回清理函数
}
```

- 路由处理函数签名 `(handler, method, query, body)`，返回 `_NOT_HANDLED` 交回宿主。
- 预览转换函数签名 `(root, rel, cache_dir)`，返回转换后的文件路径。
- 后端与前端用同一个扩展 id；前端安装状态会同步给后端，未安装的扩展后端也不注册。
- 后端加载失败会出现在前端扩展面板。

## 设置与激活

- `settings.schema` 声明设置项，设置弹窗自动生成分类；`scope: 'workspace'` 按工作区各存一份。
- `settings.category` 是设置弹窗左侧「扩展」下的分类路径：字符串一层，数组可嵌套任意层，末段是分类名，缺省用扩展名。语言类扩展写 `category: ['语言', 'Java']`。
- 已安装扩展的设置整份同步给后端宿主；后端扩展在 `activate(context)` 里用 `context["settings"]()` 读当前值。
- `settings.server` 把设置分类绑到一个服务器 id，分类自动带五项标准设置：`enabled`、`command`、`args`、`options`、`env`；类型与默认值固定，插件声明同键只改文案。
- 这五项作用于该扩展贡献的所有 `lsp.servers`：停用、替换可执行文件、追加参数、合并 `initializationOptions`、加进程环境变量。编辑器据此关掉已停用服务器的补全与诊断入口。
- `renderer: 'textarea'` 让设置项用多行输入，适合 JSON 与环境变量。
- `activate(context)` 可选，返回的函数在卸载或重载前调用；`context.subscriptions.add(fn)` 登记的清理函数同样会执行。安装清单同步后只有已安装的扩展保持启动。
- 扩展拿到的上下文里有 `settings` 与 `services`（发提示、打开文件、工作区快照、命令互调、事件订阅等），不直接依赖 idex 组件。
- 宿主事件：`workspace.changed`、`editor.active`、`file.opened`、`file.saved`、`file.closed`、`settings.changed`；插件自定义事件用 `ext.<扩展 id>.*`。
- 后端 `activate(context)` 用 `context["push"](事件名, 数据)` 推给页面，前端 `services.backend.on("<扩展 id>:<事件名>", cb)` 订阅。
