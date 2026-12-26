# Regmonkey Outline

A Visual Studio Code extension that shows the structure of the active file as a collapsible tree in the Explorer sidebar: TODOs, Markdown headings, and code cells, each in its own group.

![Illustration: a Python file on the left and its FileOutline tree on the right, with TODO, Markdown, and Python Cells groups. Clicking the cell "Load" jumps to its line](docs/figures/demo.png)

*Illustration of a Python file and its outline.*

## Features

- **Outline view**: the **FileOutline** view shows the structure of the active file as a collapsible tree. It is available in two places with the same content: in the Explorer sidebar, and in its own **FileOutline** container in the Activity Bar.
- **Keyboard shortcut**: `Ctrl+K T` (`Cmd+K T` on macOS) opens and focuses the FileOutline container in the Activity Bar.
- **Automatic update**: the outline follows your edits.
- **Click to navigate**: clicking an item scrolls the editor to that line.
- **Groups**: the outline is split into three groups. A group without items is hidden.
  - **TODO**: works in every file, whatever the language. Items are split into one sub-group per kind.
    - **Checklist**: unchecked task-list items (`- [ ] ...`). Outside Markdown files, only items inside a comment (`# - [ ] ...`) are listed.
    - **TODO** / **FIXME** / ...: keywords in comments, one sub-group per keyword.
  - **Markdown**: Markdown headings as a nested tree.
  - **Cells**: percent-format cells (`# %%`), and the executable chunks of Quarto / R Markdown files (```` ```{python} ````). In Python the group is named **Python Cells** and lists code cells only: `[markdown]` and `[raw]` cells are left out, and the headings of markdown cells appear in the Markdown group.
- **Percent format (Python and others)**: `# %%` is recognized as a cell separator.
  - Inside a `# %% [markdown]` cell, `# # Heading` and `# ## Heading` are listed as headings, including single-`#` headings. Both the comment style and the docstring style (wrapped in `"""`) are supported.
  - In Python, only cells explicitly marked `# %% [markdown]` are treated as Markdown. A `## comment` in code is not a heading.
  - A cell is labeled with its title (`# %% Title`) or, without one, its first line. `tags=[...]` is shown next to the label.
- **Multiple languages**: headings and cells are enabled for Python and R by default, and for any other language you configure.
- **JSON export**: the outline can be written to a JSON file for coding agents and scripts.

## Requirements

- Visual Studio Code 1.102.0 or later

## Extension Settings

- `RegmonkeyOutline.availableLanguages`: comma-separated language IDs for which headings and cells are shown.
  - Default: `python, R`
  - Applies to the Markdown and Cells groups. The TODO group is shown for every language.
  - To enable more languages, add them to the list: `python, R, javascript, typescript`

```json
"RegmonkeyOutline.availableLanguages": "quarto, python, R",
```

- `RegmonkeyOutline.todoKeywords`: comma-separated keywords listed in the TODO group. Matching is case-insensitive.
  - Default: `TODO, FIXME, HACK, XXX, BUG`
  - Each keyword gets its own sub-group. The Checklist sub-group does not depend on this setting.

- `RegmonkeyOutline.jsonOutputPath`: output path of the `FileOutline: Export Outline as JSON` command.
  - Default: `.outline/${fileBasename}.json` (`notebooks/sample.py` is written to `.outline/sample.py.json`)
  - A relative path starts at the workspace folder. An absolute path is also accepted.
  - Variables: `${fileBasename}` (`sample.py`), `${fileBasenameNoExtension}` (`sample`), `${relativeFile}` (`notebooks/sample.py`), `${relativeFileDirname}` (`notebooks`)
  - If files in different folders share a name, use `.outline/${relativeFile}.json` so their outputs do not overwrite each other.

## JSON Export (for agents and tools)

Writes the outline of the active file to a JSON file, so a coding agent or a script can read the file's structure and its TODOs. There are three ways to run it:

- The `{}` button in the title bar of the FileOutline view (one click).
- The gear button in the same title bar, then `Export Outline as JSON`. The gear menu also has `Open Settings`, where you can change the output path.
- `FileOutline: Export Outline as JSON` in the Command Palette.

The title bar buttons appear when the mouse is over the view or the view has focus.

```json
{
  "schemaVersion": 1,
  "file": "notebooks/sample.py",
  "languageId": "python",
  "todos": [
    { "category": "TODO", "label": "make this a CLI argument", "line": 8 }
  ],
  "headings": [
    { "label": "Sales EDA", "level": 1, "line": 2, "children": [
      { "label": "Data", "level": 2, "line": 5, "children": [] }
    ] }
  ],
  "cells": [
    { "kind": "code", "label": "Build the frame", "detail": "", "line": 11 }
  ]
}
```

- Every `line` is 1-based, the same as the line numbers in the editor.
- `todos[].category` is `Checklist` or a keyword (`TODO`, `FIXME`, ...).
- The content follows the same settings as the view (`availableLanguages`, `todoKeywords`).
- The file reflects the document at the moment the command ran. Run the command again after editing.
- Add the output folder (`.outline/` by default) to `.gitignore`.

## Example

```python
# %% [markdown]
# # Sales EDA
# Hypothesis: weekend sales are higher than weekday sales

# %% tags=["parameters"]
seed = 42  # TODO: make this an argument
# FIXME: add type hints

# %%
import random
```

```text
TODO      2
  TODO    1
    make this an argument    L6
  FIXME   1
    add type hints           L7
Markdown  1
  Sales EDA
Python Cells  2
  seed = 42  ...             parameters
  import random
```

## Usage

1. Open a file.
2. Click the FileOutline icon in the Activity Bar or press `Ctrl+K T`. The same view is also in the Explorer sidebar.
3. Click an item to jump to that line.
4. Use the arrows to expand or collapse a group or a heading.

## Keyboard Shortcut

| Key | Command | When |
| --- | --- | --- |
| `Ctrl+K T` (`Cmd+K T` on macOS) | Focus on FileOutline View | Everywhere, including notebook editors (default) |

Press `Ctrl+K`, release, then press `T`. This is a different shortcut from `Ctrl+K Ctrl+T` (Color Theme).

### Notebooks

VS Code itself uses `Ctrl+K T` for **Notebook: Collapse Cell Output** and **Notebook: Expand Cell Output** while a notebook cell has focus. By default this extension takes the key over: `Ctrl+K T` opens FileOutline in notebooks too, and those two notebook shortcuts do not work. The commands themselves are still available from the Command Palette and the cell menu.

### Customizing the shortcut

The shortcut is changed in your own `keybindings.json` (Command Palette: **Preferences: Open Keyboard Shortcuts (JSON)**). The command to bind is `RegmonkeyOutlineActivityView.focus`. On macOS, write `cmd+k t` instead of `ctrl+k t`.

To keep the notebook shortcuts, remove the default binding and add it back for everything except notebook editors:

```json
[
  { "key": "ctrl+k t", "command": "-RegmonkeyOutlineActivityView.focus" },
  { "key": "ctrl+k t", "command": "RegmonkeyOutlineActivityView.focus", "when": "!notebookEditorFocused" }
]
```

With these two entries, `Ctrl+K T` collapses or expands the cell output while a notebook editor has focus, and opens FileOutline everywhere else.

To use a different key, remove the default binding and add your own:

```json
[
  { "key": "ctrl+k t", "command": "-RegmonkeyOutlineActivityView.focus" },
  { "key": "ctrl+alt+o", "command": "RegmonkeyOutlineActivityView.focus" }
]
```

If your `keybindings.json` already has entries, add these inside the existing `[ ... ]`.

## How It Works

![The extension reads the text of the active editor and your settings, parses the text into an outline, and shows it in the FileOutline view. Clicking an item scrolls the editor, and the export button writes a JSON file](docs/figures/overview.png)

1. When you switch files, edit, or change a setting, the extension parses the text of the active file. After an edit, it waits until you pause for 200 ms.
2. The parser reads the text line by line and collects TODOs, headings, and cells. It does not run your code and needs no language server.
3. VS Code shows the result as a tree. If an edit does not change the outline, the tree is not redrawn.

For the details, see [docs/HOW-TO-WORK.md](docs/HOW-TO-WORK.md).

## Known Issues

- Only ATX-style Markdown headings (lines starting with `#`) are supported.
- In Python, only the content of `# %% [markdown]` cells is searched for headings. A `## heading` comment in a Python file that does not use cells is not listed.
- In other code languages (R, shell script, ...), heading comments start at `##`; a single `#` is an ordinary comment. Inside markdown cells and in Markdown / Quarto files, headings start at `#`.
- TODOs are detected line by line, as a keyword right after a comment marker (`#` `//` `/*` `--` `<!--` `%` `;`). The file is not parsed, so `# TODO` inside a string literal is also listed.

## Release Notes

See [CHANGELOG.md](CHANGELOG.md).

## Contributing

Found a bug or have a feature request? Open an issue in the GitHub repository.

---

## Development

### Building

1. Clone the repository.
2. Install the dependencies with `npm install`.
3. Press `F5` to run the extension in development mode.

### Scripts

- `npm run compile`: type check, lint, and bundle the extension
- `npm run watch`: rebuild on change during development
- `npm run package`: production bundle (`dist/`)
- `just extension-version X.Y.Z`: set the version to X.Y.Z (`package.json`, `CHANGELOG.md`) and build the `.vsix` into `vscode-extension-build/`
- `just extension-install X.Y.Z`: install the locally built X.Y.Z into VS Code
- `just extension-uninstall` (alias `just uninstall`): remove the extension from VS Code
- `just extension-build`: build the `.vsix` from the current source into `vscode-extension-build/` without changing the version (same as `npm run vsix`)
- `npm run vsix:publish`: publish the `.vsix` of the current version in `vscode-extension-build/` to the Marketplace (procedure in `docs/PUBLISH.md`)
- `npm run test`: run the test suite inside VS Code
- `npm run test:unit`: run only the parser and JSON export unit tests (does not start VS Code)
- `npm run bench`: parser benchmark (normal input, and pathological input such as extremely long lines)

Documentation:

- [docs/HOW-TO-WORK.md](docs/HOW-TO-WORK.md): how the extension works internally
- [docs/justcommand.md](docs/justcommand.md): the `just` commands
- [docs/LOCAL_TESTING.md](docs/LOCAL_TESTING.md): how to test a change locally
- [docs/PUBLISH.md](docs/PUBLISH.md): how to release and publish

More about VS Code extension development:

- [Extension Guidelines](https://code.visualstudio.com/api/references/extension-guidelines)
- [VS Code Extension API](https://code.visualstudio.com/api)
