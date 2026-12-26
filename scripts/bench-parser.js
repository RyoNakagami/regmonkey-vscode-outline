#!/usr/bin/env node
// Parser benchmark and snapshot. Build first: npm run compile-tests
//
//   node scripts/bench-parser.js             timings for normal and pathological inputs
//   node scripts/bench-parser.js --snapshot  outline of every notebooks/ sample as JSON (for before/after diffs)
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const { parseOutline } = require(path.join(root, 'out', 'parser.js'));

const KEYWORDS = ['TODO', 'FIXME', 'HACK', 'XXX', 'BUG'];
const LANGUAGES = {
  '.py': 'python', '.R': 'r', '.qmd': 'quarto', '.md': 'markdown', '.ts': 'typescript',
  '.sql': 'sql', '.sh': 'shellscript', '.tex': 'latex', '.tikz': 'tikz',
};
const parse = (text, languageId) => parseOutline(text, { languageId, todoKeywords: KEYWORDS, structure: true });
const sample = name => fs.readFileSync(path.join(root, 'notebooks', name), 'utf8');

if (process.argv.includes('--snapshot')) {
  const out = {};
  for (const name of fs.readdirSync(path.join(root, 'notebooks')).sort()) {
    const languageId = LANGUAGES[path.extname(name)];
    if (languageId) {
      out[name] = parse(sample(name), languageId);
    }
  }
  console.log(JSON.stringify(out, null, 1));
  process.exit(0);
}

function time(label, text, languageId, runs) {
  parse(text, languageId);
  const start = process.hrtime.bigint();
  for (let i = 0; i < runs; i++) {
    parse(text, languageId);
  }
  const ms = Number(process.hrtime.bigint() - start) / 1e6 / runs;
  console.log(`${label.padEnd(58)} ${ms.toFixed(2).padStart(10)} ms`);
}

const repeat = (text, n) => Array(n).fill(text).join('\n');
const gap = ' '.repeat(50_000);

console.log('-- normal input');
time('python, 10k lines', repeat(sample('sample.py'), 310), 'python', 20);
time('python, 100k lines', repeat(sample('sample.py'), 3100), 'python', 5);
time('markdown, 100k lines', repeat(sample('sample.md'), 4000), 'markdown', 5);
time('code without any TODO / heading, 100k lines', repeat('    value = compute(a, b) + offset', 100_000), 'python', 5);

console.log('-- pathological input (one line with a 50k-character run)');
time('heading with a long whitespace run', `## a${gap}b`, 'r', 1);
time('TODO with a long whitespace run', `# TODO: a${gap}b`, 'python', 1);
time('checklist with a long whitespace run', `- [ ] a${gap}b`, 'markdown', 1);
time('cell marker with a long whitespace run', `# %% a${gap}b\nx = 1`, 'python', 1);
time('line of 1M "#"', '#'.repeat(1_000_000), 'python', 1);
time('line of 1M "-"', '-'.repeat(1_000_000), 'sql', 1);
time('minified line, 1M characters', 'a=b;c(d);/*x*/'.repeat(72_000), 'typescript', 1);
