# 资源管理器动作

在资源管理器右键菜单里加两条常用动作，走 `explorer.menus` 贡献点。

- **在此打开终端**（目录）/ **在所在目录打开终端**（文件）：经 `services.terminal.open` 在指定目录新开一个终端，并展开 Dock 的终端面板。目录是工作副本相对路径，宿主只接受落在工作副本里的目录。
- **复制相对路径**：多选时一行一条，按 `selected` 顺序复制；没有多选就复制当前节点。局域网 http 下没有 `navigator.clipboard`，自动退回 `execCommand('copy')`。

`when` 拿到的上下文有 `wsId`、`path`、`name`、`isDir` 与 `selected`。扩展声明了 `clipboard` 权限。
