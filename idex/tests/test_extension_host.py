#!/usr/bin/env python3
# @Author: Himmeltala
# @Date: 2026-12-05 01:20:00
# @LastEditors: Himmeltala
# @LastEditTime: 2026-12-05 01:20:00
# @FilePath: \idex\tests\test_extension_host.py
# @Description: 后端扩展宿主：收编语言服务器与路由，按安装状态启停。

import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE.parent / "src" / "idex" / "web"
sys.path.insert(0, str(WEB))

from extension_host import BackendHost


def write_extension(root, name, body):
    folder = Path(root) / "lib" / "exts" / "idex" / f"{name}-ext" / "backend"
    folder.mkdir(parents=True)
    (folder / "index.py").write_text(body, "utf-8")


BODY = '''
def ping(handler, method, query, body):
    return {"pong": True}

extension = {
    "id": "demo",
    "apiVersion": 2,
    "contributes": {
        "lsp.servers": {
            "demo": {
                "title": "Demo",
                "language": "demo",
                "command": ("demo-ls", "--stdio"),
                "suffixes": (".demo",),
                "capabilities": {"completion": True, "formatting": False},
            }
        },
        "routes.read": {"demo/ping": ping},
    },
}
'''


class ExtensionHostTest(unittest.TestCase):
    def test_loads_backend_contributions(self):
        from lsp.servers import SERVERS

        with tempfile.TemporaryDirectory() as tmp:
            write_extension(tmp, "demo", BODY)
            host = BackendHost(tmp).load()
            self.assertEqual([item["id"] for item in host.extensions], ["demo"])
            self.assertIn("demo", SERVERS)
            self.assertIn("demo/ping", host.read_routes)
            self.assertEqual(host.errors, [])

            host.set_enabled([])
            self.assertNotIn("demo", SERVERS)
            self.assertEqual(host.read_routes, {})

            host.set_enabled(["demo"])
            self.assertIn("demo", SERVERS)

            # 语言插件自己的“启用服务器”开关停掉时，服务器不登记。
            host.set_disabled_servers(["demo"])
            self.assertNotIn("demo", SERVERS)
            host.set_disabled_servers([])
            self.assertIn("demo", SERVERS)

    def test_bad_extension_reports_error(self):
        with tempfile.TemporaryDirectory() as tmp:
            write_extension(tmp, "broken", "raise RuntimeError('boom')\n")
            host = BackendHost(tmp).load()
            self.assertEqual(host.extensions, [])
            self.assertEqual(host.errors[0]["id"], "broken-ext")


if __name__ == "__main__":
    unittest.main()
