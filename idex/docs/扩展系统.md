# 扩展系统

idex 的扩展随构建接入，运行时按本机安装状态启停。扩展代码放在仓库的 `lib/exts/idex/<名称>-ext/`，接口说明见那里的 `extension-api.d.ts`。

## 前端结构

```
idex/web/src/features/extensions/
  index.js            自动收编扩展，导出 extensionState / extensionHost / editorHost / extensionCommands
  lib/host.js         通用宿主：贡献点登记、安装清单、activate 生命周期
  lib/editor.js       编辑器适配：菜单、格式化器、补全/悬停/诊断
  lib/commands.js     命令面板与快捷键
  lib/services.js     扩展可用的 idex 能力
  lib/validate.js     扩展声明校验
  lib/extensionSettings.js 设置项校验、展平、作用域与改名迁移
  lib/extensionValues.js  扩展读取自己设置的入口
  lib/scope.js        当前工作区
  components/         扩展面板与命令面板
```

## 加载

- `import.meta.glob` 非 eager 逐个加载；`main.js` 等扩展就绪后再挂载界面，语言与配色打开文件即生效。
- 校验失败的贡献项、缺 `README.md`、版本不匹配都会列进扩展面板。
- `apiVersion` 高于宿主的不接入。

## 后端宿主

- 位置：`idex/src/idex/web/extension_host.py`；扫描 `lib/exts/idex/*-ext/backend/index.py`。
- 贡献点：`lsp.servers`、`routes.read`、`routes.write`；可选 `activate`。
- 启动时先于 LSP 管理器加载；前端安装状态经 `POST /extensions/enabled` 同步，后端按同一清单启停。
- 加载失败写进 `GET /extensions` 的 errors，前端扩展面板一并展示。

## 安装与生命周期

- 安装状态存 `idex.extensions.installed`：`true` 安装、`false` 卸载、未记录按 `defaultEnabled`。
- `App.vue` 把安装清单同步给宿主：安装即 `activate`，卸载即清理。
- 版本记在 `idex.extensions.versions`，变化时面板标「已更新」。

## 贡献点

| 贡献点 | 使用方 |
| --- | --- |
| `editor.menus` | `browse` 编辑器右键菜单，支持 `hint`、`children` 子菜单、`order` |
| `editor.formatters` | 格式化文档，先于语言服务器 |
| `editor.completions` | 补全，先于语言服务器 |
| `editor.hovers` | 悬停，先于语言服务器 |
| `editor.diagnostics` | 诊断，与语言服务器结果合并 |
| `editor.languages` | 语言支持：扩展名分派、语法着色、语言服务器 |
| `editor.themes` | 编辑器配色，设置里的下拉同步追加 |
| `editor.viewers` | 文件预览器，资源管理器与源码切换共用 |
| `ui.fileIcons` | 资源管理器文件图标，未命中回落共享库 |
| `dock.views` | Dock 视图，形状同 `DOCK_VIEWS` |
| `statusbar.items` | 资源管理器底部状态栏 |
| `commands` / `keybindings` | 命令面板（`Ctrl+Shift+P`）与全局快捷键 |

新增使用方按 `extensionHost.point('<贡献点>', extensions.installed)` 取值；新增贡献点先在 `lib/validate.js` 登记形状。

## 设置

- `settings.group` / `settings.icon` 决定设置弹窗里的分类；一个扩展一个分类，排在系统分类后。
- 值存本机 `idex.extensions.settings`，键为 `extension.<扩展 id>.<key>`；`scope: 'workspace'` 追加 `@<工作区>`。
- 读回时按类型、范围、枚举校验，`aliases` 支持改名迁移。

## 文档

- 扩展文档以扩展目录的 `README.md` 为准，扩展面板「文档」直接渲染。
- 本文与 `工程目录约定.md` 一起维护；改扩展接口或贡献点时要同步更新 `extension-api.d.ts`、`lib/exts/idex/README.md` 与本文。
