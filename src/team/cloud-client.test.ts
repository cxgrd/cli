import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { postCiCheckResult } from './cloud-client';
import type { ActiveSession } from '../auth/auth-session';
import type { ImpactedFile } from '../utils/blast-radius-analyzer';

const originalFetch = globalThis.fetch;
const session: ActiveSession = {
  token: 'test-token',
  plan: 'team',
  source: 'auth_file',
  orgId: 'team-123',
  role: 'dev',
};
const payload = {
  repoId: 'owner/repo',
  repoOwner: 'owner',
  repoName: 'repo',
  gitRef: 'abc123',
  changedFiles: ['src/index.ts'],
  blastRadius: 10,
  impactedFiles: [] as ImpactedFile[],
  riskLevel: 'low' as const,
  passed: true,
  issueCount: 0,
  errorCount: 0,
  summary: 'Checks passed',
};

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe('postCiCheckResult', () => {
  it('retries transient server failures and waits for GitHub status confirmation', async () => {
    let attempts = 0;
    let firstIdempotencyKey: string | null = null;
    globalThis.fetch = async (_input, init) => {
      attempts++;
      const idempotencyKey = new Headers(init?.headers).get('X-CXGRD-Idempotency-Key');
      if (firstIdempotencyKey === null) firstIdempotencyKey = idempotencyKey;
      else assert.equal(idempotencyKey, firstIdempotencyKey);
      if (attempts < 3) return new Response('temporary failure', { status: 503 });
      return Response.json({ ok: true, result: 'passed', githubStatusPosted: true });
    };

    const result = await postCiCheckResult(session, payload);
    assert.equal(attempts, 3);
    assert.match(firstIdempotencyKey ?? '', /^[0-9a-f-]{36}$/i);
    assert.deepEqual(result, { result: 'passed', reason: undefined });
  });

  it('fails immediately when the API does not confirm a GitHub status', async () => {
    let attempts = 0;
    globalThis.fetch = async () => {
      attempts++;
      return Response.json({ ok: true, result: 'passed', githubStatusPosted: false });
    };

    await assert.rejects(
      postCiCheckResult(session, payload),
      /GitHub did not confirm the commit status/,
    );
    assert.equal(attempts, 1);
  });

  it('does not retry non-retryable client errors', async () => {
    let attempts = 0;
    globalThis.fetch = async () => {
      attempts++;
      return new Response('unauthorized', { status: 401 });
    };

    await assert.rejects(postCiCheckResult(session, payload), /CI check post failed \(401\)/);
    assert.equal(attempts, 1);
  });
});
