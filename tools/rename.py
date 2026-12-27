#!/usr/bin/env python3
"""Gives the Windows program its own name, so it installs beside the original: python tools/rename.py "My Deck" """
import re, sys, uuid
from pathlib import Path

name = sys.argv[1].strip() if len(sys.argv) == 2 else ""
if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 -]{1,39}", name):
    sys.exit("name: 2 to 40 letters, digits, spaces or hyphens")
slug = "-".join(name.split())
swaps = [(b"XDJ-RX3 Emulator", name.encode()), (b"XDJ-RX3-Emulator", slug.encode()),
         (b"xdj-rx3-emulator", slug.lower().encode()),
         # its own identity for Windows, the same every time for the same name
         (b"6D1F0C1B-6B1E-4B7C-9A53-0F2B7B9D51A3", str(uuid.uuid5(uuid.NAMESPACE_DNS, slug.lower())).upper().encode())]
root = Path(__file__).resolve().parent.parent
for rel in ("installer.iss", "build.ps1", "app.cs", "pc-drives.ps1", "start.html", "before-en.txt", "before-it.txt"):
    path = root / "windows" / rel
    data = path.read_bytes()
    for old, new in swaps:
        data = data.replace(old, new)
    path.write_bytes(data)
print(f"renamed to {name}")
