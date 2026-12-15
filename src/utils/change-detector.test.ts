import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { ChangeDetector, selectChangeTargets } from './change-detector';

test('uses request-matched files instead of unrelated Git changes', () => {
  assert.deepEqual(
    selectChangeTargets(
      [],
      ['src/prompt/generator.ts'],
      ['src/commands/input.ts', 'src/commands/prompt.ts'],
    ),
    ['src/prompt/generator.ts'],
  );
});

test('combines and deduplicates explicit description and symbol matches', () => {
  assert.deepEqual(
    selectChangeTargets(
      ['src/prompt/generator.ts'],
      ['src/prompt/generator.ts', 'src/prompt/subgraph.ts'],
      ['src/commands/input.ts'],
    ),
    ['src/prompt/generator.ts', 'src/prompt/subgraph.ts'],
  );
});

test('falls back to unique Git changes when the request identifies no files', () => {
  assert.deepEqual(
    selectChangeTargets([], [], ['src/commands/input.ts', 'src/commands/input.ts']),
    ['src/commands/input.ts'],
  );
});

test('gets changed files from the merge base instead of the base tip', () => {
  const root = mkdtempSync(join(tmpdir(), 'cxgrd-change-detector-'));
  const git = (...args: string[]) =>
    execFileSync('git', args, {
      cwd: root,
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });

  try {
    git('init');
    git('config', 'user.email', 'test@example.com');
    git('config', 'user.name', 'Test User');
    git('checkout', '-b', 'main');

    writeFileSync(join(root, 'base.txt'), 'base');
    git('add', 'base.txt');
    git('commit', '-m', 'base');

    git('checkout', '-b', 'feature');
    writeFileSync(join(root, 'feature.txt'), 'feature');
    git('add', 'feature.txt');
    git('commit', '-m', 'feature');

    git('checkout', 'main');
    writeFileSync(join(root, 'base-advance.txt'), 'base advance');
    git('add', 'base-advance.txt');
    git('commit', '-m', 'base advance');

    git('checkout', 'feature');

    const detector = new ChangeDetector(root);
    assert.deepEqual(
      detector.getMergeBaseChangedFiles('main', 'HEAD'),
      ['feature.txt'],
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
