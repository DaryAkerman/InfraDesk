import { env } from './env.js';
import type { EnvironmentKey } from '../types/firewall.js';

export interface PipelineConfig {
  organization: string;
  project: string;
  definitionId: number;
}

function buildPipelineConfig(definitionId: number): PipelineConfig | undefined {
  if (!definitionId || !env.ADO_ORGANIZATION || !env.ADO_PROJECT) return undefined;
  return { organization: env.ADO_ORGANIZATION, project: env.ADO_PROJECT, definitionId };
}

/**
 * Azure DevOps pipeline definitions per environment.
 * Set ADO_ORGANIZATION, ADO_PROJECT, and PIPELINE_ID_* in your .env to enable.
 */
export const PIPELINES: Partial<Record<EnvironmentKey, PipelineConfig>> = Object.fromEntries(
  [
    ['dev',          env.PIPELINE_ID_ENV1],
    ['pp-prd',       env.PIPELINE_ID_ENV2],
    ['pp-prd-safe',  env.PIPELINE_ID_ENV3],
  ]
    .map(([key, id]) => [key, buildPipelineConfig(id as number)])
    .filter(([, cfg]) => cfg !== undefined),
);

/**
 * Spoke creation pipeline definitions per environment.
 * Set SPOKE_PIPELINE_ID_* in your .env to enable.
 */
export const SPOKE_PIPELINES: Partial<Record<EnvironmentKey, PipelineConfig>> = Object.fromEntries(
  [
    ['dev',          env.SPOKE_PIPELINE_ID_ENV1],
    ['pp-prd',       env.SPOKE_PIPELINE_ID_ENV2],
    ['pp-prd-safe',  env.SPOKE_PIPELINE_ID_ENV3],
  ]
    .map(([key, id]) => [key, buildPipelineConfig(id as number)])
    .filter(([, cfg]) => cfg !== undefined),
);
