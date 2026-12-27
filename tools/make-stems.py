#!/usr/bin/env python3
"""Makes a vocals-only and an instrumental copy of each track, with Demucs (pip install demucs).

  python make-stems.py <file or folder> <output folder>
"""
import os, shutil, subprocess, sys, tempfile

AUDIO = (".mp3", ".wav", ".flac", ".m4a", ".aac", ".aif", ".aiff")


def main(source, out):
    if os.path.isfile(source):
        files = [source]
    else:
        files = sorted(os.path.join(b, f) for b, _, fs in os.walk(source) for f in fs if f.lower().endswith(AUDIO))
    for path in files:
        rel = os.path.basename(path) if os.path.isfile(source) else os.path.relpath(path, source)
        base = os.path.join(out, os.path.splitext(rel)[0])
        targets = {"vocals.wav": base + " (Vocals).wav", "no_vocals.wav": base + " (Instrumental).wav"}
        if all(os.path.exists(t) for t in targets.values()):
            continue
        with tempfile.TemporaryDirectory() as tmp:
            subprocess.run([sys.executable, "-m", "demucs", "--two-stems=vocals", "-n", "htdemucs",
                            "--filename", "{stem}.{ext}", "-o", tmp, path], check=True)
            os.makedirs(os.path.dirname(base) or ".", exist_ok=True)
            for stem, target in targets.items():
                shutil.move(os.path.join(tmp, "htdemucs", stem), target)
        print("done:", rel)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
