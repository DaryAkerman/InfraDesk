import { Router } from 'express';
import type { Request, Response } from 'express';
import { requireAuth } from '../auth/jwtMiddleware.js';
import { PIPELINES } from '../config/pipelines.js';
import { getRunningBuilds, queueBuild } from '../services/pipelineService.js';
import type { EnvironmentKey } from '../types/firewall.js';

const router = Router({ mergeParams: true });

function getEnvKey(req: Request): EnvironmentKey {
  return String(req.params['envKey']) as EnvironmentKey;
}

/**
 * GET /api/pipeline/:envKey/status
 * Returns whether the pipeline for this environment is currently running.
 */
router.get('/:envKey/status', requireAuth, async (req: Request, res: Response) => {
  const envKey = getEnvKey(req);
  const cfg = PIPELINES[envKey];

  if (!cfg) {
    res.status(404).json({ error: `No pipeline configured for environment: ${envKey}` });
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
    console.error('[pipeline] status error:', err);
    res.status(502).json({ error: (err as Error).message });
  }
});

/**
 * POST /api/pipeline/:envKey/run
 * Queues a pipeline run. Returns 409 if a run is already in progress.
 */
router.post('/:envKey/run', requireAuth, async (req: Request, res: Response) => {
  const envKey = getEnvKey(req);
  const cfg = PIPELINES[envKey];

  if (!cfg) {
    res.status(404).json({ error: `No pipeline configured for environment: ${envKey}` });
    return;
  }

  try {
    const running = await getRunningBuilds(cfg);
    if (running.length > 0) {
      res.status(409).json({
        error: 'A pipeline run is already in progress. Wait for it to finish before starting a new one.',
        buildId: running[0].id,
        buildUrl: running[0].webUrl,
      });
      return;
    }

    const build = await queueBuild(cfg);
    res.status(201).json({ buildId: build.id, buildUrl: build.webUrl });
  } catch (err) {
    console.error('[pipeline] run error:', err);
    res.status(502).json({ error: (err as Error).message });
  }
});

export default router;
