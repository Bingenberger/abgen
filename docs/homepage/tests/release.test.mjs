import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = fileURLToPath(new URL('../../..', import.meta.url));
const WORKFLOW = path.join(REPO, '.github/workflows/release-html.yml');

test('release-workflow hängt abgen.html an jeden versions-tag', () => {
  const yml = fs.readFileSync(WORKFLOW, 'utf8');
  for (const teil of [
    "tags: ['v[0-9]+.[0-9]+.[0-9]+']",
    'contents: write',
    'pnpm build:html',
    'apps/web/dist-html/abgen.html',
    'gh release',
  ])
    assert.ok(yml.includes(teil), teil);
});
test('release-image.yml bleibt unverändert (verwaltet vom Schulplattform-Repo)', () => {
  const diff = spawnSync(
    'git',
    ['diff', '--quiet', 'main', '--', '.github/workflows/release-image.yml'],
    { cwd: REPO },
  );
  assert.equal(diff.status, 0);
});
