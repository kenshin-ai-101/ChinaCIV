"""
[INPUT]: 依赖 fetch_all 的 sha256_file，依赖系统 curl 下载原件
[OUTPUT]: 对外提供 SEED_ROOT/RAW_ROOT 路径、Original 原件登记、ensure_original() 下载并核验、
          gzip_bytes() 确定性压缩、csv_bytes() 确定性 CSV、emit() 写出或 --check 逐字节比对、load_manifest()
[POS]: p1 包的归档底座，P2 经 root 参数复用（data_seed/p2）。每个来源模块用它把 data_raw/p1 下的原件（大文件不入库）
       变成 data_seed/p1/<来源>/ 下可逐字节重建的种子；manifest.json 记录 URL、下载日期、许可与哈希
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import csv
import gzip
import io
import json
import subprocess
from dataclasses import dataclass
from pathlib import Path

from ..fetch_all import sha256_file

PIPELINE_ROOT = Path(__file__).resolve().parents[3]
SEED_ROOT = PIPELINE_ROOT / "data_seed/p1"
RAW_ROOT = PIPELINE_ROOT / "data_raw/p1"


@dataclass(frozen=True)
class Original:
    """一份原件：下载 URL、data_raw/p1 下的相对路径、期望 SHA-256（None 表示首次登记）。"""
    url: str
    rel_path: str
    sha256: str | None = None
    bytes: int | None = None
    md5: str | None = None

    @property
    def path(self) -> Path:
        return RAW_ROOT / self.rel_path


def ensure_original(orig: Original) -> Path:
    """原件不在本地时下载；哈希与清单不符即报错——上游换了文件，种子不能再声称可复现。"""
    path = orig.path
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix(path.suffix + ".part")
        subprocess.run(["curl", "-sSL", "--fail", "--retry", "3", "-o", str(tmp), orig.url], check=True)
        tmp.replace(path)
    if orig.sha256 and sha256_file(path) != orig.sha256:
        raise ValueError(f"Original changed upstream or corrupt: {path} (expected {orig.sha256})")
    return path


def gzip_bytes(raw: bytes) -> bytes:
    """mtime=0、无文件名的 gzip：同一输入永远得到同一字节。"""
    buf = io.BytesIO()
    with gzip.GzipFile(filename="", mode="wb", fileobj=buf, mtime=0, compresslevel=9) as gz:
        gz.write(raw)
    return buf.getvalue()


def csv_bytes(header: list[str], rows) -> bytes:
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\n")
    w.writerow(header)
    w.writerows(rows)
    return buf.getvalue().encode("utf-8")


def emit(path: Path, payload: bytes, check: bool) -> str:
    """写出种子；check 模式只比对，不一致即报错。返回 SHA-256。"""
    if check:
        if not path.exists() or path.read_bytes() != payload:
            raise ValueError(f"Seed does not rebuild byte-for-byte: {path}")
    else:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(payload)
    import hashlib
    return hashlib.sha256(payload).hexdigest()


def load_manifest(source: str, root: Path = SEED_ROOT) -> dict:
    return json.loads((root / source / "manifest.json").read_bytes())


def write_manifest(source: str, manifest: dict, check: bool, root: Path = SEED_ROOT) -> None:
    payload = (json.dumps(manifest, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
    emit(root / source / "manifest.json", payload, check)


def verify_seed_files(source: str, root: Path = SEED_ROOT) -> dict:
    """构建前核对种子文件哈希与清单一致，返回清单。root 为阶段种子根（data_seed/p1 或 data_seed/p2）。"""
    manifest = load_manifest(source, root)
    for name, digest in manifest["seed_files"].items():
        if sha256_file(root / source / name) != digest:
            raise ValueError(f"Seed checksum mismatch: {source}/{name}")
    return manifest
