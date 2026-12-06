#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

if ! command -v python3 >/dev/null 2>&1; then
  echo "Error: python3 is required on macOS/Linux. Install Python 3.11+ and try again."
  exit 1
fi

python3 start_web.py
