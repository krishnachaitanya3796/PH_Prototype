#!/usr/bin/env python3
"""Expand temporary CR-PROT-010 source manifests into their exact repository paths."""
from pathlib import Path
import gzip
import json

sync_dir = Path(".sync")
manifests = sorted(sync_dir.glob("*.json.gz"))
if not manifests:
    raise SystemExit("No CR-PROT-010 sync manifests found")

written = []
for manifest in manifests:
    records = json.loads(gzip.decompress(manifest.read_bytes()).decode("utf-8"))
    for record in records:
        relative = Path(record["path"])
        if relative.is_absolute() or ".." in relative.parts:
            raise ValueError(f"Unsafe target path: {relative}")
        target = Path(".") / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        with target.open("w", encoding="utf-8", newline="") as handle:
            handle.write(record["content"])
        written.append(str(relative))
    manifest.unlink()

print(f"Restored {len(written)} source files:")
for path in written:
    print(path)
