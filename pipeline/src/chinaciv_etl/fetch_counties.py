"""Fetch DataV county-level children of the M1 mainland prefectures."""
import json
from concurrent.futures import ThreadPoolExecutor

from .fetch_all import RAW_DIR, download_one
from .manifest import SOURCES_M1, SourceFile
from .provinces_seed import PROVINCES_34


def provincial_features():
    for province in PROVINCES_34:
        if province.is_mainland:
            path = RAW_DIR / "mnr_boundaries" / f"prov_{province.adcode}.json"
            yield from json.loads(path.read_bytes())["features"]


def child_file(code):
    return SourceFile(f"county_boundaries/{code}_full.json",
                      f"https://geo.datav.aliyun.com/areas_v3/bound/{code}_full.json")


def fetch_counties():
    parents = [f["properties"] for f in provincial_features()]
    files = [child_file(p["adcode"]) for p in parents if p["childrenNum"]]
    source = next(s for s in SOURCES_M1 if s.id == "mnr_standard_boundaries")
    with ThreadPoolExecutor(max_workers=6) as pool:
        results = list(pool.map(lambda f: download_one(source, f), files))
    failures = [r for r in results if r["status"] == "failed"]
    if failures:
        raise RuntimeError(f"County downloads failed: {failures}")
    out = RAW_DIR / "county_boundaries/manifest.json"
    out.write_text(json.dumps(results, ensure_ascii=False, indent=2))
    print(f"Verified {len(results)} prefecture boundary files")


if __name__ == "__main__":
    fetch_counties()
