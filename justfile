# List the available recipes
default:
    @just --list

# Set the extension version to X.Y.Z (package.json, CHANGELOG.md) and build vscode-extension-build/<name>-X.Y.Z.vsix
extension-version version:
    ./scripts/extension-version.sh {{version}}

# Build vscode-extension-build/<name>-<current version>.vsix from the current source (version and CHANGELOG.md are not changed)
extension-build:
    npm run vsix

# Install the locally built X.Y.Z from vscode-extension-build/ into VS Code (fails if it was not built)
extension-install version:
    ./scripts/extension-install.sh {{version}}

# Uninstall the extension from VS Code, whichever version is installed (the built .vsix files are kept)
extension-uninstall:
    ./scripts/extension-uninstall.sh

alias uninstall := extension-uninstall
