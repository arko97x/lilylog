import assert from 'node:assert/strict';
import { test } from 'node:test';
import { usernameFrom } from './username.ts';

test('finds the username in what people paste', () => {
  for (const input of ['octocat', ' octocat ', '@octocat', 'github.com/octocat', 'https://github.com/octocat', 'http://www.github.com/octocat/', 'https://github.com/octocat/hello-world', 'github.com/octocat?tab=repositories']) {
    assert.equal(usernameFrom(input), 'octocat', input);
  }
  assert.equal(usernameFrom('mona-lisa-42'), 'mona-lisa-42');
});

test('rejects names GitHub would not allow', () => {
  for (const input of ['', '-octocat', 'octocat-', 'octo--cat', 'octo_cat', 'a'.repeat(40), 'https://gitlab.com/octocat', '../etc']) {
    assert.equal(usernameFrom(input), null, input);
  }
});
