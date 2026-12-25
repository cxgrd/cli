import { mkdtemp, readdir, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { commandExists } from '../run-command';
import { verifyJavaProject } from './java';

describe('Java compiler checks', () => {
  let projectRoot = '';

  after(async () => {
    if (projectRoot) {
      await rm(projectRoot, { recursive: true, force: true });
    }
  });

  it('compiles sources and reports javac errors without writing classes into the project', async (t) => {
    if (!(await commandExists('javac'))) {
      t.skip('javac is not installed');
      return;
    }

    projectRoot = await mkdtemp(join(tmpdir(), 'cxgrd-java-check-'));
    const file = join(projectRoot, 'Main.java');
    await writeFile(file, 'class Main { public static void main(String[] args) {} }\n');

    const valid = await verifyJavaProject({ rootDir: projectRoot, files: [file] }, projectRoot);
    assert.equal(valid.summary.passed, true);
    assert.equal(valid.summary.tool, 'javac');

    await writeFile(file, 'class Main { Missing value; }\n');
    const invalid = await verifyJavaProject({ rootDir: projectRoot, files: [file] }, projectRoot);
    assert.equal(invalid.summary.passed, false);
    assert.equal(invalid.issues[0]?.language, 'java');
    assert.equal(invalid.issues[0]?.severity, 'error');
    assert.deepEqual(await readdir(projectRoot), ['Main.java']);
  });
});
