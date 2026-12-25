import { relative } from 'path';
import type { CheckIssue, CompilerRunSummary } from '../types';
import type { SourceProject } from '../project-tooling';
import { runCommand } from '../run-command';

export async function verifyJavaScriptProject(
  project: SourceProject,
  projectRoot: string,
): Promise<{ issues: CheckIssue[]; summary: CompilerRunSummary }> {
  const relRoot = relative(projectRoot, project.rootDir) || '.';
  const issues: CheckIssue[] = [];

  for (const file of project.files) {
    const result = await runCommand('node', ['--check', file], project.rootDir);
    if (result.exitCode === 0) {
      continue;
    }

    const output = `${result.stdout}\n${result.stderr}`;
    const line = output.match(/:\s*(\d+)(?:\r?\n|$)/)?.[1];
    const syntaxError = output.match(/(?:SyntaxError|Error):[^\r\n]*/)?.[0];
    issues.push({
      severity: 'error',
      message: syntaxError ?? (output.trim() || `node --check exited with status ${result.exitCode}`),
      file,
      line: line ? Number(line) : undefined,
      code: 'JS_SYNTAX_ERROR',
      source: 'compiler',
      language: 'javascript',
    });
  }

  const errorCount = issues.length;
  return {
    issues,
    summary: {
      language: 'javascript',
      tool: 'node --check',
      projectRoot: relRoot,
      passed: errorCount === 0,
      errorCount,
      warningCount: 0,
      skipped: false,
    },
  };
}
