// JSON export of an outline, meant for tools and coding agents.
// Pure: must not import 'vscode' so it can be unit-tested with plain mocha.
import { Cell, Heading, Outline, Todo } from './parser';

/** Bump when a field is renamed, removed, or changes meaning. Adding a field does not bump it. */
export const SCHEMA_VERSION = 1;

export const DEFAULT_OUTPUT_PATH = '.outline/${fileBasename}.json';

export interface OutlineJson {
  schemaVersion: number;
  /** Path of the source file, relative to the workspace folder, with '/' separators. */
  file: string;
  languageId: string;
  /** All `line` values in this document are 1-based, as shown in the editor. */
  todos: Todo[];
  headings: Heading[];
  cells: Cell[];
}

function oneBased(heading: Heading): Heading {
  return { ...heading, line: heading.line + 1, children: heading.children.map(oneBased) };
}

export function toOutlineJson(outline: Outline, file: string, languageId: string): OutlineJson {
  return {
    schemaVersion: SCHEMA_VERSION,
    file,
    languageId,
    todos: outline.todos.map(t => ({ ...t, line: t.line + 1 })),
    headings: outline.headings.map(oneBased),
    cells: outline.cells.map(c => ({ ...c, line: c.line + 1 })),
  };
}

/**
 * Expands the variables of the output path setting for one source file.
 * `relativeFile` is the source path relative to the workspace folder, with '/' separators.
 *
 *   ${fileBasename}                sample.py
 *   ${fileBasenameNoExtension}     sample
 *   ${relativeFile}                notebooks/sample.py
 *   ${relativeFileDirname}         notebooks   ('.' for a file at the workspace root)
 */
export function resolveOutputPath(template: string, relativeFile: string): string {
  const slash = relativeFile.lastIndexOf('/');
  const basename = relativeFile.slice(slash + 1);
  const dot = basename.lastIndexOf('.');
  const variables: Record<string, string> = {
    fileBasename: basename,
    fileBasenameNoExtension: dot > 0 ? basename.slice(0, dot) : basename,
    relativeFile,
    relativeFileDirname: slash === -1 ? '.' : relativeFile.slice(0, slash),
  };
  return template.replace(/\$\{(\w+)\}/g, (whole, name: string) => variables[name] ?? whole);
}
