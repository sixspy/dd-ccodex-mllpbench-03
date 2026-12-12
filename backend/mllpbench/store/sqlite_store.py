"""SQLite 访问。"""

from __future__ import annotations

import sqlite3
import threading
from pathlib import Path
from typing import Any


class SqliteStore:
    def __init__(self, db_path: Path) -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._conn: sqlite3.Connection | None = None
        # 多门诊通道并发写同一库时串行化，避免 database is locked
        # 与双投竞态（切口 mllpbench-03 争用场景）
        self._write_lock = threading.RLock()

    def connect(self) -> sqlite3.Connection:
        if self._conn is None:
            self._conn = sqlite3.connect(
                str(self.db_path),
                check_same_thread=False,
                timeout=30.0,
            )
            self._conn.row_factory = sqlite3.Row
            # 写串行后仍保留 busy_timeout 作为文件锁兜底
            self._conn.execute("PRAGMA busy_timeout = 30000")
        return self._conn

    def execute(self, sql: str, params: tuple[Any, ...] = ()) -> sqlite3.Cursor:
        with self._write_lock:
            cur = self.connect().execute(sql, params)
            self.connect().commit()
            return cur

    def fetchone(self, sql: str, params: tuple[Any, ...] = ()) -> dict | None:
        with self._write_lock:
            row = self.connect().execute(sql, params).fetchone()
            return dict(row) if row else None

    def fetchall(self, sql: str, params: tuple[Any, ...] = ()) -> list[dict]:
        with self._write_lock:
            rows = self.connect().execute(sql, params).fetchall()
            return [dict(r) for r in rows]

    def close(self) -> None:
        if self._conn is not None:
            self._conn.close()
            self._conn = None