#!/bin/sh
cd "$(dirname "$0")" || exit 1
if ! command -v python3 >/dev/null 2>&1; then
  echo 'Zainstaluj Python 3.10+ z https://www.python.org/downloads/'
  exit 1
fi
exec python3 server.py "$@"
