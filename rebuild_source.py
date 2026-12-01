#!/usr/bin/env python3
"""Rebuild the repaired Covorro prototype HTML from its checked-in gzip bundle."""
from pathlib import Path
import base64, gzip, hashlib

root = Path(__file__).resolve().parent
parts = [root / "source" / f"fixed-app.bin.b64.part{i}" for i in (1, 2, 3, 4)]
encoded = "".join(p.read_text(encoding="ascii").strip() for p in parts)
compressed = base64.b64decode(encoded, validate=True)
html = gzip.decompress(compressed)
expected = "a89238551cba1592badbc07bd171767e28a3e66d3e1ee7a02243c5d8ed77686d"
actual = hashlib.sha256(html).hexdigest()
if actual != expected:
    raise SystemExit(f"Source integrity check failed: {actual}")
out = root / "index.html"
out.write_bytes(html)
print(f"Created {out} ({len(html)} bytes)")
print("SHA-256:", actual)
