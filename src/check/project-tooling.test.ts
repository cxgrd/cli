import { mkdtemp, mkdir, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { discoverJavaProjects, discoverJavaScriptProjects } from './project-tooling';
import { getCompilerLanguagesInScope } from '../toolchain/project-languages';

describe('source project discovery', () => {
  let projectRoot = '';

  after(async () => {
    if (projectRoot) {
      await rm(projectRoot, { recursive: true, force: true });
    }
  });

  it('finds Java and JavaScript sources while ignoring generated directories', async () => {
    projectRoot = await mkdtemp(join(tmpdir(), 'cxgrd-project-tooling-'));
    await mkdir(join(projectRoot, 'src'));
    await mkdir(join(projectRoot, 'node_modules', 'dependency'), { recursive: true });
    await writeFile(join(projectRoot, 'src', 'Main.java'), 'class Main {}');
    await writeFile(join(projectRoot, 'src', 'app.mjs'), 'export {};');
    await writeFile(join(projectRoot, 'node_modules', 'dependency', 'ignored.js'), 'invalid(');

    const javaProjects = await discoverJavaProjects(projectRoot);
    const jsProjects = await discoverJavaScriptProjects(projectRoot);

    assert.deepEqual(javaProjects.map((project) => project.files.map((file) => file.split(/[\\/]/).pop())), [
      ['Main.java'],
    ]);
    assert.deepEqual(jsProjects.map((project) => project.files.map((file) => file.split(/[\\/]/).pop())), [
      ['app.mjs'],
    ]);
    assert.deepEqual(await getCompilerLanguagesInScope(projectRoot, null), ['javascript', 'java']);
  });
});
