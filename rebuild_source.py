#!/usr/bin/env python3
"""Rebuild the recovered Covorro prototype HTML from the checked-in gzip bundle."""
from pathlib import Path
import base64, gzip, hashlib

root = Path(__file__).resolve().parent
parts = [root / "source" / f"app.bin.b64.part{i}" for i in (1, 2, 3)]
encoded = "".join(p.read_text(encoding="ascii").strip() for p in parts)
compressed = base64.b64decode(encoded, validate=True)
html = gzip.decompress(compressed)
out = root / "index.html"
out.write_bytes(html)
print(f"Created {out} ({len(html)} bytes)")
print("SHA-256:", hashlib.sha256(html).hexdigest())
