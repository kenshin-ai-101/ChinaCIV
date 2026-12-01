"""
[INPUT]: 依赖 p1 各来源模块的 render_seed()，依赖 data_seed/p1/<来源>/manifest.json 的原件登记（URL、日期、许可、哈希）
[OUTPUT]: 命令行 `python -m chinaciv_etl.seed_p1 [--check] [来源 ...]`；对外提供 SEEDERS、run()
[POS]: P1 种子生成器入口，与 seed_census7/seed_census6 并列。默认写出种子并回填清单 seed_files 哈希；
       --check 从原件重算全部种子并逐字节比对，任何差异即失败
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import argparse

from .p1 import climate, mines, pm25, power, rail, seismic, typhoon
from .p1.archive import load_manifest, write_manifest

SEEDERS = {m.SOURCE: m for m in (climate, pm25, seismic, typhoon, power, mines, rail,)}


def run(sources: list[str], check: bool) -> None:
    for name in sources:
        manifest = load_manifest(name)
        digests = SEEDERS[name].render_seed(manifest, check)
        if check:
            if digests != manifest["seed_files"]:
                raise ValueError(f"{name}: seed hashes differ from manifest")
        else:
            manifest["seed_files"] = dict(sorted(digests.items()))
        write_manifest(name, manifest, check)
        print(f"[seed_p1] {name}: {'verified' if check else 'written'} {len(digests)} files")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="从原件重建并逐字节比对，不写文件")
    parser.add_argument("sources", nargs="*", help=f"默认全部：{' '.join(SEEDERS)}")
    args = parser.parse_args()
    unknown = set(args.sources) - set(SEEDERS)
    if unknown:
        parser.error(f"unknown sources: {sorted(unknown)}")
    run(args.sources or list(SEEDERS), args.check)


if __name__ == "__main__":
    main()
