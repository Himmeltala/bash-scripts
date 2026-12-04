#!/usr/bin/env python3
# @Author: Himmeltala
# @Date: 2026-12-05 01:00:00
# @LastEditors: Himmeltala
# @LastEditTime: 2026-12-05 01:10:00
# @FilePath: \idex\src\idex\web\extension_host.py
# @Description: 扩展的后端宿主：收编各扩展 backend/index.py 的贡献点，按安装状态启停。

import importlib.util
import sys
import traceback
from pathlib import Path

# 后端扩展接口版本，与前端保持同一套编号。
BACKEND_API = 2


def _log(text):
    print("[extensions] %s" % text, flush=True)


class BackendHost:
    """扫描 lib/exts/idex/*-ext/backend/index.py，把贡献点登记到对应注册表。"""

    def __init__(self, root=None):
        self.root = Path(root) if root else Path(__file__).resolve().parents[4]
        self.extensions = []
        self.errors = []
        self.read_routes = {}
        self.write_routes = {}
        self.enabled = None
        self._records = []
        self._disposers = {}

    def load(self):
        base = self.root / "lib" / "exts" / "idex"
        if base.is_dir():
            for folder in sorted(base.glob("*-ext")):
                entry = folder / "backend" / "index.py"
                if not entry.is_file():
                    continue
                try:
                    self._load_one(folder, entry)
                except Exception as exc:
                    self.errors.append({"id": folder.name, "message": str(exc)})
                    traceback.print_exc()
        self._apply()
        return self

    def _module_name(self, folder):
        slug = "".join(ch if ch.isalnum() else "_" for ch in folder.name)
        return "idex_ext_%s" % slug

    def _load_one(self, folder, entry):
        name = self._module_name(folder)
        spec = importlib.util.spec_from_file_location(name, entry)
        if spec is None or spec.loader is None:
            raise RuntimeError("加载不了 %s" % entry)
        module = importlib.util.module_from_spec(spec)
        sys.modules[name] = module
        spec.loader.exec_module(module)
        extension = getattr(module, "extension", None)
        if not isinstance(extension, dict):
            raise RuntimeError("没有导出 extension 字典")
        extension_id = extension.get("id")
        if not isinstance(extension_id, str) or not extension_id:
            raise RuntimeError("extension 缺少 id")
        version = extension.get("apiVersion")
        if isinstance(version, int) and version > BACKEND_API:
            raise RuntimeError("接口版本 %s 高于宿主 %s" % (version, BACKEND_API))
        if any(record["id"] == extension_id for record in self._records):
            raise RuntimeError("扩展 id 重复：%s" % extension_id)
        contributes = extension.get("contributes") or {}
        if not isinstance(contributes, dict):
            raise RuntimeError("contributes 必须是字典")

        self._records.append(
            {
                "id": extension_id,
                "apiVersion": version,
                "contributes": contributes,
                "activate": extension.get("activate"),
            }
        )
        self.extensions.append(
            {
                "id": extension_id,
                "apiVersion": version,
                "contributes": sorted(contributes.keys()),
            }
        )

    def _is_enabled(self, extension_id):
        return self.enabled is None or extension_id in self.enabled

    def _apply(self):
        from lsp.servers import SERVERS, register_servers

        SERVERS.clear()
        self.read_routes.clear()
        self.write_routes.clear()
        for record in self._records:
            extension_id = record["id"]
            active = self._is_enabled(extension_id)
            if not active:
                self._deactivate(extension_id)
                continue
            contributes = record["contributes"]
            servers = contributes.get("lsp.servers")
            if isinstance(servers, dict):
                register_servers(servers)
            self._register_routes(extension_id, self.read_routes, contributes.get("routes.read"))
            self._register_routes(extension_id, self.write_routes, contributes.get("routes.write"))
            self._activate(record)

    def _register_routes(self, extension_id, target, routes):
        if not isinstance(routes, dict):
            return
        for route, handler in routes.items():
            if not isinstance(route, str) or not route or not callable(handler):
                continue
            if route in target:
                _log("扩展 %s 的路由 %s 重复，已跳过" % (extension_id, route))
                continue
            target[route] = handler

    def _activate(self, record):
        extension_id = record["id"]
        if extension_id in self._disposers:
            return
        activate = record.get("activate")
        if not callable(activate):
            return
        dispose = activate({"id": extension_id, "log": _log})
        if callable(dispose):
            self._disposers[extension_id] = dispose

    def _deactivate(self, extension_id):
        dispose = self._disposers.pop(extension_id, None)
        if callable(dispose):
            dispose()

    def set_enabled(self, ids):
        """前端把安装清单同步过来；None 表示不限制。"""
        self.enabled = None if ids is None else {item for item in ids if isinstance(item, str)}
        self._apply()
        return self.status()

    def status(self):
        return {
            "host": BACKEND_API,
            "enabled": None if self.enabled is None else sorted(self.enabled),
            "extensions": self.extensions,
            "errors": self.errors,
        }
