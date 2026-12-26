#!/usr/bin/env bash
# Set the extension version and build the .vsix for it.
#
#   scripts/extension-version.sh 1.0.0
#
# 1. package.json / package-lock.json  -> version X.Y.Z
# 2. CHANGELOG.md                      -> "## [Unreleased]" entries move to "## [X.Y.Z] - <today>"
#                                         (skipped when that section already exists)
# 3. vscode-extension-build/<name>-X.Y.Z.vsix is built (an existing file of that version is replaced)
set -euo pipefail

BUILD_DIR="vscode-extension-build"

usage() {
  echo "usage: $(basename "$0") <version>   e.g. $(basename "$0") 1.0.0" >&2
  exit 2
}

[[ $# -eq 1 ]] || usage
version="$1"
if [[ ! "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "error: '$version' is not a version of the form X.Y.Z" >&2
  exit 2
fi

cd "$(dirname "$0")/.."

if [[ ! -d node_modules ]]; then
  echo "error: node_modules is missing. Run 'npm ci' first." >&2
  exit 1
fi

echo "==> package.json: version $version"
npm version "$version" --no-git-tag-version --allow-same-version >/dev/null

echo "==> CHANGELOG.md"
VERSION="$version" RELEASE_DATE="$(date +%F)" node <<'NODE'
const fs = require('fs');
const { VERSION: version, RELEASE_DATE: date } = process.env;
const file = 'CHANGELOG.md';
const text = fs.readFileSync(file, 'utf8');

if (text.split('\n').some(line => line.startsWith(`## [${version}]`))) {
  console.log(`    section [${version}] already exists, left as is`);
  process.exit(0);
}

const start = text.indexOf('## [Unreleased]');
if (start === -1) {
  console.error('error: CHANGELOG.md has no "## [Unreleased]" section');
  process.exit(1);
}
const bodyStart = text.indexOf('\n', start) + 1;
const next = text.indexOf('\n## ', bodyStart);
const bodyEnd = next === -1 ? text.length : next + 1;

// Keep only the "### ..." subsections that have entries.
const released = text.slice(bodyStart, bodyEnd)
  .split(/^(?=### )/m)
  .filter(section => section.startsWith('### ') && section.split('\n').slice(1).join('').trim() !== '')
  .map(section => section.trimEnd())
  .join('\n\n');
if (released === '') {
  console.warn('    warning: [Unreleased] has no entries; the new section is empty');
}

const template = ['Added', 'Changed', 'Deprecated', 'Removed', 'Fixed', 'Security']
  .map(name => `### ${name}\n`)
  .join('\n');
const section = `## [Unreleased]\n\n${template}\n## [${version}] - ${date}\n\n${released}\n`;
const rest = text.slice(bodyEnd);
fs.writeFileSync(file, text.slice(0, start) + section + (rest ? `\n${rest}` : ''));
console.log(`    moved [Unreleased] entries to [${version}] - ${date}`);
NODE

echo "==> build"
mkdir -p "$BUILD_DIR"
npx @vscode/vsce package --out "$BUILD_DIR/"

name="$(node -p "require('./package.json').name")"
echo
echo "built: $BUILD_DIR/$name-$version.vsix"
