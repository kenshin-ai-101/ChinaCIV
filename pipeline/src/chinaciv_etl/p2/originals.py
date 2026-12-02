"""
[INPUT]: 依赖 p1.archive 的 PIPELINE_ROOT 约定与 fetch_all.sha256_file，依赖系统 curl
[OUTPUT]: 对外提供 SEED_ROOT（data_seed/p2）、original(source, manifest, key) 核验后返回原件路径、
          register() 首次登记原件（下载、记 URL/UTC 时间/字节/哈希）；命令行
          `python -m chinaciv_etl.p2.originals 来源 键 URL 文件名`
[POS]: p2 包的原件底座。P2 的原件都是官方统计网页、年鉴 xls 与维基 API 响应，体积小，全部原样入库
       data_seed/p2/<来源>/originals/；种子只从入库原件重建，--check 不依赖网络。
       登记前须先查目标站 robots.txt：对 Claude 禁止的站点一律不抓（citypopulation.de 即因此未用）
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import datetime as dt
import subprocess
import sys
from pathlib import Path

from ..fetch_all import sha256_file
from ..p1.archive import PIPELINE_ROOT, load_manifest, write_manifest

SEED_ROOT = PIPELINE_ROOT / "data_seed/p2"
USER_AGENT = "ChinaCIV-ETL/0.1 (offline research build; one-time archival fetch)"


def original(source: str, manifest: dict, key: str) -> Path:
    """入库原件须存在且哈希与清单一致，否则种子不能声称可复现。"""
    entry = manifest["originals"][key]
    path = SEED_ROOT / source / entry["file"]
    if not path.exists() or sha256_file(path) != entry["sha256"]:
        raise ValueError(f"Archived original missing or changed: {source}/{entry['file']}")
    return path


def register(source: str, key: str, url: str, file: str) -> dict:
    path = SEED_ROOT / source / file
    path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["curl", "-sSL", "--fail", "--retry", "3", "-m", "60", "-A", USER_AGENT, "-o", str(path), url],
                   check=True)
    manifest_path = SEED_ROOT / source / "manifest.json"
    manifest = load_manifest(source, SEED_ROOT) if manifest_path.exists() else {"originals": {}, "seed_files": {}}
    manifest["originals"][key] = {
        "url": url, "file": file, "bytes": path.stat().st_size, "sha256": sha256_file(path),
        "retrieved_utc": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
    manifest["originals"] = dict(sorted(manifest["originals"].items()))
    write_manifest(source, manifest, False, SEED_ROOT)
    return manifest["originals"][key]


if __name__ == "__main__":
    print(register(*sys.argv[1:5]))
