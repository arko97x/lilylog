import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { llmsText } from './llms.ts';
import { embedSnippet, readmeSnippet } from './snippets.ts';

const origin = 'https://lilylog.arccc.co';
const text = llmsText(origin);

test('llms.txt teaches the same snippets a pond page hands out', () => {
  assert.ok(text.includes(readmeSnippet(origin, '<username>')));
  assert.ok(text.includes(embedSnippet(origin, '<username>')));
});

test('llms.txt follows the format: a title, a summary, then sections', () => {
  assert.match(text, /^# Lilylog\n\n> \S/);
  assert.ok((text.match(/^## /gm) ?? []).length >= 3);
});

test('every address in llms.txt is on the site, and is one the site serves', () => {
  const pages = readdirSync(new URL('../pages/', import.meta.url)).map(file => file.replace(/\.(astro|ts)$/, ''));
  const links = [...text.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)].map(([, href]) => href!);
  assert.ok(links.length > 5);
  for (const href of links) {
    if (href.startsWith('https://github.com/')) continue;
    assert.ok(href.startsWith(origin), href);
    const path = href.slice(origin.length + 1).replace('<username>', '[user]').replace('<year>', '[year]');
    const served = pages.includes(path) || ['.astro', '.ts'].some(ext => existsSync(new URL(`../pages/${path}${ext}`, import.meta.url)));
    assert.ok(served, `${path} is not a page`);
  }
});
