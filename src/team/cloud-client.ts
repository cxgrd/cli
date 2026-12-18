import { randomUUID } from 'crypto';
import { envString } from '../config/env';
import type { ActiveSession } from '../auth/auth-session';
import type { AuditEventPayload, GraphBundle, OrgPolicyDocument } from './types';
import {
  devAppendEvent,
  devGetGraph,
  devGetPolicy,
  devPutGraph,
  isDevCloudEnabled,
} from './dev-store';
import { ImpactedFile } from '../utils/blast-radius-analyzer';

function apiBase(): string {
  return envString('CXGRD_AUTH_BASE_URL', 'https://www.cxgrd.com').replace(/\/$/, '');
}

const CI_POST_MAX_ATTEMPTS = 3;
const CI_POST_TIMEOUT_MS = 10_000;

class NonRetryableCiPostError extends Error {}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function authHeaders(token: string): Record<string, string> {
  return {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function apiFetch(path: string, token: string, init?: RequestInit): Promise<Response> {
  return fetch(`${apiBase()}${path}`, {
    ...init,
    headers: { ...authHeaders(token), ...init?.headers },
  });
}

function useDevStore(session: ActiveSession): boolean {
  return isDevCloudEnabled() || session.source === 'dev_override';
}

// POST /api/teams/:teamId/graph/sync
export async function pushGraph(session: ActiveSession, bundle: GraphBundle): Promise<void> {
  const teamId = session.orgId;
  if (!teamId) throw new Error('No team on this account. Team features require a team plan.');
  if (useDevStore(session)) { await devPutGraph(teamId, bundle); return; }
  const res = await apiFetch(`/api/teams/${teamId}/graph/sync`, session.token, {
    method: 'POST',
    body: JSON.stringify(bundle),
  });
  if (res.status === 404 || res.status === 501) { await devPutGraph(teamId, bundle); return; }
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Graph push failed (${res.status}): ${body || res.statusText}`);
  }
}

// GET /api/teams/:teamId/graph/sync?repoId=...&sha=...
export async function pullGraph(
  session: ActiveSession,
  repoId: string,
  gitRef: string,
): Promise<GraphBundle | null> {
  const teamId = session.orgId;
  if (!teamId) throw new Error('No team on this account.');
  if (useDevStore(session)) return devGetGraph(teamId, repoId, gitRef);
  const res = await apiFetch(
    `/api/teams/${teamId}/graph/sync?repoId=${encodeURIComponent(repoId)}&sha=${encodeURIComponent(gitRef)}`,
    session.token,
    { method: 'GET' },
  );
  if (res.status === 404 || res.status === 501) return devGetGraph(teamId, repoId, gitRef);
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Graph pull failed (${res.status}): ${body || res.statusText}`);
  }
  const data = await res.json() as { snapshot: GraphBundle };
  return data.snapshot ?? null;
}

// POST /api/teams/:teamId/audit
export async function postAuditEvent(
  session: ActiveSession,
  payload: AuditEventPayload,
): Promise<void> {
  const teamId = session.orgId;
  if (!teamId) return;
  if (useDevStore(session)) { await devAppendEvent(teamId, payload); return; }
  const res = await apiFetch(`/api/teams/${teamId}/audit`, session.token, {
    method: 'POST',
    body: JSON.stringify(payload),
  }).catch(() => null);
  if (!res || res.status === 404 || res.status === 501) {
    await devAppendEvent(teamId, payload);
  }
}

// POST /api/teams/:teamId/health
export async function postHealthSnapshot(
  session: ActiveSession,
  payload: {
    repoId: string;
    commitSha: string;
    fileCount: number;
    depCount: number;
    avgBlastRadius: number;
    maxBlastRadius: number;
    couplingScore: number;
    hubCount: number;
    hotspots: string[];
  },
): Promise<void> {
  const teamId = session.orgId;
  if (!teamId) return;
  if (useDevStore(session)) return;
  const res = await apiFetch(`/api/teams/${teamId}/health`, session.token, {
    method: 'POST',
    body: JSON.stringify(payload),
  }).catch(() => null);
  if (res && !res.ok && res.status !== 404 && res.status !== 501) {
    const body = await res.text().catch(() => '');
    console.debug(`Health snapshot skipped (${res.status}): ${body}`);
  }
}

// POST /api/teams/:teamId/ci-check
// Called by `cxgrd check --ci` — server updates the GitHub commit status
export async function postCiCheckResult(
  session: ActiveSession,
  payload: {
    repoId: string;
    repoOwner: string;
    repoName: string;
    gitRef: string;
    changedFiles : string[];
    blastRadius: number;
    impactedFiles: ImpactedFile[];
    riskLevel: "critical" | "high" | "medium" | "low";
    passed: boolean;
    issueCount: number;
    errorCount: number;
    summary: string;
  },
): Promise<{ result: 'passed' | 'blocked'; reason?: string }> {
  const teamId = session.orgId;
  if (!teamId) throw new Error('Cannot post CI check result: no team is associated with this account.');
  if (useDevStore(session)) {
    throw new Error('Cannot post CI check result from a development cloud session.');
  }

  const idempotencyKey = randomUUID();
  let lastError = 'Unknown error';
  for (let attempt = 1; attempt <= CI_POST_MAX_ATTEMPTS; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), CI_POST_TIMEOUT_MS);

    try {
      const res = await apiFetch(`/api/teams/${teamId}/ci-check`, session.token, {
        method: 'POST',
        body: JSON.stringify(payload),
        headers: { 'X-CXGRD-Idempotency-Key': idempotencyKey },
        signal: controller.signal,
      });

      if (!res.ok) {
        const body = await res.text().catch(() => '');
        lastError = `CI check post failed (${res.status}): ${body || res.statusText}`;

        if (res.status < 500 && res.status !== 429) {
          throw new NonRetryableCiPostError(lastError);
        }
      } else {
        let data: {
          ok?: boolean;
          result?: string;
          reason?: string;
          githubStatusPosted?: boolean;
          error?: string;
        };
        try {
          data = await res.json() as typeof data;
        } catch {
          throw new NonRetryableCiPostError('CI check API returned invalid JSON.');
        }
        if (!data.ok || data.githubStatusPosted !== true) {
          throw new NonRetryableCiPostError(
            data.error || 'CI check was received, but GitHub did not confirm the commit status.',
          );
        }
        if (data.result !== 'passed' && data.result !== 'blocked') {
          throw new NonRetryableCiPostError('CI check API returned an invalid result.');
        }
        return { result: data.result, reason: data.reason };
      }
    } catch (err) {
      if (err instanceof NonRetryableCiPostError) throw err;
      lastError = err instanceof Error ? err.message : String(err);
    } finally {
      clearTimeout(timeout);
    }

    if (attempt < CI_POST_MAX_ATTEMPTS) {
      await sleep(250 * 2 ** (attempt - 1));
    }
  }

  throw new Error(
    `CI check result could not be confirmed after ${CI_POST_MAX_ATTEMPTS} attempts: ${lastError}`,
  );
}

export async function fetchOrgPolicy(session: ActiveSession): Promise<OrgPolicyDocument> {
  const teamId = session.orgId;
  if (!teamId) throw new Error('No team on this account.');
  if (useDevStore(session)) return (await devGetPolicy(teamId))!;
  const res = await apiFetch(`/api/teams/${teamId}/merge-policies`, session.token, { method: 'GET' });
  if (res.status === 404 || res.status === 501) return (await devGetPolicy(teamId))!;
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Policy fetch failed (${res.status}): ${body || res.statusText}`);
  }
  return (await res.json()) as OrgPolicyDocument;
}
