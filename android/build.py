"""Build and verify an offline Android release without Gradle. Python 3.9+, JDK 21, Android SDK 36."""
import argparse
import hashlib
import os
from pathlib import Path
import re
import secrets
import shutil
import struct
import subprocess
import tempfile
import xml.etree.ElementTree as ET
import zipfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
ANDROID = "{http://schemas.android.com/apk/res/android}"
MANIFEST = HERE / "AndroidManifest.xml"
MAN = ET.parse(MANIFEST).getroot()
VERSION = MAN.attrib[ANDROID + "versionName"]
MINSDK = MAN.find("uses-sdk").attrib[ANDROID + "minSdkVersion"]
SUFFIX = ".exe" if os.name == "nt" else ""


def run(*args, capture=False):
    result = subprocess.run([str(a) for a in args], check=True,
                            stdout=subprocess.PIPE if capture else None)
    if capture:
        return result.stdout.decode("utf-8", errors="replace")


def locate(folder, *patterns):
    for pattern in patterns:
        for path in sorted(folder.glob(pattern), reverse=True):
            if path.is_file():
                return path.resolve()
    raise SystemExit("Missing build tool under " + str(folder) + ": " + ", ".join(patterns))


def sha256(path):
    h = hashlib.sha256()
    with path.open("rb") as handle:
        for buf in iter(lambda: handle.read(1024 * 1024), b""):
            h.update(buf)
    return h.hexdigest()


def release_key(work, keytool, create):
    private = work / "private"
    private.mkdir(mode=0o700, exist_ok=True)
    store, password = private / "snow-release.p12", private / "password.txt"
    if store.exists() and password.exists():
        return store, password
    if not create:
        raise SystemExit("Restore private/ from your backup, or use --init-key for a NEW app only.")
    if store.exists() or password.exists():
        raise SystemExit("Incomplete signing key. Restore private/ from your backup.")
    with password.open("x", encoding="ascii") as f:
        f.write(secrets.token_urlsafe(36))
    password.chmod(0o600)
    run(keytool, "-genkeypair", "-keystore", store, "-storetype", "PKCS12",
        "-storepass:file", password, "-alias", "snow", "-keyalg", "RSA", "-keysize", "3072",
        "-sigalg", "SHA256withRSA", "-validity", "10000", "-dname", "CN=Snow Shrine Android", "-noprompt")
    store.chmod(0o600)
    return store, password


def assets():
    # A strict allowlist prevents packing the repository, development tools or signing data.
    paths = [ROOT / "index.html", *ROOT.glob("*.css")]
    for folder in ("assets", "lib", "js"):
        paths.extend((ROOT / folder).rglob("*"))
    chosen = {}
    for path in sorted(paths):
        if not path.is_file():
            continue
        rel = path.relative_to(ROOT).as_posix()
        if (ROOT not in path.resolve().parents or any(s.startswith(".") for s in rel.split("/"))
                or path.suffix.lower() not in {".html", ".css", ".js", ".png", ".jpg", ".jpeg", ".webp",
                                              ".ico", ".woff2", ".mp3", ".ogg", ".wav", ".json", ".txt"}):
            raise SystemExit("Unexpected packaged file: " + rel)
        chosen[rel] = path
    page = (ROOT / "index.html").read_text(encoding="utf-8")
    for ref in re.findall(r"""(?:src|href)=['"]([^'"]+)['"]""", page):
        if ref.split("?", 1)[0].removeprefix("./") not in chosen:
            raise SystemExit("Missing or nonlocal page dependency: " + ref)
    return chosen


def icon(target):
    # Reuse the original embedded 256px PNG, without scaling or altering the artwork.
    data = (ROOT / "assets/shrine.ico").read_bytes()
    for i in range(struct.unpack_from("<H", data, 4)[0]):
        width, height, _, _, _, _, length, offset = struct.unpack_from("<BBBBHHII", data, 6 + i*16)
        if width == height == 0 and data[offset:offset+8] == b"\x89PNG\r\n\x1a\n":
            target.parent.mkdir(parents=True)
            target.write_bytes(data[offset:offset + length])
            return
    raise SystemExit("Expected a 256px PNG in assets/shrine.ico")


def build(work, temp, create):
    sdk = Path(os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT") or work / "sdk")
    aapt2 = locate(sdk, "build-tools/36.0.*/aapt2" + SUFFIX, "android-16/aapt2" + SUFFIX)
    android_jar = locate(sdk, "platforms/android-36/android.jar", "android-36/android.jar")
    tools = aapt2.parent
    jdk = os.environ.get("JAVA_HOME")
    if jdk:
        java_bin = Path(jdk) / "bin"
    elif (work / "jdk").is_dir():
        java_bin = locate(work, "jdk/*/bin/java" + SUFFIX).parent
    elif shutil.which("javac"):
        java_bin = Path(shutil.which("javac")).parent
    else:
        raise SystemExit("Set JAVA_HOME to a JDK 21 installation.")
    java = java_bin / ("java" + SUFFIX)
    javac = java_bin / ("javac" + SUFFIX)
    keytool = java_bin / ("keytool" + SUFFIX)
    align = tools / ("zipalign" + SUFFIX)
    signer = tools / "lib/apksigner.jar"
    d8 = tools / "lib/d8.jar"
    for key in ("TMP", "TEMP", "TMPDIR"):
        os.environ[key] = str(temp)
    os.chdir(temp)
    files = assets()
    store, password = release_key(work, keytool, create)
    icon(Path("res/drawable-nodpi/shrine.png"))
    run(aapt2, "compile", "--dir", "res", "-o", "res.zip")
    shutil.copyfile(MANIFEST, "AndroidManifest.xml")
    run(aapt2, "link", "-o", "base.apk", "-I", android_jar, "--manifest", "AndroidManifest.xml", "res.zip")
    Path("classes").mkdir()
    run(javac, "-encoding", "UTF-8", "--release", "8", "-Xlint:-options", "-classpath", android_jar,
        "-d", "classes", *sorted((HERE / "src").glob("*.java")))
    run(java, "-cp", d8, "com.android.tools.r8.D8", "--release", "--min-api", MINSDK,
        "--lib", android_jar, "--output", ".", *sorted(Path("classes").rglob("*.class")))
    with zipfile.ZipFile("base.apk", "a", compression=zipfile.ZIP_DEFLATED) as apk:
        apk.write("classes.dex")
        for rel, path in files.items():
            apk.write(path, "assets/" + rel)
    run(align, "-f", "4", "base.apk", "aligned.apk")
    run(java, "-jar", signer, "sign", "--ks", store, "--ks-key-alias", "snow",
        "--ks-pass", "file:" + str(password), "--v4-signing-enabled", "false", "--out", "signed.apk",
        "aligned.apk")
    run(java, "-jar", signer, "verify", "--verbose", "--print-certs", "signed.apk")
    run(align, "-c", "4", "signed.apk")
    badging = run(aapt2, "dump", "badging", "signed.apk", capture=True)
    for field in ("name='" + MAN.attrib["package"] + "'", "versionName='" + VERSION + "'",
                  "minSdkVersion:'" + MINSDK + "'", "targetSdkVersion:'36'", "launchable-activity:"):
        if field not in badging:
            raise SystemExit("Missing APK metadata: " + field + "\n" + badging)
    if "uses-permission:" in badging:
        raise SystemExit("Unexpected permission in APK")
    print("\n".join(line for line in badging.splitlines() if line.startswith(
        ("package:", "minSdkVersion:", "targetSdkVersion:", "launchable-activity:"))))
    with zipfile.ZipFile("signed.apk") as archive:
        if archive.testzip() is not None or "classes.dex" not in archive.namelist():
            raise SystemExit("Invalid APK archive or missing classes.dex")
        expected = {"assets/" + k for k in files}
        actual = {n for n in archive.namelist() if n.startswith("assets/")}
        if expected != actual:
            raise SystemExit("Unexpected APK asset list")
        for rel, path in files.items():
            if archive.read("assets/" + rel) != path.read_bytes():
                raise SystemExit("APK differs from current source: " + rel)
    output = work / "dist" / ("SnowShrine-v" + VERSION + "-android.apk")
    output.parent.mkdir(exist_ok=True)
    digest = sha256(Path("signed.apk"))
    Path("signed.apk").replace(output)
    output.with_suffix(".apk.sha256").write_text(digest + "  " + output.name + "\n", encoding="ascii")
    print("Verified", len(files), "assets")
    print("APK:", output)
    print("SHA-256:", digest)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--work", type=Path, default=ROOT.parents[1] / "安卓构建",
                        help="Private build directory, outside any Git repository")
    parser.add_argument("--init-key", action="store_true", help="Generate a new signing key only if absent")
    args = parser.parse_args()
    work = args.work.resolve()
    if work == ROOT or ROOT in work.parents or any((p / ".git").exists() for p in [work, *work.parents]):
        raise SystemExit("The build directory must be outside the game repository and all Git worktrees.")
    work.mkdir(exist_ok=True, parents=True)
    old = Path.cwd()
    with tempfile.TemporaryDirectory(prefix="apk-", dir=work) as temp:
        try:
            build(work, Path(temp), args.init_key)
        finally:
            os.chdir(old)


if __name__ == "__main__":
    main()

