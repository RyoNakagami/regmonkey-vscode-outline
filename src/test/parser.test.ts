import * as assert from 'assert';
import { CHECKLIST, parseOutline } from '../parser';

const KEYWORDS = ['TODO', 'FIXME', 'HACK', 'XXX', 'BUG'];

function parse(text: string, languageId = 'python', structure = true) {
  return parseOutline(text, { languageId, todoKeywords: KEYWORDS, structure });
}

const PERCENT_EXAMPLE = `# %% [markdown]
# # 売上の EDA
# 仮説: 週末は平日より売上が高い

# %% tags=["parameters"]
seed = 42
n = 365

# %%
import random
from datetime import date, timedelta

import polars as pl

rng = random.Random(seed)

# %%
df.group_by("weekend").agg(
    pl.col("sales").mean().alias("mean"),
).sort("weekend")
`;

suite('percent format (python)', () => {
  test('python lists code cells only, with preview label and tags', () => {
    const { cells } = parse(PERCENT_EXAMPLE);
    assert.deepStrictEqual(cells, [
      { kind: 'code', label: 'seed = 42', detail: 'parameters', line: 4 },
      { kind: 'code', label: 'import random', detail: '', line: 8 },
      { kind: 'code', label: 'df.group_by("weekend").agg(', detail: '', line: 16 },
    ]);
  });

  test('headings inside markdown cells are detected, including level 1', () => {
    const { headings } = parse(PERCENT_EXAMPLE);
    assert.deepStrictEqual(headings, [{ label: '売上の EDA', level: 1, line: 1, children: [] }]);
  });

  test('markdown cell headings nest and ignore fenced code', () => {
    const { headings } = parse([
      '# %% [markdown]',
      '# # Title',
      '# ```python',
      '# # not a heading',
      '# ```',
      '# ## Sub',
    ].join('\n'));
    assert.strictEqual(headings.length, 1);
    assert.deepStrictEqual(headings[0].children.map(h => [h.label, h.level, h.line]), [['Sub', 2, 5]]);
  });

  test('docstring style markdown cell', () => {
    const text = '# %% [markdown]\n"""\n# Title\n\ntext\n"""\n';
    const { headings, cells } = parse(text);
    assert.deepStrictEqual(headings.map(h => [h.label, h.level, h.line]), [['Title', 1, 2]]);
    assert.deepStrictEqual(cells, []);
    assert.strictEqual(parse(text, 'r').cells[0].label, 'Title');
  });

  test('python: markdown and raw cells are not in the cell list, but still end the previous cell', () => {
    const { cells, headings } = parse('# %%\na = 1\n# %% [markdown]\n# # Notes\n# %% [raw]\nraw text\n# %%\nb = 2\n');
    assert.deepStrictEqual(cells.map(c => [c.kind, c.label, c.line]), [['code', 'a = 1', 0], ['code', 'b = 2', 6]]);
    assert.deepStrictEqual(headings.map(h => h.label), ['Notes']);
  });

  test('other languages list markdown cells too', () => {
    const { cells } = parse(PERCENT_EXAMPLE, 'r');
    assert.deepStrictEqual(cells.map(c => [c.kind, c.label, c.detail]), [
      ['markdown', '売上の EDA', 'markdown'],
      ['code', 'seed = 42', 'parameters'],
      ['code', 'import random', ''],
      ['code', 'df.group_by("weekend").agg(', ''],
    ]);
  });

  test('explicit cell title wins over the preview', () => {
    const { cells } = parse('# %% Load data [markdown] tags=["a", "b"]\n# text\n# %% Fit model\nx = 1\n', 'r');
    assert.deepStrictEqual(cells.map(c => [c.label, c.detail]), [
      ['Load data', 'markdown · a, b'],
      ['Fit model', ''],
    ]);
  });

  test('python: only explicit [markdown] cells are markdown; "## " comments in code are not headings', () => {
    const { headings } = parse('## Section\n# %%\n## In code\n# %% [markdown]\n# ## Real\n# %%\n### After\n');
    assert.deepStrictEqual(headings.map(h => [h.label, h.line]), [['Real', 4]]);
  });

  test('other languages: "## heading" comments in code are headings; a single "#" is a plain comment', () => {
    const { headings, cells } = parse('## Section\n# comment\nx = 1\n### Sub\n', 'r');
    assert.deepStrictEqual(headings.map(h => h.label), ['Section']);
    assert.deepStrictEqual(headings[0].children.map(h => h.label), ['Sub']);
    assert.deepStrictEqual(cells, []);
  });

  test('empty cell and CRLF line endings', () => {
    const { cells } = parse('# %%\r\n\r\n# %%\r\nx = 1\r\n');
    assert.deepStrictEqual(cells.map(c => c.label), ['(empty)', 'x = 1']);
  });
});

suite('TODOs (language agnostic)', () => {
  test('python comments, case-insensitive, with owner', () => {
    const { todos } = parse('x = 1  # TODO: fix this\n# ToDo refactor\n# FIXME(ryo): broken\n# XXX\ntodo = 1\ntodo_list = []  # todos\n');
    assert.deepStrictEqual(todos, [
      { category: 'TODO', label: 'fix this', line: 0 },
      { category: 'TODO', label: 'refactor', line: 1 },
      { category: 'FIXME', label: '(ryo) broken', line: 2 },
      { category: 'XXX', label: 'XXX', line: 3 },
    ]);
  });

  test('other comment styles', () => {
    const text = [
      '// TODO: js style',
      '/* FIXME block */',
      ' * HACK: inside block',
      '-- TODO: sql',
      '<!-- TODO: html -->',
      '% TODO: latex',
    ].join('\n');
    assert.deepStrictEqual(parse(text, 'typescript', false).todos.map(t => [t.category, t.label]), [
      ['TODO', 'js style'],
      ['FIXME', 'block'],
      ['HACK', 'inside block'],
      ['TODO', 'sql'],
      ['TODO', 'html'],
      ['TODO', 'latex'],
    ]);
  });

  test('collected even when the language is not enabled for structure', () => {
    const out = parse('## Heading\n# %%\n# TODO: only this\n', 'shellscript', false);
    assert.deepStrictEqual(out.headings, []);
    assert.deepStrictEqual(out.cells, []);
    assert.deepStrictEqual(out.todos.map(t => t.label), ['only this']);
  });

  test('prose TODOs in markdown need a colon', () => {
    const { todos } = parse('TODO: write intro\n- FIXME: list item\nTodo list for today\n', 'markdown');
    assert.deepStrictEqual(todos.map(t => [t.category, t.label]), [['TODO', 'write intro'], ['FIXME', 'list item']]);
  });

  test('checklist items are their own category, separate from comment TODOs and FIXMEs', () => {
    const text = [
      '- [ ] TODO: collect requirements',
      '- [ ] plain item',
      '1. [ ] numbered item',
      '- [x] TODO: already done',
      '- FIXME: broken link',
      '<!-- TODO: add a screenshot -->',
    ].join('\n');
    assert.deepStrictEqual(parse(text, 'markdown').todos, [
      { category: CHECKLIST, label: 'TODO: collect requirements', line: 0 },
      { category: CHECKLIST, label: 'plain item', line: 1 },
      { category: CHECKLIST, label: 'numbered item', line: 2 },
      { category: 'FIXME', label: 'broken link', line: 4 },
      { category: 'TODO', label: 'add a screenshot', line: 5 },
    ]);
  });

  test('checklist in code must be inside a comment', () => {
    const { todos } = parse('# %% [markdown]\n# - [ ] in a markdown cell\nx = a - [ ] + b\n- [ ] bare\n');
    assert.deepStrictEqual(todos, [{ category: CHECKLIST, label: 'in a markdown cell', line: 1 }]);
  });

  test('no keywords configured: only checklist items remain', () => {
    const out = parseOutline('# TODO: x\n- [ ] item', { languageId: 'markdown', todoKeywords: [], structure: true });
    assert.deepStrictEqual(out.todos, [{ category: CHECKLIST, label: 'item', line: 1 }]);
  });
});

suite('robustness', () => {
  // Each of these took over a second (quadratic regex) before the trailing-strip helpers were rewritten.
  const gap = ' '.repeat(200_000);
  const cases: [string, string, string][] = [
    ['heading with a long whitespace run', `## a${gap}b`, 'r'],
    ['markdown heading with a long whitespace run', `# a${gap}b`, 'markdown'],
    ['TODO with a long whitespace run', `# TODO: a${gap}b`, 'python'],
    ['checklist with a long whitespace run', `- [ ] a${gap}b`, 'markdown'],
    ['cell marker with a long whitespace run', `# %% a${gap}b\nx = 1`, 'python'],
    ['very long line of comment markers', '#'.repeat(1_000_000), 'python'],
  ];
  for (const [name, text, languageId] of cases) {
    test(`stays fast: ${name}`, () => {
      const start = Date.now();
      parse(text, languageId);
      const elapsed = Date.now() - start;
      assert.ok(elapsed < 200, `took ${elapsed} ms`);
    });
  }

  test('closing sequences are stripped only when separated by whitespace', () => {
    const labels = (text: string) => parse(text, 'markdown').headings.map(h => h.label);
    assert.deepStrictEqual(labels('# Title ##'), ['Title']);
    assert.deepStrictEqual(labels('# Title ##   '), ['Title']);
    assert.deepStrictEqual(labels('# C#'), ['C#']);
    assert.deepStrictEqual(labels('# a # b'), ['a # b']);
  });

  test('comment closers are removed from TODO text', () => {
    const labels = (text: string) => parse(text, 'typescript', false).todos.map(t => t.label);
    assert.deepStrictEqual(labels('/* TODO: block */'), ['block']);
    assert.deepStrictEqual(labels('<!-- TODO: html  -->  '), ['html']);
    assert.deepStrictEqual(labels('// TODO: keep a*/b --> c'), ['keep a*/b --> c']);
  });

  test('empty input and input without a trailing newline', () => {
    assert.deepStrictEqual(parse(''), { todos: [], headings: [], cells: [] });
    assert.deepStrictEqual(parse('# %%').cells.map(c => c.label), ['(empty)']);
  });
});

suite('markdown-like documents', () => {
  const QMD = [
    '---',
    'title: x',
    '# yaml comment',
    '---',
    '# Intro',
    '```{python}',
    '#| label: load',
    '# not a heading',
    'import polars as pl',
    '```',
    '## Detail ##',
    '```python',
    '## also not a heading',
    '```',
    '```{r}',
    'summary(df)',
    '```',
  ].join('\n');

  test('headings skip front matter and fenced code', () => {
    const { headings } = parse(QMD, 'quarto');
    assert.deepStrictEqual(headings.map(h => [h.label, h.line]), [['Intro', 4]]);
    assert.deepStrictEqual(headings[0].children.map(h => [h.label, h.line]), [['Detail', 10]]);
  });

  test('executable chunks are listed as cells', () => {
    const { cells } = parse(QMD, 'quarto');
    assert.deepStrictEqual(cells, [
      { kind: 'code', label: 'load', detail: 'python', line: 5 },
      { kind: 'code', label: 'summary(df)', detail: 'r', line: 14 },
    ]);
  });
});
