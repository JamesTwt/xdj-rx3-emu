#!/usr/bin/env python3
"""Copies playlists from a rekordbox XML export (File > Export Collection in xml format) into a folder the emulator
can insert as a USB drive. The collection is only read. Cue points and beat grids are not carried over.

  python rekordbox-to-usb.py collection.xml "Documents/XDJ-RX3 Emulator/USB1" [playlist name ...]
"""
import os, re, shutil, sys, xml.etree.ElementTree as ET
from urllib.parse import unquote, urlparse


def clean(name):
    return re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", name).strip(" .") or "_"


def local_path(location):
    path = unquote(urlparse(location).path)
    return path[1:] if re.match(r"/[A-Za-z]:", path) else path


def playlists(node, parents=()):
    for child in node.findall("NODE"):
        here = parents + (clean(child.get("Name", "")),)
        if child.get("Type") == "0":
            yield from playlists(child, here)
        else:
            yield here, child


def export(xml_file, out, wanted=()):
    root = ET.parse(xml_file).getroot()
    tracks = {}
    for t in root.find("COLLECTION").findall("TRACK"):
        path = local_path(t.get("Location", ""))
        tracks[("id", t.get("TrackID"))] = tracks[("loc", t.get("Location"))] = path
    copied, missing = 0, []
    for names, node in playlists(root.find("PLAYLISTS/NODE")):
        if wanted and names[-1] not in {clean(w) for w in wanted}:
            continue
        kind = "id" if node.get("KeyType", "0") == "0" else "loc"
        for i, entry in enumerate(node.findall("TRACK"), 1):
            src = tracks.get((kind, entry.get("Key")))
            if not src or not os.path.isfile(src):
                missing.append(src or entry.get("Key"))
                continue
            folder = os.path.join(out, *names)
            os.makedirs(folder, exist_ok=True)
            dst = os.path.join(folder, f"{i:03d} {os.path.basename(src)}")
            if not os.path.exists(dst):
                shutil.copy2(src, dst)      # a copy, not a link: nothing here can touch the original
            copied += 1
    return copied, missing


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    n, missing = export(sys.argv[1], sys.argv[2], sys.argv[3:])
    print(f"{n} tracks ready, {len(missing)} not found")
    for m in missing:
        print("  missing:", m)
