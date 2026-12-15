import { execFileSync, execSync } from 'child_process';

export async function resolveRepoFullName(Root_Path: string): Promise<string> {
  try {
    const rem = execSync('git remote get-url origin', { cwd: Root_Path, stdio: 'pipe' })
      .toString().trim();
    const match = rem.match(/[:/]([^/]+\/[^/]+?)(\.git)?$/);
    return match ? match[1] : Root_Path.split(/[/\\]/).pop() ?? 'unknown';
  } catch {
    return Root_Path.split(/[/\\]/).pop() ?? 'unknown';
  }
}

export function resolveGitSha(Root_Path: string, ref = 'HEAD'): string {
  try {
    return execFileSync(
      'git',
      ['rev-parse', `${ref}^{commit}`],
      { cwd: Root_Path, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'] },
    ).trim();
  } catch {
    return `local-${Date.now()}`;
  }
}