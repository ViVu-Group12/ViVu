"""Fingerprint the actual app, tests and configuration; never read local secrets."""
from pathlib import Path
from hashlib import sha256

root = Path(__file__).resolve().parents[1]
paths = set()
for folder in ("apps", "tests", "tools", ".github/workflows"):
    for path in (root / folder).rglob("*"):
        if path.is_file() and not {"node_modules", "dist", "__pycache__"}.intersection(path.parts) and path.suffix != ".tsbuildinfo":
            paths.add(path)
for name in ("package.json", "package-lock.json", "playwright.config.ts", "docker-compose.yml", ".env.example"):
    paths.add(root / name)
digest = sha256()
for path in sorted(paths, key=lambda p: p.relative_to(root).as_posix()):
    digest.update(path.relative_to(root).as_posix().encode())
    digest.update(b"\0")
    digest.update(sha256(path.read_bytes()).digest())
print(digest.hexdigest())
