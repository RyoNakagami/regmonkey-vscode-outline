# Publishing

How to release a new version of this extension: bump the version, merge to `main`, and publish the `.vsix` to the Visual Studio Marketplace.

A release has two halves:

| Half | What happens | How |
| --- | --- | --- |
| GitHub | Git tag `vX.Y.Z` and a GitHub Release with the changelog notes | Automatic, when a PR labeled `release` is merged into `main` |
| Marketplace | The extension becomes installable / updatable in VS Code | Manual, with `vsce publish` |

The GitHub workflow does not publish to the Marketplace. Do both halves.

## One-time setup

Skip this section if `npx @vscode/vsce ls-publishers` already lists `RyoNak`.

1. Sign in to [Azure DevOps](https://dev.azure.com/) with the Microsoft account that owns the `RyoNak` publisher.
2. Create a Personal Access Token (User settings → Personal access tokens → New Token):
   - **Organization**: `All accessible organizations`
   - **Scopes**: Custom defined → **Marketplace → Manage**
3. Store the token:

```bash
npx @vscode/vsce login RyoNak
```

`vsce` saves the token in the system keyring. To avoid the keyring (for example on a machine without one), export the token as `VSCE_PAT` in the shell you publish from instead of running `vsce login`.

The token expires. When `vsce publish` fails with `401 Unauthorized`, create a new token and run `vsce login RyoNak` again.

## Release steps

### 1. Prepare the release on `develop`

Decide the new version `X.Y.Z` following [Semantic Versioning](https://semver.org/), then run:

```bash
just extension-version X.Y.Z
```

This runs `scripts/extension-version.sh`, which does three things:

1. Sets `version` in `package.json` and `package-lock.json` to `X.Y.Z`.
2. In `CHANGELOG.md`, moves the entries under `## [Unreleased]` to a new section `## [X.Y.Z] - <today>` and leaves an empty `## [Unreleased]` template above it. Subsections without entries are dropped. If `## [X.Y.Z]` already exists, the changelog is left as it is.
3. Builds `vscode-extension-build/regmonkey-outline-X.Y.Z.vsix`. An existing file of the same version is replaced.

The two version numbers must match, because the release workflow reads the version from the first `## [<number>...]` heading in `CHANGELOG.md` and the Marketplace reads it from `package.json`. The script keeps them in step.

Review the new changelog section, then commit `package.json`, `package-lock.json`, and `CHANGELOG.md`. The `.vsix` is ignored by git.

### 2. Verify

Run the full local test procedure in [LOCAL_TESTING.md](LOCAL_TESTING.md), including level 3 (packaged `.vsix`). To install the build from step 1:

```bash
just extension-install X.Y.Z
```

Check the package contents:

```bash
npx @vscode/vsce ls
```

Expected:

```text
CHANGELOG.md
LICENSE
README.md
package.json
dist/extension.js
resources/icon.png
resources/outline.svg
```

Anything else in the list ships to every user. Exclude it in `.vscodeignore`.

### 3. Merge `develop` into `main`

1. Open a pull request from `develop` to `main`.
2. Add the **`release`** label. Without it, the workflow does nothing.
3. Merge the PR.

The workflow `.github/workflows/release-to-main.yml` then creates the tag `vX.Y.Z` and a GitHub Release whose body is the `## [X.Y.Z]` section of the changelog. It aborts if the tag already exists, which means the changelog version was not bumped.

### 4. Publish to the Marketplace

Publish from the merged `main`, so the Marketplace build matches the tag. The artifact is built into `vscode-extension-build/` and published from there.

```bash
git switch main
git pull
npm ci

# Build vscode-extension-build/regmonkey-outline-X.Y.Z.vsix from main
just extension-version X.Y.Z

# Publish that file
npm run vsix:publish
```

- `just extension-version X.Y.Z` rebuilds the `.vsix` from the merged code. The version and the changelog section are already in place from step 1, so it changes no tracked file; `git status` must stay clean. Before packaging, `vsce` runs `npm run package` (type check, lint, production bundle) through the `vscode:prepublish` hook, so a failing check stops the release here.
- `npm run vsix:publish` runs `vsce publish --packagePath vscode-extension-build/regmonkey-outline-X.Y.Z.vsix`, where `X.Y.Z` is the `version` in `package.json`. It uploads the file as it is and does not rebuild, so always build first. It fails if that file does not exist.

Check the file before publishing: its name must carry the new version and its timestamp must be from this build.

```bash
ls -l vscode-extension-build/
```

### 5. Attach the `.vsix` to the GitHub Release (optional)

For users who install from a file:

```bash
gh release upload vX.Y.Z vscode-extension-build/regmonkey-outline-X.Y.Z.vsix
```

### 6. Confirm

- The Marketplace page shows version `X.Y.Z`. Validation takes a few minutes: <https://marketplace.visualstudio.com/items?itemName=RyoNak.regmonkey-outline>
- In VS Code, the Extensions view offers the update, and the **FileOutline** view works after installing it.
- The GitHub Release `vX.Y.Z` exists with the right notes.

## Extension icon

The extension has two icons, both in `resources/`:

| File | Where it is shown | Format |
| --- | --- | --- |
| `icon.png` | Marketplace page and the Extensions view (`"icon"` in `package.json`) | PNG, 256x256. The Marketplace does not accept SVG here. |
| `outline.svg` | Activity Bar (`viewsContainers` in `package.json`) | SVG, 24x24, single color. VS Code uses it as a mask and applies the theme color. |

`icon.png` is rendered from `icon.svg`, which is the file to edit. `icon.svg` is not shipped in the `.vsix`. After editing it, render the PNG again with ImageMagick and commit both files:

```bash
convert -background none -density 384 resources/icon.svg -resize 256x256 -depth 8 resources/icon.png
```

## If something goes wrong

| Symptom | Cause and fix |
| --- | --- |
| No tag or GitHub Release after merging | The PR had no `release` label, or it was closed without merging. Check the **Actions** tab. Labels added after the merge do not re-trigger the workflow; create the tag and release by hand with `gh release create vX.Y.Z --notes-file <notes>`. |
| Workflow fails with `Tag vX.Y.Z already exists` | `CHANGELOG.md` has no new `## [X.Y.Z]` section. Add it and release again with a new PR. |
| `vsce publish` fails with `401 Unauthorized` | The token expired or was not created for `All accessible organizations`. Create a new one and run `npx @vscode/vsce login RyoNak`. |
| `npm run vsix:publish` fails because the `.vsix` is not found | `vscode-extension-build/` has no file for the current `package.json` version. Run `just extension-version X.Y.Z`. |
| `vsce publish` fails because the version already exists | A Marketplace version cannot be overwritten. Bump to the next patch version and release again. |
| A broken version is live | Publish a fixed patch version. `npx @vscode/vsce unpublish RyoNak.regmonkey-outline` removes the whole extension, including its install statistics, so do not use it to roll back one version. |
