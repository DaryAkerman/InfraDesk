import { env } from '../config/env.js';
import type { PipelineConfig } from '../config/pipelines.js';

const ADO_API_VERSION = '7.1';

export interface BuildInfo {
  id: number;
  status: string;
  url: string;
  webUrl: string;
}

function authHeader(): string {
  if (!env.AZURE_DEVOPS_PAT) {
    throw new Error('AZURE_DEVOPS_PAT is not set. Add it to server/.env and restart the server.');
  }
  // Azure DevOps PAT auth: Basic base64(":PAT")
  return `Basic ${Buffer.from(`:${env.AZURE_DEVOPS_PAT}`).toString('base64')}`;
}

function adoBaseUrl(cfg: PipelineConfig): string {
  const proj = encodeURIComponent(cfg.project);
  return `https://dev.azure.com/${cfg.organization}/${proj}/_apis`;
}

function buildWebUrl(cfg: PipelineConfig, buildId: number): string {
  const proj = encodeURIComponent(cfg.project);
  return `https://dev.azure.com/${cfg.organization}/${proj}/_build/results?buildId=${buildId}`;
}

/**
 * Returns all in-progress or queued builds for the given definition.
 */
export async function getRunningBuilds(cfg: PipelineConfig): Promise<BuildInfo[]> {
  const url =
    `${adoBaseUrl(cfg)}/build/builds` +
    `?definitions=${cfg.definitionId}` +
    `&statusFilter=inProgress,notStarted` +
    `&api-version=${ADO_API_VERSION}`;

  const res = await fetch(url, {
    headers: { Authorization: authHeader(), Accept: 'application/json' },
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Azure DevOps API error ${res.status}: ${text}`);
  }
  if (!res.headers.get('content-type')?.includes('application/json')) {
    throw new Error(`Unexpected response from Azure DevOps (got HTML — proxy may be intercepting the request). Status: ${res.status}`);
  }

  const body = JSON.parse(text) as { value: Array<{ id: number; status: string; url: string }> };
  return body.value.map((b) => ({
    id: b.id,
    status: b.status,
    url: b.url,
    webUrl: buildWebUrl(cfg, b.id),
  }));
}

/**
 * Queues a new build run for the given definition.
 * Returns the created build info.
 */
export async function queueBuild(cfg: PipelineConfig): Promise<BuildInfo> {
  const url = `${adoBaseUrl(cfg)}/build/builds?api-version=${ADO_API_VERSION}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: authHeader(),
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ definition: { id: cfg.definitionId } }),
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Azure DevOps API error ${res.status}: ${text}`);
  }
  if (!res.headers.get('content-type')?.includes('application/json')) {
    throw new Error(`Unexpected response from Azure DevOps (got HTML — proxy may be intercepting the request). Status: ${res.status}`);
  }

  const b = JSON.parse(text) as { id: number; status: string; url: string };
  return {
    id: b.id,
    status: b.status,
    url: b.url,
    webUrl: buildWebUrl(cfg, b.id),
  };
}

/**
 * Queues a new YAML pipeline run with runtime variables using the Pipelines API.
 * Uses /pipelines/{id}/runs which reliably injects variables into YAML pipelines,
 * unlike the Build API which requires variables to be marked "settable at queue time".
 */
export async function queueBuildWithVariables(
  cfg: PipelineConfig,
  variables: Record<string, string>,
): Promise<BuildInfo> {
  const proj = encodeURIComponent(cfg.project);
  const url = `https://dev.azure.com/${cfg.organization}/${proj}/_apis/pipelines/${cfg.definitionId}/runs?api-version=${ADO_API_VERSION}`;

  const adoVariables: Record<string, { value: string; isSecret: boolean }> = {};
  for (const [k, v] of Object.entries(variables)) {
    adoVariables[k] = { value: v, isSecret: false };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: authHeader(),
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ variables: adoVariables }),
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Azure DevOps API error ${res.status}: ${text}`);
  }
  if (!res.headers.get('content-type')?.includes('application/json')) {
    throw new Error(`Unexpected response from Azure DevOps (got HTML — proxy may be intercepting the request). Status: ${res.status}`);
  }

  // Pipelines API returns { id, state, _links: { web: { href } } }
  const run = JSON.parse(text) as {
    id: number;
    state: string;
    _links?: { web?: { href?: string } };
  };
  const webUrl = run._links?.web?.href ?? buildWebUrl(cfg, run.id);
  return {
    id: run.id,
    status: run.state,
    url: webUrl,
    webUrl,
  };
}
