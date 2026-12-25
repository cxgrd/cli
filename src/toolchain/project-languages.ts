import { relative } from 'path';
import {
  discoverPythonProjects,
  discoverJavaProjects,
  discoverJavaScriptProjects,
  discoverRustWorkspaces,
  discoverTypeScriptProjects,
  projectOverlapsScope,
} from '../check/project-tooling';
import type { CompilerLanguage, ProjectCompilerNeeds } from './types';

export async function getCompilerLanguagesInScope(
  projectRoot: string,
  scopeFiles: Set<string> | null,
): Promise<CompilerLanguage[]> {
  const langs = new Set<CompilerLanguage>();

  for (const project of await discoverTypeScriptProjects(projectRoot)) {
    if (projectOverlapsScope(project.rootDir, projectRoot, scopeFiles)) {
      langs.add('typescript');
    }
  }
  for (const project of await discoverJavaScriptProjects(projectRoot)) {
    if (projectOverlapsScope(project.rootDir, projectRoot, scopeFiles)) {
      langs.add('javascript');
    }
  }
  for (const project of await discoverPythonProjects(projectRoot)) {
    if (projectOverlapsScope(project.rootDir, projectRoot, scopeFiles)) {
      langs.add('python');
    }
  }
  for (const workspace of await discoverRustWorkspaces(projectRoot)) {
    if (projectOverlapsScope(workspace.rootDir, projectRoot, scopeFiles)) {
      langs.add('rust');
    }
  }
  for (const project of await discoverJavaProjects(projectRoot)) {
    if (projectOverlapsScope(project.rootDir, projectRoot, scopeFiles)) {
      langs.add('java');
    }
  }

  return [...langs];
}

export async function detectProjectCompilerNeeds(
  projectRoot: string,
): Promise<ProjectCompilerNeeds> {
  const ts = await discoverTypeScriptProjects(projectRoot);
  const js = await discoverJavaScriptProjects(projectRoot);
  const py = await discoverPythonProjects(projectRoot);
  const rust = await discoverRustWorkspaces(projectRoot);
  const java = await discoverJavaProjects(projectRoot);

  return {
    typescript: {
      count: ts.length,
      paths: ts.map((p) => relative(projectRoot, p.configPath).replace(/\\/g, '/') || '.'),
    },
    javascript: {
      count: js.length,
      paths: js.map((p) => relative(projectRoot, p.rootDir).replace(/\\/g, '/') || '.'),
    },
    python: {
      count: py.length,
      paths: py.map((p) => relative(projectRoot, p.rootDir).replace(/\\/g, '/') || '.'),
    },
    rust: {
      count: rust.length,
      paths: rust.map((w) => relative(projectRoot, w.manifestPath).replace(/\\/g, '/') || '.'),
    },
    java: {
      count: java.length,
      paths: java.map((p) => relative(projectRoot, p.rootDir).replace(/\\/g, '/') || '.'),
    },
  };
}
