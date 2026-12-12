"""pytest 夹具。"""

from __future__ import annotations

import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[1]
os.environ["MLLPBENCH_DB"] = str(ROOT / "data" / "test_mllpbench.sqlite")
os.environ["MLLPBENCH_FIXTURES"] = str(ROOT / "fixtures")
os.environ["PYTHONPATH"] = str(ROOT / "backend")

from mllpbench.app import app  # noqa: E402


@pytest.fixture()
def client(tmp_path, monkeypatch):
    db_file = tmp_path / "test.sqlite"
    fixtures_dir = ROOT / "fixtures"
    monkeypatch.setenv("MLLPBENCH_DB", str(db_file))
    monkeypatch.setenv("MLLPBENCH_FIXTURES", str(fixtures_dir))
    from mllpbench.api import deps
    from mllpbench import settings

    # app 与 deps 在导入期已固化默认路径（from-import 绑定），
    # 必须同时重绑两个模块的名字并清缓存，才能让每个测试拿到独立临时库
    monkeypatch.setattr(settings, "MLLPBENCH_DB", db_file)
    monkeypatch.setattr(settings, "MLLPBENCH_FIXTURES", fixtures_dir)
    monkeypatch.setattr(deps, "MLLPBENCH_DB", db_file)
    monkeypatch.setattr(deps, "MLLPBENCH_FIXTURES", fixtures_dir)
    deps.get_store.cache_clear()
    with TestClient(app) as c:
        yield c
    deps.get_store.cache_clear()