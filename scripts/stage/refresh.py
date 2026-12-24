"""Refresh Chalk from a matching Stage web build without modifying Stage."""
import importlib.util
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

sys.dont_write_bytecode = True
stage = Path(sys.argv[1] if len(sys.argv) > 1 else "../presentation-tool").resolve()
engine = stage / ".stage/distribution/engine_bg.wasm"
sources = [*(stage / "bevy/src").rglob("*.rs"), stage / "bevy/Cargo.lock", stage / "bevy/Cargo.toml"]
if not engine.exists() or any(p.stat().st_mtime_ns > engine.stat().st_mtime_ns for p in sources):
    sys.exit("Build the latest Stage browser engine first with ./stage export decks/inertia --web")
spec = importlib.util.spec_from_file_location("stage_web", stage / "tools/web.py")
web = importlib.util.module_from_spec(spec)
spec.loader.exec_module(web)

def run(script, *args):
    subprocess.run(["node", f"scripts/stage/{script}.mjs", *args], check=True)

with TemporaryDirectory(prefix="chalk-stage-") as scratch:
    web.CACHE = Path(scratch)
    for name in ("inertia", "circular", "kinematics", "calculus", "calculus_forge", "lensing"):
        out = web.CACHE / name
        out.mkdir()
        web.publish(stage / "decks" / name, out, False)
    run("sync", stage)
    run("pack-player")
    run("library", stage, web.CACHE)
    run("check", stage)
