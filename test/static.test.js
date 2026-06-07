const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('runtime entry references files that exist', () => {
  const html = read('index.html');
  const sources = [...html.matchAll(/src="([^"]+)"/g)]
    .map((match) => match[1])
    .filter((source) => !source.startsWith('http'));
  for (const source of sources) {
    assert.ok(fs.existsSync(path.join(root, source)), `missing ${source}`);
  }
});

test('DeepSeek secret is not committed', () => {
  for (const file of ['api/deepseek.js', 'app-services.js', 'runtime-app.jsx', '.env.example']) {
    assert.doesNotMatch(read(file), /sk-[a-zA-Z0-9]{12,}/, `${file} contains an API key`);
  }
});

test('runtime wording uses DeepSeek rather than Grok', () => {
  for (const file of ['runtime-app.jsx', 'api/deepseek.js', 'app-services.js']) {
    assert.doesNotMatch(read(file), /Grok/i, `${file} still mentions Grok`);
  }
});

test('deployment files exist', () => {
  for (const file of ['vercel.json', 'firestore.rules', 'api/config.js', 'api/deepseek.js', 'api/health.js']) {
    assert.ok(fs.existsSync(path.join(root, file)), `missing ${file}`);
  }
});
