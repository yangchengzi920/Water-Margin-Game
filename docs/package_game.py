"""Build an offline Windows release from a clean source folder. Python 3.9+."""
import os
from pathlib import Path
import subprocess
import sys
import zipfile

root = Path(__file__).resolve().parents[1]
out = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else root.parent / "outputs"
out.mkdir(parents=True, exist_ok=True)


def git(*args):
    return subprocess.check_output(['git', '-C', str(root), *args]).decode('utf-8').strip('\n')


if git('status', '--porcelain'):
    raise SystemExit('请先保存所有改动并提交到本地 Git。')
if git('remote'):
    raise SystemExit('此脚本仅用于没有远程地址的独立本地仓库。')
archive = out / '风雪山神庙.zip'
installer = out / '安装风雪山神庙.exe'
# Get only tracked documents / assets. Export a fresh local Git database
# without the user's configuration, logs, unrelated objects or hooks.
import tempfile
with tempfile.TemporaryDirectory(dir=out) as t:
    clean = Path(t) / 'game'
    subprocess.run(['git','clone','--quiet','--no-local',str(root),str(clean)],check=True)
    subprocess.run(['git','-C',str(clean),'remote','remove','origin'],check=True)
    with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for f in sorted(clean.rglob('*')):
            name = f.relative_to(clean).as_posix()
            if f.is_file() and not name.startswith(('.git/hooks/', '.git/logs/')):
                z.write(f, name)
with zipfile.ZipFile(archive) as z:
    assert z.testzip() is None
    for file in ('index.html','风雪山神庙.exe','js/game.js','lib/three.js','.git/HEAD'):
        assert file in z.namelist(), file
csc = Path(os.environ['WINDIR']) / 'Microsoft.NET' / 'Framework64' / 'v4.0.30319' / 'csc.exe'
subprocess.run([str(csc),'/nologo','/target:winexe','/optimize+','/codepage:65001',
                '/win32icon:assets/shrine.ico','/reference:System.IO.Compression.dll',
                '/reference:System.Windows.Forms.dll',f'/resource:{archive},Game.zip',
                f'/out:{installer}',r'docs\Install.cs'],cwd=root,check=True)
print(git('rev-parse','--short','HEAD'), archive.stat().st_size, installer.stat().st_size)
