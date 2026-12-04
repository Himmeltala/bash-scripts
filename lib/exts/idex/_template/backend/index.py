# @Author: Himmeltala
# @Date: 2026-12-05 03:00:00
# @LastEditors: Himmeltala
# @LastEditTime: 2026-12-05 03:00:00
# @FilePath: \lib\exts\idex\_template\backend\index.py
# @Description: 扩展后端骨架：语言服务器、路由、预览转换与激活钩子。


def demo(handler, method, query, body):
    return {"ok": True, "extension": "template"}


extension = {
    "id": "template",
    "apiVersion": 2,
    "contributes": {
        # 语言服务器定义，键是服务器 id。
        "lsp.servers": {},
        # GET 路由与 POST 路由，键是完整接口名。
        "routes.read": {"template/demo": demo},
        "routes.write": {},
        # 扩展名 → 预览转换函数，职责是生成可直接下发的文件并返回路径。
        "preview.converters": {},
        # 设置下拉的选项：键是设置键，值是 (值, 标题)。
        "settings.choices": {},
    },
}


def activate(context):
    context["log"]("模板扩展后端已加载")
    # 前端设置同步后可用 context["settings"]() 读当前值。
    return lambda: None
