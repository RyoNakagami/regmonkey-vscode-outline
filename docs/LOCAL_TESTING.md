# Local Testing

How to verify a change to this extension on your own machine before opening a pull request.

There are three levels, from fastest to closest to what a user gets:

| Level | What it checks | Command / action | Time |
| --- | --- | --- | --- |
| 1. Unit tests | Parser and JSON export logic (headings, cells, TODOs) | `npm run test:unit` | seconds |
| 2. Extension Development Host | The real tree view in VS Code | `F5` | ~10 s |
| 3. Packaged `.vsix` | The exact artifact that gets published | `npm run vsix` + install | ~1 min |

Run level 1 on every change. Run level 2 whenever the change affects what the view shows. Run level 3 before a release.

## Prerequisites

- Node.js 20 or later
- VS Code 1.102.0 or later, with the `code` command on your `PATH`
- [just](https://github.com/casey/just), for the `just extension-*` recipes
- Dependencies installed:

```bash
npm install
```

## 1. Unit tests

```bash
npm run test:unit
```

This compiles the TypeScript sources to `out/` and runs `out/test/*.test.js` with mocha. It does not start VS Code, because `src/parser.ts` and `src/outlineJson.ts` do not import the `vscode` module.

Then run the static checks and the bundle build:

```bash
npm run compile
```

This runs `tsc --noEmit`, `eslint src`, and esbuild. All three must finish without errors.

To check parser speed after a change to `src/parser.ts`:

```bash
npm run bench
```

It prints the parse time for normal input (up to 100k lines) and for pathological input (one very long line). Every row should stay in the low milliseconds; a row that jumps to hundreds of milliseconds means a regex has become quadratic in the line length.

`node scripts/bench-parser.js --snapshot` prints the outline of every `notebooks/` sample as JSON. Save it before and after a refactoring and compare the two files to confirm the output did not change.

`npm test` runs the same test files inside a real VS Code instance (`vscode-test`). It downloads VS Code on first run and needs a display, so use it only when you add tests that import `vscode`.

## 2. Extension Development Host

1. Open this repository in VS Code.
2. Press `F5` (launch configuration **Run Extension**). The default build task starts `watch:tsc` and `watch:esbuild`, then a second window titled **[Extension Development Host]** opens with the extension loaded from `dist/`.
3. In that window, open `notebooks/sample.py` and open the **FileOutline** view in the Explorer sidebar.
4. After you edit the source, wait for the watch task to rebuild, then run **Developer: Reload Window** (`Ctrl+R`) in the Extension Development Host.

Errors thrown by the extension appear in the **Debug Console** of the first window. Breakpoints set in `src/*.ts` work.

### Sample file

Use `notebooks/sample.py`. It covers markdown cells (comment and docstring style), a tagged cell, a titled cell, a `## ` comment in code (which must not be listed), and two TODO keywords.

### Expected result

```text
TODO      2
  TODO    1
    make this a CLI argument         L8
  FIXME   1
    (ryo) use numpy                  L15
Markdown  3
  Sales EDA
    Data
    Result
Python Cells  3
  seed = 42  ...                     parameters
  Build the frame
  mean_weekend = sum(s for s, ...
```

### Checklist

- [ ] The view is named **FileOutline**.
- [ ] The Activity Bar has a FileOutline icon. Its container shows the same outline as the view in the Explorer sidebar, including the title bar buttons.
- [ ] `Ctrl+K T` (press `Ctrl+K`, release, press `T`) opens and focuses the FileOutline container.
- [ ] With a Jupyter notebook cell focused, `Ctrl+K T` also opens FileOutline and does not collapse or expand the cell output. After adding the two "keep the notebook shortcuts" entries from the README to `keybindings.json`, the same keys collapse or expand the cell output in the notebook and still open FileOutline from a normal editor.
- [ ] The three groups appear in the order TODO, Markdown, Cells, each with its item count. In a Python file the third group is named `Python Cells` and lists code cells only; the two `# %% [markdown]` cells of `notebooks/sample.py` are not in it. In `notebooks/sample.R` the group is named `Cells` and includes the markdown cell.
- [ ] Clicking any item scrolls the editor to that line.
- [ ] `Sales EDA` (a single `#` inside a markdown cell) is listed, and `Data` and `Result` are nested under it.
- [ ] In Python, the `## Aggregation ...` comment in a code cell is not listed: only cells marked `# %% [markdown]` are markdown. In `notebooks/sample.R`, the same kind of comment is listed.
- [ ] A cell with a title shows the title; a cell without one shows its first line.
- [ ] Inside the TODO group, items are split into one sub-group per kind: `Checklist` first, then one per keyword (`TODO`, `FIXME`, ...). Sub-groups with no items are hidden.
- [ ] In `notebooks/sample.md`, `- [ ] TODO: collect requirements` appears under `Checklist` (not under `TODO`), `- FIXME: ...` under `FIXME`, and `<!-- TODO: ... -->` under `TODO`. The checked `- [x]` item is not listed.
- [ ] Typing a new `# TODO: x` line updates the view within a moment.
- [ ] Deleting every TODO hides the TODO group.
- [ ] In a file whose language is not in `RegmonkeyOutline.availableLanguages` (for example a `.ts` file with `// TODO: x`), only the TODO group appears.
- [ ] Setting `RegmonkeyOutline.todoKeywords` to `NOTE` makes the view list `# NOTE: x` and stop listing `# TODO: x`, without a reload.
- [ ] **FileOutline: Export Outline as JSON** (Command Palette, or the button in the view title) writes `.outline/sample.py.json` for `notebooks/sample.py`. The file lists the same TODOs, headings, and cells as the view, with 1-based line numbers.
- [ ] Hovering the FileOutline view shows two buttons in its title bar: `{}` (export) and a gear. The gear opens a menu with **Export Outline as JSON** and **Open Settings**; the latter opens the Settings editor filtered to this extension.
- [ ] After setting `RegmonkeyOutline.jsonOutputPath` to `.outline/${relativeFile}.json`, the same command writes `.outline/notebooks/sample.py.json`.
- [ ] With `quarto` or `markdown` added to `RegmonkeyOutline.availableLanguages`, a `.qmd` / `.md` file lists `#` headings and ` ```{python} ` chunks, and ignores `#` lines inside code fences.

### Samples for other languages

`notebooks/` holds one sample per language. Open each in the Extension Development Host and compare with the table.

To see the Markdown and Cells groups for all of them, set:

```json
"RegmonkeyOutline.availableLanguages": "python, r, quarto, markdown, typescript, sql, shellscript"
```

| File | Language mode | TODO (by sub-group) | Markdown | Cells |
| --- | --- | --- | --- | --- |
| `sample.py` | `python` | TODO 1, FIXME 1 | 3 (`Sales EDA` > `Data`, `Result`) | 3 (code cells only, group named `Python Cells`) |
| `sample.R` | `r` | TODO 1, HACK 1 | 3 (`Sales EDA (R)` > `Data`, `Aggregation`) | 4 |
| `sample.qmd` | `quarto` | TODO 2, FIXME 1 | 3 (`Sales EDA` > `Data`, `Aggregation`) | 2 (`build-frame`, `summary(cars)`) |
| `sample.md` | `markdown` | Checklist 2, TODO 1, FIXME 1 | 5 (`Project Notes` > `Background`, `Design` > `Parser`, `View`) | none |
| `sample.ts` | `typescript` | TODO 1, FIXME 1, HACK 1 | none | 2 (`Setup`, `Run`) |
| `sample.sql` | `sql` | TODO 1, FIXME 1, XXX 1 | none | 2 (`Daily sales`, `Weekend vs weekday`) |
| `sample.sh` | `shellscript` | TODO 1, FIXME 1 | 4 (`Setup`, `Run` > `Build`, `Test`) | none |
| `sample.tex` | `latex` | TODO 1, FIXME 1 | none | none |
| `sample.tikz` | `tikz` | Checklist 1, TODO 1, FIXME 1, HACK 1 | none | none |

Notes:

- The language mode shown in the status bar must match the table. `r`, `quarto`, `latex`, and `tikz` need the corresponding language extension; without it the file opens as plain text. TODOs are still listed in plain text, but headings and cells are not.
- `sample.tex` and `sample.tikz` are not in the setting above on purpose: they check that a language outside `availableLanguages` shows the TODO group only.
- The `tikz` language mode comes from the `ryonak.tikzc-preview` extension. Without it, `.tikz` opens as plain text (or as `latex` with a LaTeX extension); the TODO group is the same in every case. `sample.tikz` also has a checklist inside comments (`% - [ ] ...`).
- The samples also contain lines that must not be listed: a `#` comment inside a code fence, a YAML front matter comment, a `Todo` line without a colon, a checked `- [x]` item, and an identifier named `todo`.

## 3. Packaged `.vsix`

Use this to test the artifact itself: it catches files missing from the package and problems that only appear in the production bundle.

```bash
# Build vscode-extension-build/regmonkey-outline-<current version>.vsix
just extension-build

# Install that version into your normal VS Code
just extension-install <version>
```

`just extension-install <version>` installs `vscode-extension-build/regmonkey-outline-<version>.vsix` with `code --install-extension --force`. It does not build. If the file does not exist, it stops and lists the versions that are built locally, so it also works for going back to an older build such as `just extension-install 0.0.4`.

To change the version number and build in one step, use `just extension-version X.Y.Z` (see [PUBLISH.md](PUBLISH.md)).

`just extension-build` calls `npm run vsix`, which runs `vsce package --out vscode-extension-build/`. Before packaging, `vsce` runs `npm run package` (type check, lint, production bundle) through the `vscode:prepublish` hook. The `.vsix` files in `vscode-extension-build/` are ignored by git; only `.gitkeep` is tracked.

A build with the same version overwrites the existing `regmonkey-outline-<version>.vsix` in that folder.

Reload VS Code (**Developer: Reload Window**), then repeat the checklist above in a normal window.

To inspect what the package contains:

```bash
npx @vscode/vsce ls
```

It must include `dist/extension.js` and `package.json`. Files that should not ship are excluded in `.vscodeignore`.

To remove the locally installed build:

```bash
just extension-uninstall
```

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| The view is empty | No editor is focused, or the file has no TODOs and its language is not in `RegmonkeyOutline.availableLanguages`. Check the language mode in the status bar. |
| The view still shows the old name or behavior | The Extension Development Host was not reloaded, or an installed `.vsix` of an older version is active. Reload the window; in level 2, the development copy overrides the installed one. |
| `F5` opens the window but changes are missing | The watch task failed. Open the **Terminal** panel in the first window and read the `watch:tsc` / `watch:esbuild` output. |
| `npm test` fails to start | It needs to download VS Code and open a window. On a headless machine, run it under `xvfb-run -a npm test`, or rely on `npm run test:unit`. |
