# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

### Changed

### Deprecated

### Removed

### Fixed

### Security

## [1.0.1] - 2026-12-27

### Security

- Development dependencies are updated to versions that fix some of the vulnerabilities reported by `npm audit`. They are not part of the published extension, whose behavior is unchanged

## [1.0.0] - 2026-12-27

### Added

- The outline is split into three groups: TODO, Markdown, and Cells
- Percent-format cells (`# %%`) are recognized. Headings inside `# %% [markdown]` cells, including single-`#` headings, are listed in the Markdown group
- Executable chunks of Quarto / R Markdown files are listed in the Cells group
- TODO / FIXME and other keywords in comments are listed in the TODO group for every language. New setting `RegmonkeyOutline.todoKeywords`
- The TODO group is split into sub-groups: Checklist (unchecked `- [ ] ...` items) and one per keyword (TODO / FIXME / ...)
- Command `FileOutline: Export Outline as JSON`, which writes the outline to a JSON file, and the setting `RegmonkeyOutline.jsonOutputPath` for its output path (default `.outline/${fileBasename}.json`)
- A JSON export button and a gear menu (export, open settings) in the title bar of the FileOutline view
- A FileOutline container in the Activity Bar that shows the same outline as the Explorer view, and the keyboard shortcut `Ctrl+K T` (`Cmd+K T` on macOS) to focus it. The shortcut also applies in notebook editors, where it replaces the built-in `Ctrl+K T` for Notebook: Collapse Cell Output and Notebook: Expand Cell Output
- Extension icon (`resources/icon.png`) and a matching single-color Activity Bar icon (`resources/outline.svg`)
- Unit tests for the parser and the JSON export (`npm run test:unit`) and a parser benchmark (`npm run bench`)
- `just` recipes to set the version, build, install, and uninstall the extension (`docs/justcommand.md`)
- GitHub workflow that tags the version and creates a GitHub Release when a PR labeled `release` is merged into `main`
- Developer guides: `docs/HOW-TO-WORK.md` (architecture), `docs/LOCAL_TESTING.md`, and `docs/PUBLISH.md`

### Changed

- In Python, the cell group is named `Python Cells` and lists code cells only (`[markdown]` and `[raw]` cells are left out)
- **Breaking:** In Python, only cells explicitly marked `# %% [markdown]` are treated as Markdown. A `## heading` comment in code is no longer listed as a heading (other languages are unchanged)
- The view is renamed from `CustomOutline` to `FileOutline`
- In Markdown / Quarto files, single-`#` headings are listed, and lines inside code fences and the YAML front matter are not treated as headings
- Items without children no longer show an expand arrow, and items with children are expanded by default
- A closing `#` sequence is removed from heading labels (`## Title ##` is listed as `Title`)
- The outline update after an edit is debounced by 200 ms
- The tree is not redrawn when an edit leaves the outline unchanged, the file is not parsed while the view is hidden, and an unchanged document is not parsed again
- The parser does less work per line (about 20% less parse time for 100k lines of Python, about half for code without TODOs or headings)

### Fixed

- A heading or TODO line with a long run of whitespace took time quadratic in the line length to parse and froze VS Code (about 1.6 s for 50,000 characters, now under 0.1 ms)
