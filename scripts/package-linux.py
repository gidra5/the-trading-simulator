"""Make the Debian package from the tested portable Linux game.

Build as a normal user. dpkg writes the package ownership metadata without
installing anything or creating a root-owned sandbox helper on the build host.
"""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from zipfile import ZipFile

archive, metadata, destination = map(Path, sys.argv[1:])
version = json.loads((metadata / "package.json").read_text())["version"].replace("-rc.", "~rc")
with tempfile.TemporaryDirectory() as work:
    root = Path(work)
    app = root / "opt/capital-city"
    with ZipFile(archive) as source:
        for info in source.infolist():
            file = Path(source.extract(info, app))
            if info.external_attr >> 16 & 0o111:
                file.chmod(0o755)
    (app / "chrome-sandbox").chmod(0o4755)
    shortcuts = root / "usr/share/applications"
    icons = root / "usr/share/icons/hicolor/256x256/apps"
    shortcuts.mkdir(parents=True)
    icons.mkdir(parents=True)
    shutil.copyfile(metadata / "capital-city.desktop", shortcuts / "capital-city.desktop")
    shutil.copyfile(metadata / "icon.png", icons / "capital-city.png")
    (root / "DEBIAN").mkdir()
    (root / "DEBIAN/control").write_text(f"""Package: capital-city
Version: {version}
Architecture: amd64
Section: games
Priority: optional
Maintainer: Capital City Developers <capital-city@localhost>
Depends: libgtk-3-0, libnss3, libasound2, libgbm1, libxkbcommon0, libxss1, libdrm2, libxshmfence1
Description: Single-player city building and economic simulation
 Start with a newsstand job and choose a career in an American metropolis.
 Includes the offline game, local saves, nine careers and one shared city.
""")
    subprocess.run(["dpkg-deb", "--build", "--root-owner-group", "-Zgzip", "-z2", root, destination], check=True)
