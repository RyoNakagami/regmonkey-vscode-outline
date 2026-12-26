#!/usr/bin/env bash
# Uninstall the extension from VS Code, whichever version is installed.
#
#   scripts/extension-uninstall.sh
#
# The .vsix files in vscode-extension-build/ are kept.
set -euo pipefail

if [[ $# -ne 0 ]]; then
  echo "usage: $(basename "$0")   (takes no arguments)" >&2
  exit 2
fi

cd "$(dirname "$0")/.."

id="$(node -p "const p = require('./package.json'); p.publisher + '.' + p.name")"

if ! command -v code >/dev/null; then
  echo "error: the 'code' command is not on PATH" >&2
  exit 1
fi

# VS Code prints extension ids in lowercase.
installed="$(code --list-extensions)"
if ! grep -qixF -- "$id" <<<"$installed"; then
  echo "$id is not installed; nothing to do"
  exit 0
fi

code --uninstall-extension "$id"
echo "uninstalled $id. Run 'Developer: Reload Window' in VS Code to unload it."
