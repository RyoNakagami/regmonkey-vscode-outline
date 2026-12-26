#!/usr/bin/env bash
# Install a locally built version of the extension into VS Code.
#
#   scripts/extension-install.sh 1.0.0
#
# Installs vscode-extension-build/<name>-X.Y.Z.vsix if that file exists.
# It does not build: run scripts/extension-version.sh X.Y.Z first.
set -euo pipefail

BUILD_DIR="vscode-extension-build"

usage() {
  echo "usage: $(basename "$0") <version>   e.g. $(basename "$0") 1.0.0" >&2
  exit 2
}

[[ $# -eq 1 ]] || usage
version="$1"

cd "$(dirname "$0")/.."

name="$(node -p "require('./package.json').name")"
vsix="$BUILD_DIR/$name-$version.vsix"

if [[ ! -f "$vsix" ]]; then
  echo "error: $vsix not found" >&2
  echo "locally built versions:" >&2
  found=0
  for f in "$BUILD_DIR/$name"-*.vsix; do
    [[ -e "$f" ]] || continue
    f="${f##*/"$name"-}"
    echo "  ${f%.vsix}" >&2
    found=1
  done
  [[ $found -eq 1 ]] || echo "  (none)" >&2
  echo "build it with: just extension-version $version" >&2
  exit 1
fi

if ! command -v code >/dev/null; then
  echo "error: the 'code' command is not on PATH" >&2
  exit 1
fi

code --install-extension "$vsix" --force
echo "installed $name $version. Run 'Developer: Reload Window' in VS Code to load it."
