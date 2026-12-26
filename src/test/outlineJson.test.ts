import * as assert from 'assert';
import { DEFAULT_OUTPUT_PATH, resolveOutputPath, SCHEMA_VERSION, toOutlineJson } from '../outlineJson';
import { parseOutline } from '../parser';

suite('JSON export', () => {
  test('lines are 1-based, including nested headings; python lists code cells only', () => {
    const text = '# %% [markdown]\n# # Title\n# ## Sub\n# %%\nx = 1  # TODO: fix\n';
    const outline = parseOutline(text, { languageId: 'python', todoKeywords: ['TODO'], structure: true });
    assert.deepStrictEqual(toOutlineJson(outline, 'notebooks/a.py', 'python'), {
      schemaVersion: SCHEMA_VERSION,
      file: 'notebooks/a.py',
      languageId: 'python',
      todos: [{ category: 'TODO', label: 'fix', line: 5 }],
      headings: [{ label: 'Title', level: 1, line: 2, children: [{ label: 'Sub', level: 2, line: 3, children: [] }] }],
      cells: [
        { kind: 'code', label: 'x = 1  # TODO: fix', detail: '', line: 4 },
      ],
    });
  });

  test('default output path keeps the extension, so sample.py and sample.R do not collide', () => {
    assert.strictEqual(resolveOutputPath(DEFAULT_OUTPUT_PATH, 'notebooks/sample.py'), '.outline/sample.py.json');
    assert.strictEqual(resolveOutputPath(DEFAULT_OUTPUT_PATH, 'notebooks/sample.R'), '.outline/sample.R.json');
  });

  test('output path variables', () => {
    const all = '${relativeFileDirname}|${fileBasenameNoExtension}|${fileBasename}|${relativeFile}|${unknown}';
    assert.strictEqual(resolveOutputPath(all, 'a/b/c.test.ts'), 'a/b|c.test|c.test.ts|a/b/c.test.ts|${unknown}');
    assert.strictEqual(resolveOutputPath(all, '.env'), '.|.env|.env|.env|${unknown}');
  });
});
