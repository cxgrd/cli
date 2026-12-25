import { mkdtemp, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { verifyJavaScriptProject } from './javascript';

describe('JavaScript compiler checks', () => {
  let projectRoot = '';

  after(async () => {
    if (projectRoot) {
      await rm(projectRoot, { recursive: true, force: true });
    }
  });

  it('reports Node syntax errors as compiler issues', async () => {
    projectRoot = await mkdtemp(join(tmpdir(), 'cxgrd-javascript-check-'));
    const file = join(projectRoot, 'invalid.js');
    await writeFile(file, 'const = ;\n');

    const result = await verifyJavaScriptProject(
      { rootDir: projectRoot, files: [file] },
      projectRoot,
    );

    assert.equal(result.summary.language, 'javascript');
    assert.equal(result.summary.passed, false);
    assert.equal(result.issues[0]?.language, 'javascript');
    assert.equal(result.issues[0]?.severity, 'error');
    assert.equal(result.issues[0]?.file, file);
  });
});
