import { Router } from 'express';
import type { Request, Response } from 'express';
import { requireAuth } from '../auth/jwtMiddleware.js';
import { SPOKE_PIPELINES } from '../config/pipelines.js';
import { getRunningBuilds, queueBuildWithVariables } from '../services/pipelineService.js';
import type { EnvironmentKey } from '../types/firewall.js';

const router = Router({ mergeParams: true });

function getEnvKey(req: Request): EnvironmentKey {
  return String(req.params['envKey']) as EnvironmentKey;
}

function getClassification(envKey: EnvironmentKey): string {
  return envKey === 'pp-prd-safe' ? 'safe' : 'public';
}

/**
 * GET /api/spoke/:envKey/status
 * Returns whether the spoke creation pipeline is currently running.
 */
router.get('/:envKey/status', requireAuth, async (req: Request, res: Response) => {
  const envKey = getEnvKey(req);
  const cfg = SPOKE_PIPELINES[envKey];

  if (!cfg) {
    res.status(404).json({ error: `No spoke pipeline configured for environment: ${envKey}` });
    return;
  }

  try {
    const running = await getRunningBuilds(cfg);
    if (running.length > 0) {
      res.json({ isRunning: true, buildId: running[0].id, buildUrl: running[0].webUrl });
    } else {
      res.json({ isRunning: false });
    }
  } catch (err) {
    console.error('[spoke] status error:', err);
    res.status(502).json({ error: (err as Error).message });
  }
});

interface SpokeRunPayload {
  workspace: string;
  subscription_id: string;
  address_space: string;
  fw_address: string;
  env: string;
}

/**
 * POST /api/spoke/:envKey/run
 * Queues a spoke creation pipeline run with the provided Terraform variables.
 * Returns 409 if a run is already in progress.
 */
router.post('/:envKey/run', requireAuth, async (req: Request, res: Response) => {
  const envKey = getEnvKey(req);
  const cfg = SPOKE_PIPELINES[envKey];

  if (!cfg) {
    res.status(404).json({ error: `No spoke pipeline configured for environment: ${envKey}` });
    return;
  }

  const { workspace, subscription_id, address_space, fw_address, env } = req.body as SpokeRunPayload;

  if (!workspace || !subscription_id || !address_space || !fw_address || !env) {
    res.status(400).json({ error: 'Missing required fields: workspace, subscription_id, address_space, fw_address, env' });
    return;
  }

  try {
    const running = await getRunningBuilds(cfg);
    if (running.length > 0) {
      res.status(409).json({
        error: 'A spoke pipeline run is already in progress. Wait for it to finish before starting a new one.',
        buildId: running[0].id,
        buildUrl: running[0].webUrl,
      });
      return;
    }

    const variables: Record<string, string> = {
      workspace,
      subscription_id,
      address_space,
      fw_address,
      env,
      classification: getClassification(envKey),
    };

    const build = await queueBuildWithVariables(cfg, variables);
    res.status(201).json({ buildId: build.id, buildUrl: build.webUrl });
  } catch (err) {
    console.error('[spoke] run error:', err);
    res.status(502).json({ error: (err as Error).message });
  }
});

export default router;
