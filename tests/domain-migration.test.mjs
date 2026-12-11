import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('public app URLs and generated install metadata target the custom domain root', () => {
  assert.equal(read('../CNAME').trim(), 'playprint.app');
  assert.match(read('../src/domain/profile-link.ts'), /https:\/\/playprint\.app\//);
  assert.match(read('../index.html'), /rel="canonical" href="https:\/\/playprint\.app\/"/);
  assert.match(read('../index.html'), /property="og:url" content="https:\/\/playprint\.app\/"/);
  assert.match(read('../index.html'), /property="og:image" content="https:\/\/playprint\.app\//);
  assert.doesNotMatch(read('../index.html'), /jacobheiner\.github\.io\/PlayPrint/);
  assert.match(read('../manifest.webmanifest'), /"id": "\.\/"/);
  assert.match(read('../manifest.webmanifest'), /"start_url": "\.\/"/);
  assert.match(read('../manifest.webmanifest'), /"scope": "\.\/"/);
  assert.match(read('../scripts/stamp-release.mjs'), /playprint\\\.app/);
});
