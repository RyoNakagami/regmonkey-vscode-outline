// Pure outline parser. Must not import 'vscode' so it can be unit-tested with plain mocha.

export interface Heading {
  label: string;
  level: number;
  line: number;
  children: Heading[];
}

export type CellKind = 'code' | 'markdown' | 'raw';

export interface Cell {
  kind: CellKind;
  /** Explicit title if given, otherwise a preview of the first content line. */
  label: string;
  /** Extra info shown dimmed next to the label (cell type, tags, chunk language). */
  detail: string;
  line: number;
}

/** Category of unchecked task-list items ("- [ ] ..."); keyword TODOs use the keyword as category. */
export const CHECKLIST = 'Checklist';

export interface Todo {
  /** CHECKLIST, or the matched keyword as configured (TODO, FIXME, ...). */
  category: string;
  /** Checklist: the item text. Keyword: the text after the keyword, with "(owner)" in front if given. */
  label: string;
  line: number;
}

export interface Outline {
  todos: Todo[];
  headings: Heading[];
  cells: Cell[];
}

export interface ParseOptions {
  languageId: string;
  todoKeywords: string[];
  /** When false, only TODOs are collected (language not enabled for headings / cells). */
  structure: boolean;
}

/**
 * Languages where markdown and code are kept strictly apart: headings come only from cells marked
 * "# %% [markdown]", and the cell list holds code cells only.
 */
const CODE_CELLS_ONLY = new Set(['python']);

export function listsCodeCellsOnly(languageId: string): boolean {
  return CODE_CELLS_ONLY.has(languageId.toLowerCase());
}
const MARKDOWN_LIKE = new Set(['markdown', 'quarto', 'rmd', 'rmarkdown']);

// Percent format (jupytext / VS Code / Spyder): "# %% Optional title [markdown] key=value"
const CELL_MARKER = /^(?:#|\/\/|--)\s*%%(?!%)(.*)$/;
// Markdown-flavored headings written as comments in code. A single '#' is an ordinary comment.
// Not applied to CODE_CELLS_ONLY languages.
const CODE_HEADING = /^(#{2,6})\s+(.*)/;
const MD_HEADING = /^ {0,3}(#{1,6})\s+(.*)/;
const FENCE = /^\s*(`{3,}|~{3,})\s*(.*)$/;

// Performance note: every regex here must stay linear in the line length. In particular, do not
// strip trailing text with an unanchored /\s+...$/ replace: on a line with a long whitespace run
// that is quadratic and freezes the extension host. Use the string helpers below instead.

const HASH = 35; // '#'
const SLASH = 47; // '/'
const DASH = 45; // '-'

export function parseOutline(text: string, options: ParseOptions): Outline {
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].endsWith('\r')) {
      lines[i] = lines[i].slice(0, -1);
    }
  }
  const languageId = options.languageId.toLowerCase();
  const markdownLike = MARKDOWN_LIKE.has(languageId);
  const todos = parseTodos(lines, options.todoKeywords, markdownLike);

  if (!options.structure) {
    return { todos, headings: [], cells: [] };
  }

  const { headings, cells } = markdownLike
    ? parseMarkdownDocument(lines)
    : parsePercentDocument(lines, CODE_CELLS_ONLY.has(languageId));
  return { todos, headings: nestHeadings(headings), cells };
}

// ---------------------------------------------------------------------------
// TODOs
// ---------------------------------------------------------------------------

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

interface TodoMatchers {
  /** Cheap pre-check: a line without any keyword cannot be a keyword TODO. */
  hasKeyword: RegExp;
  checklist: RegExp;
  inComment: RegExp;
  inProse: RegExp | undefined;
}

let matcherCache: { key: string; matchers: TodoMatchers } | undefined;

function todoMatchers(keywords: string[], markdownLike: boolean): TodoMatchers {
  const key = `${markdownLike ? 'md' : 'code'}\n${keywords.join('\n')}`;
  if (matcherCache?.key === key) {
    return matcherCache.matchers;
  }
  // An empty alternation would match everywhere, so no keywords means no keyword TODOs.
  const kw = keywords.length > 0 ? keywords.map(escapeRegExp).join('|') : '(?!)';
  const tail = `(${kw})(?:\\(([^)]*)\\))?`;
  const matchers: TodoMatchers = {
    hasKeyword: new RegExp(kw, 'i'),
    // Unchecked task-list item. Outside markdown-like files it must sit in a comment ("# - [ ] ...").
    checklist: new RegExp(
      `^\\s*(?:(?:#|//|--|%|;|\\*)\\s*)${markdownLike ? '?' : ''}(?:[-*+]|\\d+[.)])\\s+\\[ \\]\\s+(\\S.*)$`,
    ),
    // Language-agnostic: keyword right after a comment marker of any common language.
    inComment: new RegExp(`(?:#|//|/\\*|\\*|--|<!--|%|;)\\s*${tail}(?=[:：\\s]|$)[:：]?\\s*(.*)$`, 'i'),
    // Prose (markdown-like files only): "TODO: ..." at the start of a line / list item. Colon required.
    inProse: markdownLike ? new RegExp(`^\\s*(?:[-*+]\\s+|>\\s*)?${tail}[:：]\\s*(.*)$`, 'i') : undefined,
  };
  matcherCache = { key, matchers };
  return matchers;
}

/** Removes one trailing comment closer and the surrounding whitespace. */
function stripCommentCloser(raw: string): string {
  let text = raw.trimEnd();
  if (text.endsWith('*/')) {
    text = text.slice(0, -2);
  } else if (text.endsWith('-->')) {
    text = text.slice(0, -3);
  }
  return text.trim();
}

function parseTodos(lines: string[], keywords: string[], markdownLike: boolean): Todo[] {
  const { hasKeyword, checklist, inComment, inProse } = todoMatchers(keywords, markdownLike);
  const todos: Todo[] = [];

  for (let line = 0; line < lines.length; line++) {
    const text = lines[line];
    if (text.length === 0) {
      continue;
    }

    // A checklist item stays a checklist item even when its text starts with a keyword.
    if (text.includes('[ ]')) {
      const item = checklist.exec(text);
      if (item) {
        todos.push({ category: CHECKLIST, label: item[1].trim(), line });
        continue;
      }
    }

    if (!hasKeyword.test(text)) {
      continue;
    }
    const m = inComment.exec(text) ?? inProse?.exec(text);
    if (!m) {
      continue;
    }
    const keyword = keywords.find(k => k.toLowerCase() === m[1].toLowerCase()) ?? m[1];
    const body = stripCommentCloser(m[3]);
    const label = [m[2] ? `(${m[2]})` : '', body].filter(Boolean).join(' ') || keyword;
    todos.push({ category: keyword, label, line });
  }
  return todos;
}

// ---------------------------------------------------------------------------
// Markdown scanning (shared by markdown documents and markdown cells)
// ---------------------------------------------------------------------------

interface FlatHeading {
  label: string;
  level: number;
  line: number;
}

interface MarkdownScan {
  headings: FlatHeading[];
  cells: Cell[];
}

/**
 * Collects ATX headings and executable chunks (```{python}) from `lines[from..to)`, ignoring
 * fenced code content. `lines[i]` is reported as document line `i + lineOffset`.
 */
function scanMarkdown(lines: string[], from: number, to: number, lineOffset: number): MarkdownScan {
  const headings: FlatHeading[] = [];
  const cells: Cell[] = [];
  let fence: { marker: string; chunk?: Cell; labelled: boolean } | undefined;

  for (let i = from; i < to; i++) {
    const text = lines[i];
    const line = i + lineOffset;
    const fenceMatch = FENCE.exec(text);

    if (fence) {
      const closes = fenceMatch && fenceMatch[1][0] === fence.marker[0]
        && fenceMatch[1].length >= fence.marker.length && fenceMatch[2].trim() === '';
      if (closes) {
        fence = undefined;
      } else if (fence.chunk && !fence.labelled) {
        const option = /^\s*#\|\s*label:\s*(.+)$/.exec(text);
        if (option) {
          fence.chunk.label = option[1].trim();
          fence.labelled = true;
        } else if (fence.chunk.label === '' && text.trim() !== '' && !/^\s*#\|/.test(text)) {
          fence.chunk.label = text.trim();
        }
      }
      continue;
    }

    if (fenceMatch) {
      const exec = /^\{(\w+)/.exec(fenceMatch[2]);
      const chunk: Cell | undefined = exec ? { kind: 'code', label: '', detail: exec[1], line } : undefined;
      if (chunk) {
        cells.push(chunk);
      }
      fence = { marker: fenceMatch[1], chunk, labelled: false };
      continue;
    }

    const heading = MD_HEADING.exec(text);
    if (heading) {
      headings.push({ label: cleanHeading(heading[2]), level: heading[1].length, line });
    }
  }

  for (const cell of cells) {
    cell.label ||= '(empty)';
  }
  return { headings, cells };
}

/** Heading text without a closing "##" sequence ("## Title ##" -> "Title"). */
function cleanHeading(raw: string): string {
  const text = raw.trimEnd();
  let end = text.length;
  while (end > 0 && text.charCodeAt(end - 1) === HASH) {
    end--;
  }
  // A closing sequence counts only when whitespace separates it from the title ("C#" stays "C#").
  const closed = end < text.length && end > 0 && /\s/.test(text[end - 1]);
  return (closed ? text.slice(0, end) : text).trim();
}

function parseMarkdownDocument(lines: string[]): MarkdownScan {
  let start = 0;
  // YAML front matter may contain '# comment' lines that are not headings.
  if (lines[0]?.trim() === '---') {
    const end = lines.findIndex((l, i) => i > 0 && /^(---|\.\.\.)\s*$/.test(l));
    if (end > 0) {
      start = end + 1;
    }
  }
  return scanMarkdown(lines, start, lines.length, 0);
}

// ---------------------------------------------------------------------------
// Percent format ("# %%")
// ---------------------------------------------------------------------------

interface CellHeader {
  kind: CellKind;
  title: string;
  tags: string[];
}

function parseCellHeader(rest: string): CellHeader {
  let kind: CellKind = 'code';
  let text = rest.trim();

  const type = /\[(markdown|md|raw)\]/i.exec(text);
  if (type) {
    kind = type[1].toLowerCase() === 'raw' ? 'raw' : 'markdown';
    text = text.replace(type[0], ' ');
  }

  const tags: string[] = [];
  const tagList = /\btags\s*=\s*\[([^\]]*)\]/.exec(text);
  if (tagList) {
    for (const t of tagList[1].split(',')) {
      const tag = t.trim().replace(/^["']|["']$/g, '');
      if (tag) {
        tags.push(tag);
      }
    }
  }

  // Everything from the first key=value on is metadata, what precedes it is the title.
  const title = text.replace(/(^|\s)[\w.-]+\s*=.*$/, '').trim();
  return { kind, title, tags };
}

/** Content of the markdown cell `lines[from..to)` as plain markdown lines (comment or docstring style). */
function markdownCellLines(lines: string[], from: number, to: number): string[] {
  let first = from;
  while (first < to && lines[first].trim() === '') {
    first++;
  }
  const docstring = first < to && /^\s*[rR]?("""|''')/.test(lines[first]);
  const strip = docstring ? /^\s*[rR]?("""|''')|("""|''')\s*$/g : /^#\s?/;
  const content: string[] = [];
  for (let i = from; i < to; i++) {
    content.push(lines[i].replace(strip, ''));
  }
  return content;
}

function firstNonBlank(lines: string[], from: number, to: number): string {
  for (let i = from; i < to; i++) {
    const text = lines[i].trim();
    if (text !== '') {
      return text;
    }
  }
  return '';
}

function parsePercentDocument(lines: string[], codeCellsOnly: boolean): MarkdownScan {
  const headings: FlatHeading[] = [];
  const cells: Cell[] = [];

  // Segment 0 is whatever precedes the first cell marker; each later segment is one cell.
  const segments: { header?: CellHeader; markerLine: number }[] = [{ markerLine: -1 }];
  for (let line = 0; line < lines.length; line++) {
    const text = lines[line];
    const first = text.charCodeAt(0);
    // Markers start with '#', '//' or '--'; skip the regex for every other line.
    if (first === HASH || first === SLASH || first === DASH) {
      const marker = CELL_MARKER.exec(text);
      if (marker) {
        segments.push({ header: parseCellHeader(marker[1]), markerLine: line });
      }
    }
  }

  for (let s = 0; s < segments.length; s++) {
    const { header, markerLine } = segments[s];
    const from = markerLine + 1;
    const to = s + 1 < segments.length ? segments[s + 1].markerLine : lines.length;
    const markdown = header?.kind === 'markdown';
    const content = markdown ? markdownCellLines(lines, from, to) : undefined;

    if (content) {
      for (const heading of scanMarkdown(content, 0, content.length, from).headings) {
        headings.push(heading);
      }
    } else if (!codeCellsOnly) {
      for (let line = from; line < to; line++) {
        const text = lines[line];
        if (text.charCodeAt(0) !== HASH || text.charCodeAt(1) !== HASH) {
          continue;
        }
        const m = CODE_HEADING.exec(text);
        if (m) {
          headings.push({ label: cleanHeading(m[2]), level: m[1].length, line });
        }
      }
    }

    if (header && !(codeCellsOnly && header.kind !== 'code')) {
      const preview = content ? firstNonBlank(content, 0, content.length) : firstNonBlank(lines, from, to);
      const label = header.title || (markdown ? preview.replace(/^#+\s*/, '') : preview) || '(empty)';
      const detail = [header.kind === 'code' ? '' : header.kind, header.tags.join(', ')].filter(Boolean).join(' · ');
      cells.push({ kind: header.kind, label, detail, line: markerLine });
    }
  }

  return { headings, cells };
}

// ---------------------------------------------------------------------------
// Nesting
// ---------------------------------------------------------------------------

function nestHeadings(flat: FlatHeading[]): Heading[] {
  const root: Heading[] = [];
  const stack: Heading[] = [];

  for (const h of flat) {
    const item: Heading = { ...h, children: [] };
    while (stack.length > 0 && item.level <= stack[stack.length - 1].level) {
      stack.pop();
    }
    (stack.length === 0 ? root : stack[stack.length - 1].children).push(item);
    stack.push(item);
  }

  return root;
}
