import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

// The core must run unchanged in browsers, servers and terminals: no packages,
// no Node modules, no browser or Node globals. Tests are exempt.
test('the core imports nothing but itself and touches no runtime globals', () => {
  const dir = new URL('./', import.meta.url);
  const sources = readdirSync(dir).filter(name => name.endsWith('.ts') && !name.endsWith('.test.ts'));
  assert.ok(sources.length > 0);
  for (const name of sources) {
    const source = readFileSync(new URL(name, dir), 'utf8');
    for (const [, specifier] of source.matchAll(/\bfrom\s+'([^']+)'/g)) {
      assert.match(specifier!, /^\.\/[\w-]+\.ts$/, `${name} imports ${specifier}`);
    }
    assert.doesNotMatch(source, /\b(process|window|document|globalThis|Buffer|require)\b/, `${name} uses a runtime global`);
  }
});
