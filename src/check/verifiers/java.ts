import { mkdtemp, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join, relative } from 'path';
import type { CheckIssue, CompilerRunSummary } from '../types';
import type { SourceProject } from '../project-tooling';
import { commandExists, runCommand } from '../run-command';
import { parseJavacOutput } from '../parsers/javac';

export async function verifyJavaProject(
  project: SourceProject,
  projectRoot: string,
): Promise<{ issues: CheckIssue[]; summary: CompilerRunSummary }> {
  const relRoot = relative(projectRoot, project.rootDir) || '.';

  if (!(await commandExists('javac'))) {
    return {
      issues: [],
      summary: {
        language: 'java',
        tool: 'javac',
        projectRoot: relRoot,
        passed: true,
        errorCount: 0,
        warningCount: 0,
        skipped: true,
        skipReason: 'javac not found on PATH (install a JDK)',
      },
    };
  }

  const outputDir = await mkdtemp(join(tmpdir(), 'cxgrd-javac-'));
  try {
    const result = await runCommand(
      'javac',
      ['-proc:none', '-d', outputDir, ...project.files],
      project.rootDir,
      300_000,
    );
    const output = `${result.stdout}\n${result.stderr}`;
    const issues = parseJavacOutput(output);
    if (result.exitCode !== 0 && issues.length === 0) {
      issues.push({
        severity: 'error',
        message: output.trim() || `javac exited with status ${result.exitCode}`,
        source: 'compiler',
        language: 'java',
      });
    }

    const errorCount = issues.filter((issue) => issue.severity === 'error').length;
    const warningCount = issues.filter((issue) => issue.severity === 'warning').length;
    return {
      issues,
      summary: {
        language: 'java',
        tool: 'javac',
        projectRoot: relRoot,
        passed: result.exitCode === 0 && errorCount === 0,
        errorCount,
        warningCount,
        skipped: false,
      },
    };
  } finally {
    await rm(outputDir, { recursive: true, force: true });
  }
}
