"""Bundle the production game with the pinned Electron runtime. No global installation."""
from base64 import b64encode
from hashlib import sha256
from pathlib import Path
import os
import re
from urllib.request import urlretrieve
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
OUT = ROOT / "release"
CACHE = Path(os.getenv("CAPITAL_RUNTIME", Path.home() / ".cache/capital-city"))
VERSION = "45.8.2"
RUNTIMES = {
    "linux": "fac4e412c83c71d4fe78c098aba46486db84e76e7511bce28dfe914ee2c737a3",
    "win32": "995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3",
}


def offline_game():
    html = (DIST / "index.html").read_text()
    script, = (DIST / "assets").glob("*.js")
    style, = (DIST / "assets").glob("*.css")
    code = script.read_text().replace("</script", r"<\/script")
    html = re.sub(r'<script type="module"[^>]+></script>', lambda _: f'<script type="module">{code}</script>', html)
    html = re.sub(r'<link rel="stylesheet"[^>]+>', lambda _: f"<style>{style.read_text()}</style>", html)
    for asset in ("first-shift.webp", "capital-city.webp"):
        data = b64encode((DIST / asset).read_bytes()).decode()
        html = html.replace(f"/{asset}", f"data:image/webp;base64,{data}")
    icon = b64encode((DIST / "mark.svg").read_bytes()).decode()
    html = html.replace('href="/mark.svg"', f'href="data:image/svg+xml;base64,{icon}"')
    notices = (DIST / "NOTICES.md").read_text() + "\n" + (ROOT / "LICENSE").read_text()
    return html.replace("</body>", "<!--\n" + notices.replace("-->", "-- >") + "\n-->\n</body>")


def bundle(platform, digest):
    name = f"electron-v{VERSION}-{platform}-x64.zip"
    runtime = CACHE / name
    if not runtime.exists():
        urlretrieve(f"https://github.com/electron/electron/releases/download/v{VERSION}/{name}", runtime)
    if sha256(runtime.read_bytes()).hexdigest() != digest:
        raise ValueError(f"Unexpected runtime checksum for {runtime}")
    binary = "electron.exe" if platform == "win32" else "electron"
    title = "Capital City.exe" if platform == "win32" else "capital-city-bin"
    output = OUT / f"capital-city-{platform}-x64.zip"
    with ZipFile(runtime) as src, ZipFile(output, "w", ZIP_DEFLATED, compresslevel=2) as dst:
        for info in src.infolist():
            if info.filename == "resources/default_app.asar":
                continue
            data = src.read(info)
            if info.filename == binary:
                info.filename = title
            dst.writestr(info, data, compresslevel=2)
        if platform == "linux":
            dst.write(ROOT / "desktop/launch-linux.sh", "capital-city")
        for file in ("main.cjs", "package.json", "icon.png"):
            dst.write(ROOT / "desktop" / file, "resources/app/" + file)
        dst.write(OUT / "Capital City.html", "resources/app/index.html")
        dst.write(DIST / "NOTICES.md", "GAME-NOTICES.md")
        dst.write(ROOT / "LICENSE", "GAME-LICENSE.txt")
        dst.write(ROOT / "desktop" / "START-HERE.txt", "START-HERE.txt")
    print(output)


if __name__ == "__main__":
    CACHE.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(exist_ok=True)
    (OUT / "Capital City.html").write_text(offline_game())
    for target, checksum in RUNTIMES.items():
        bundle(target, checksum)
