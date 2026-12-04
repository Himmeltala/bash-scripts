# 文件图标

资源管理器的文件图标：按整个文件名或扩展名映射 MDI 图标与颜色。

## 贡献点

`ui.fileIcons`：每项是 `{ names, extensions, default }`。

- `names`：按完整文件名匹配，优先于扩展名。
- `extensions`：扩展名到 `{ icon, color }` 的映射，`color` 可留空。
- `default`：都没匹配时用。

多个扩展同时提供时后注册的覆盖同名项；都没给时回落到共享库的图标表。

## 权限

无。
