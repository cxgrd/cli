import type { CheckIssue } from '../types';

export function parseJavacOutput(output: string): CheckIssue[] {
  const issues: CheckIssue[] = [];

  for (const line of output.split(/\r?\n/)) {
    const match = line.match(/^(.*\.java):(\d+): (error|warning): (.*)$/);
    if (!match) {
      continue;
    }

    issues.push({
      severity: match[3] === 'error' ? 'error' : 'warning',
      message: match[4],
      file: match[1],
      line: Number(match[2]),
      source: 'compiler',
      language: 'java',
    });
  }

  return issues;
}
