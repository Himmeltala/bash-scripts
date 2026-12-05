# 文件图标

资源管理器的文件与目录图标：按整个文件名、扩展名或目录状态映射 MDI 图标与颜色。

## 贡献点

`ui.fileIcons`：每项是 `{ names, extensions, folders, default, resolve }`。

- `names`：按完整文件名匹配，优先于扩展名；目录同名时也先查这里。
- `extensions`：扩展名到 `{ icon, color }` 的映射，`color` 可留空。
- `folders`：目录图标，按 `open` / `closed` 各给一个；不写就回落内置文件夹图标。
- `default`：都没匹配时用。
- `resolve(name, state)`：要给目录分展开状态之外的逻辑时用，`state` 是 `{ dir, open }`；返空时回落到上面几张表。

多个扩展同时提供时后注册的覆盖同名项；都没给时回落到共享库的图标表。

## 权限

无。
