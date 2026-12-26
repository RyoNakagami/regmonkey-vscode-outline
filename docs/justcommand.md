# Just Commands

The [just](https://github.com/casey/just) recipes for building, versioning, installing, and uninstalling this extension locally. They are defined in the `justfile` at the repository root.

| Command | What it does | Files it changes |
| --- | --- | --- |
| `just` | Lists the available recipes | None |
| `just extension-build` | Builds the `.vsix` for the current version | `.vsix` |
| `just extension-version X.Y.Z` | Sets the version to `X.Y.Z`, then builds the `.vsix` | `package.json`, `package-lock.json`, `CHANGELOG.md`, `.vsix` |
| `just extension-install X.Y.Z` | Installs an already built `.vsix` into VS Code | None in the repository |
| `just extension-uninstall` (or `just uninstall`) | Removes the extension from VS Code | None in the repository |

Every `.vsix` is written to `vscode-extension-build/regmonkey-outline-<version>.vsix`. The files are ignored by git, and building the same version again replaces the existing file.

## Prerequisites

- `just`
- Node.js 20 or later, with dependencies installed (`npm install`)
- For `extension-install` and `extension-uninstall`: VS Code 1.102.0 or later, with the `code` command on your `PATH`

## Which command to use

To try the current source code in your own VS Code, build and install without changing the version:

```bash
just extension-build
just extension-install 1.0.0   # the version in package.json
```

To prepare a release, set the new version and build in one step:

```bash
just extension-version X.Y.Z
```

To go back to an older build that is still in `vscode-extension-build/`:

```bash
just extension-install 0.0.4
```

After installing, run `Developer: Reload Window` in VS Code to load the new build.

## `just extension-build`

Builds the `.vsix` from the current source code, including uncommitted changes. The version comes from `package.json`; neither `package.json` nor `CHANGELOG.md` is changed.

It calls `npm run vsix`. The type check, lint, and production bundle run before packaging, and a failure in any of them stops the build.

## `just extension-version X.Y.Z`

Runs `scripts/extension-version.sh`:

1. Sets `version` in `package.json` and `package-lock.json`.
2. Moves the `## [Unreleased]` entries in `CHANGELOG.md` to `## [X.Y.Z] - <today>`. If that section already exists, the changelog is left as it is.
3. Builds the `.vsix`, with the same checks as `extension-build`.

The version must have the form `X.Y.Z`, without a `v` prefix or a suffix such as `-beta`. The command does not commit, tag, or publish anything.

## `just extension-install X.Y.Z`

Runs `scripts/extension-install.sh`, which installs the `.vsix` of that version with `code --install-extension --force`. It does not build.

## `just extension-uninstall`

Runs `scripts/extension-uninstall.sh`, which removes the extension with `code --uninstall-extension`, whichever version is installed, including one from the Marketplace. `just uninstall` is an alias. If the extension is not installed, the command says so and succeeds.

The `.vsix` files in `vscode-extension-build/` are kept, so you can reinstall with `just extension-install X.Y.Z`. Run `Developer: Reload Window` afterwards to unload the extension.

## Troubleshooting

| Message | Fix |
| --- | --- |
| `error: ... .vsix not found` | That version is not built. Pick one from the list the command prints, or build it first. |
| `error: the 'code' command is not on PATH` | In VS Code, run `Shell Command: Install 'code' command in PATH` (macOS), or add the VS Code `bin` folder to your `PATH`. |
| `error: '...' is not a version of the form X.Y.Z` | Pass three numbers, such as `1.0.1`. |
| `error: node_modules is missing` | Run `npm ci`. |

## Related documents

- [LOCAL_TESTING.md](LOCAL_TESTING.md): how to verify a change before opening a pull request
- [PUBLISH.md](PUBLISH.md): the full release procedure, including the Marketplace
