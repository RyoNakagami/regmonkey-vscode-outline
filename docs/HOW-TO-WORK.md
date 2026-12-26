# How It Works

How this extension turns the active file into the FileOutline tree, for anyone reading or changing the source. For what the features do, see the [README](../README.md).

In short: VS Code reports that something changed, the extension parses the text of the active file line by line, and VS Code draws the result as a tree. The file is never executed, and no language server is involved.

## Overview

![Overview of the extension: the active editor and the settings feed OutlineProvider.ts, which calls parser.ts and supplies the FileOutline view and the JSON export](figures/overview.svg)

White boxes are outside the extension; blue boxes are its source files.

| File | Role | Uses the `vscode` API |
| --- | --- | --- |
| `src/extension.ts` | Entry point. Creates the provider and registers the commands | Yes |
| `src/OutlineProvider.ts` | Listens for changes, caches the parse result, and builds the tree items | Yes |
| `src/parser.ts` | Turns text into an `Outline` (TODOs, headings, cells) | No |
| `src/outlineJson.ts` | Turns an `Outline` into the exported JSON and resolves the output path | No |

The last two files do not import `vscode`, so their unit tests run without starting VS Code.

## Startup

`package.json` declares the views and commands. VS Code activates the extension when one of them is first used, for example when a FileOutline view is opened, and calls `activate()` in `src/extension.ts`.

`activate()` creates one `RegmonkeyOutlineProvider`. That single provider serves both views, the one in the Explorer sidebar and the one in the Activity Bar, so they always show the same tree.

## Updating the tree

![Update flow: editor, text, and settings changes lead to refresh(), then VS Code asks getChildren() for the items, which calls parse() and parseOutline()](figures/refresh.svg)

An update has two halves. The extension only *notifies* VS Code that the tree may be out of date. VS Code then *pulls* the new items by calling `getChildren()`.

Three events start an update:

| Event | What happens |
| --- | --- |
| Another editor becomes active | Refreshes at once |
| The active file is edited | Waits until 200 ms pass without another edit, then refreshes only if the outline differs from the one shown |
| A `RegmonkeyOutline.*` setting changes | Reloads the settings, clears the cache, and refreshes at once |

Two mechanisms avoid unnecessary work:

- **Parse cache**: `parse()` keeps the last result and reuses it while the document, its version, and its language are unchanged. The comparison after an edit, both views, and the JSON export share this result.
- **Redraw check**: most edits do not change the outline. If the new outline equals the one on screen, the tree is not redrawn. This check is skipped while both views are hidden.

## Parsing

![Parser flow: TODOs are collected for every language; headings and cells are parsed only for enabled languages, by the Markdown or the percent-format parser](figures/parser.svg)

`parseOutline()` always collects TODOs. It looks for headings and cells only when the language is listed in `RegmonkeyOutline.availableLanguages`, and the language decides which parser runs:

| Language | Parser | Headings | Cells |
| --- | --- | --- | --- |
| Markdown, Quarto, R Markdown | `parseMarkdownDocument` | `#` to `######`, outside code fences and YAML front matter | Executable chunks such as ```` ```{python} ```` |
| Python | `parsePercentDocument` | Only inside `# %% [markdown]` cells | Code cells only |
| Any other language | `parsePercentDocument` | Inside `[markdown]` cells, and `##` to `######` comments in code | All cells |

Both parsers return a flat list of headings. `nestHeadings()` then places each heading under the nearest preceding heading of a higher level.

### Example

```python
# %% [markdown]
# # Sales EDA
# ## Data

# %% Load
df = load()  # TODO: cache this
```

With the default settings, this Python file becomes:

| Part of the `Outline` | Content |
| --- | --- |
| `todos` | `cache this` (category `TODO`) |
| `headings` | `Sales EDA`, with `Data` as its child |
| `cells` | `Load` |

The `[markdown]` cell is missing from `cells` because Python lists code cells only.

### Limits of line-based matching

The parser uses regular expressions on single lines, not a syntax tree. This works for any language, including files with syntax errors, but it cannot tell a comment from a string literal: `"# TODO: x"` is listed as a TODO.

When you change a regular expression, keep its running time linear in the line length. A slow one blocks the process that all extensions share. `npm run bench` checks this; see [LOCAL_TESTING.md](LOCAL_TESTING.md).

## Clicking an item

Each heading, TODO, and cell carries its line number and the internal command `RegmonkeyOutline.revealLine`. Clicking the item scrolls the active editor so that the line is at the top. The cursor does not move.

## Exporting JSON

`FileOutline: Export Outline as JSON` runs `exportJson()` in `src/extension.ts`:

1. Get the outline of the active file from `parse()`, the same result the tree uses.
2. Resolve the output path from `RegmonkeyOutline.jsonOutputPath`. A relative path starts at the workspace folder or, without one, at the folder of the source file.
3. Convert the outline with `toOutlineJson()`. Line numbers are 0-based inside the extension and 1-based in the JSON.
4. Create the folder if needed and write the file.

The export runs only on request. Editing the source file afterwards does not update the JSON.

## Editing the figures

The figures are in `docs/figures/`. Edit the `.tikz` file, then regenerate the `.svg` next to it with `tikzc`:

```bash
tikzc docs/figures/overview.tikz -f svg
```

The README uses PNG, because `vsce` rejects SVG images in it. After editing `demo.tikz` or `overview.tikz`, also regenerate the PNG:

```bash
tikzc docs/figures/demo.tikz -o docs/figures/demo.png --dpi 200
tikzc docs/figures/overview.tikz -o docs/figures/overview.png --dpi 200
```
