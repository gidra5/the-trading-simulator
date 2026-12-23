"""Check the deliverables together and publish checksums only after every check passes."""
from hashlib import file_digest
import json
from pathlib import Path
import subprocess
import tarfile
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "release"
DESKTOP = ROOT / "desktop"
html = OUT / "Capital City.html"
linux = OUT / "capital-city-linux-x64.zip"
windows = OUT / "capital-city-win32-x64.zip"
debian = OUT / "capital-city-amd64.deb"
example = OUT / "Riverside.json"
app = html.read_bytes()
for url in (b'src="/', b'href="/', b'/first-shift.png', b'/capital-city.png'):
    assert url not in app, f"Unbundled reference in offline game: {url!r}"
assert json.loads((DESKTOP / "package.json").read_text())["version"] == json.loads((ROOT / "package.json").read_text())["version"]
for path in (linux, windows):
    with ZipFile(path) as archive:
        assert archive.testzip() is None
        assert archive.read("resources/app/index.html") == app
        assert archive.read("START-HERE.txt") == (DESKTOP / "START-HERE.txt").read_bytes()
        for name in ("package.json", "main.cjs", "icon.png"):
            assert archive.read("resources/app/" + name) == (DESKTOP / name).read_bytes()
        if path == linux:
            assert archive.read("capital-city") == (DESKTOP / "launch-linux.sh").read_bytes()
            for binary in ("capital-city", "capital-city-bin", "chrome-sandbox"):
                assert archive.getinfo(binary).external_attr >> 16 & 0o111
        else:
            assert archive.getinfo("Capital City.exe").file_size > 0
    print(path.name, "passed")
# Read the installer as a stream. No installation or privileged extraction.
expected = {
    "./opt/capital-city/resources/app/index.html": app,
    "./opt/capital-city/capital-city": (DESKTOP / "launch-linux.sh").read_bytes(),
    "./usr/share/applications/capital-city.desktop": (DESKTOP / "capital-city.desktop").read_bytes(),
    "./usr/share/icons/hicolor/256x256/apps/capital-city.png": (DESKTOP / "icon.png").read_bytes(),
}
with subprocess.Popen(["dpkg-deb", "--fsys-tarfile", debian], stdout=subprocess.PIPE) as process:
    with tarfile.open(fileobj=process.stdout, mode="r|") as files:
        helpers = []
        for entry in files:
            if entry.name in expected:
                assert files.extractfile(entry).read() == expected.pop(entry.name)
            if entry.mode & 0o4000:
                helpers.append((entry.name, entry.uid, entry.mode))
    assert process.wait() == 0
    assert not expected
    assert helpers == [("./opt/capital-city/chrome-sandbox", 0, 0o4755)]
print(debian.name, "passed")
saved = json.loads(example.read_bytes())
city = saved["district"]
assert saved["settings"]["isSimulationPaused"] and city["campaign"]["mode"] == "builder"
assert len(city["roads"]) == 56 and len([p for p in city["plots"] if p]) == 63
assert city["produced"] > 0 and city["metro"]["population"]["riverside"] > 0
lines = []
for artifact in (html, linux, windows, debian, example):
    with artifact.open("rb") as stream:
        lines.append(f'{file_digest(stream, "sha256").hexdigest()}  {artifact.name}\n')
(OUT / "SHA256SUMS").write_text("".join(lines))
print("Release verification passed")
