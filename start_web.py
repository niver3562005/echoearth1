#!/usr/bin/env python3
"""
EchoEarth Cross-OS Desktop & Browser Launcher (macOS, Linux, Windows)
- Automatically bootstraps a local Python virtual environment (.venv) if uvicorn/fastapi
  are missing (PEP 668 safe for macOS Homebrew and modern Linux distros).
- Builds web/dist if not yet compiled.
- Initializes the SQLite SQL database (backend/echoearth.db).
- Starts FastAPI + Web Console on http://127.0.0.1:8000 and opens Google Chrome.
"""

from __future__ import annotations

import importlib.util
import os
import shutil
import socket
import subprocess
import sys
import threading
import time
import urllib.request
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BACKEND_DIR = ROOT / "backend"
WEB_DIR = ROOT / "web"
WEB_DIST = WEB_DIR / "dist"
VENV_DIR = ROOT / ".venv"
HOST = os.getenv("ECHOEARTH_HOST", "127.0.0.1")
PORT = int(os.getenv("ECHOEARTH_PORT", "8000"))
APP_URL = f"http://{HOST}:{PORT}"


def load_env_file(path: Path) -> None:
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip())


def venv_python_path() -> Path:
    if os.name == "nt":
        return VENV_DIR / "Scripts" / "python.exe"
    return VENV_DIR / "bin" / "python"


def ensure_python_runtime() -> str:
    """Return a Python executable with fastapi + uvicorn + google-genai installed."""
    has_fastapi = importlib.util.find_spec("fastapi") is not None
    has_uvicorn = importlib.util.find_spec("uvicorn") is not None
    if has_fastapi and has_uvicorn:
        return sys.executable

    vpy = venv_python_path()
    if not vpy.exists():
        print("[EchoEarth] Creating cross-platform Python virtual environment (.venv)...")
        try:
            subprocess.run([sys.executable, "-m", "venv", str(VENV_DIR)], check=True)
        except subprocess.CalledProcessError as exc:
            raise RuntimeError(
                "Could not create .venv. On Ubuntu/Debian run: sudo apt install python3-venv"
            ) from exc

    probe = subprocess.run(
        [str(vpy), "-c", "import fastapi, uvicorn"],
        capture_output=True,
    )
    if probe.returncode != 0:
        print("[EchoEarth] Installing backend dependencies into .venv...")
        subprocess.run([str(vpy), "-m", "pip", "install", "--upgrade", "pip"], check=True)
        subprocess.run(
            [
                str(vpy),
                "-m",
                "pip",
                "install",
                "--prefer-binary",
                "-r",
                str(BACKEND_DIR / "requirements.txt"),
            ],
            check=True,
        )
    return str(vpy)


def ensure_web_built() -> None:
    if WEB_DIST.exists() and (WEB_DIST / "index.html").exists():
        return
    npm_cmd = shutil.which("npm")
    if not npm_cmd:
        print("Warning: npm not found; skipping web/dist build.")
        return
    if not (WEB_DIR / "node_modules").exists():
        print("[EchoEarth] Installing web dependencies...")
        subprocess.run([npm_cmd, "--prefix", str(WEB_DIR), "install"], check=True)
    print("[EchoEarth] Building web/dist production bundle...")
    subprocess.run([npm_cmd, "--prefix", str(WEB_DIR), "run", "build"], check=True)


def open_in_chrome_when_ready(url: str) -> None:
    for _ in range(40):
        try:
            with urllib.request.urlopen(f"{url}/api/health", timeout=1) as resp:
                if resp.status == 200:
                    break
        except Exception:
            time.sleep(0.4)

    # macOS Chrome / default browser
    if sys.platform == "darwin":
        chrome_app = Path("/Applications/Google Chrome.app")
        if chrome_app.exists():
            subprocess.Popen(["open", "-a", "Google Chrome", url])
            return
        subprocess.Popen(["open", url])
        return

    # Linux Chrome / Chromium / default browser
    for chrome_bin in ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser"):
        found = shutil.which(chrome_bin)
        if found:
            subprocess.Popen([found, url])
            return

    # Windows Chrome / default browser
    if os.name == "nt":
        for win_path in (
            Path(os.environ.get("PROGRAMFILES", "")) / "Google/Chrome/Application/chrome.exe",
            Path(os.environ.get("PROGRAMFILES(X86)", "")) / "Google/Chrome/Application/chrome.exe",
            Path(os.environ.get("LOCALAPPDATA", "")) / "Google/Chrome/Application/chrome.exe",
        ):
            if win_path.exists():
                subprocess.Popen([str(win_path), url])
                return

    webbrowser.open(url)


def is_port_in_use(host: str, port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.settimeout(0.5)
        return sock.connect_ex((host, port)) == 0


def main() -> None:
    load_env_file(BACKEND_DIR / ".env")
    if is_port_in_use(HOST, PORT):
        print(
            f"[EchoEarth] Port {PORT} on {HOST} is already in use. "
            f"Either open {APP_URL} if EchoEarth is already running, stop the conflicting process, "
            f"or run: ECHOEARTH_PORT=8080 python3 start_web.py"
        )
        sys.exit(1)

    ensure_web_built()
    py_exec = ensure_python_runtime()

    db_init_out = subprocess.check_output(
        [
            py_exec,
            "-c",
            (
                "import sys; sys.path.insert(0, %r); "
                "from app.database import init_db; print(init_db())"
            )
            % str(BACKEND_DIR),
        ],
        text=True,
    ).strip()
    print(f"[EchoEarth] SQL database ready: {db_init_out}")
    print(f"[EchoEarth] Open in Chrome Desktop: {APP_URL}")
    print("[EchoEarth] Press Ctrl+C to stop the server.")

    threading.Thread(target=open_in_chrome_when_ready, args=(APP_URL,), daemon=True).start()
    subprocess.run(
        [
            py_exec,
            "-m",
            "uvicorn",
            "app.main:app",
            "--app-dir",
            str(BACKEND_DIR),
            "--host",
            HOST,
            "--port",
            str(PORT),
        ],
        check=True,
    )


if __name__ == "__main__":
    main()
