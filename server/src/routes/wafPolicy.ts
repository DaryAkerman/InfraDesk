import { Router } from 'express';
import type { Request, Response } from 'express';
import { requireAuth, getUserDisplayName } from '../auth/jwtMiddleware.js';
import * as svc from '../services/wafPolicyService.js';
import type { EnvironmentKey } from '../types/firewall.js';
import type { SaveWafPolicyPayload } from '../types/wafPolicy.js';

const router = Router({ mergeParams: true });

function getEnvKey(req: Request): EnvironmentKey {
  return String(req.params['envKey']) as EnvironmentKey;
}

function getEtag(req: Request): string {
  return (req.headers['x-blob-etag'] as string) ?? '';
}

// ─── GET /api/waf-policy/:envKey ──────────────────────────────────────────────

router.get('/:envKey', requireAuth, async (req: Request, res: Response) => {
  try {
    const state = await svc.loadWafPolicy(getEnvKey(req));
    res.setHeader('X-Blob-ETag', state.etag);
    res.json(state);
  } catch (err) {
    console.error('[GET waf-policy]', err);
    res.status(500).json({ error: 'Failed to load WAF policy', detail: String(err) });
  }
});

// ─── PUT /api/waf-policy/:envKey ──────────────────────────────────────────────

router.put('/:envKey', requireAuth, async (req: Request, res: Response) => {
  try {
    const payload = req.body as SaveWafPolicyPayload;

    if (!payload?.config || typeof payload.config !== 'object') {
      res.status(400).json({ error: 'Invalid payload: config is required' });
      return;
    }

    if (!payload.config.policy_settings) {
      res.status(400).json({ error: 'Invalid payload: policy_settings is required' });
      return;
    }

    const state = await svc.saveWafPolicy(
      getEnvKey(req),
      payload.config,
      getEtag(req),
      getUserDisplayName(req)
    );
    res.setHeader('X-Blob-ETag', state.etag);
    res.json(state);
  } catch (err) {
    if (err instanceof svc.BlobConflictError) {
      res.status(409).json({ error: err.message });
      return;
    }
    console.error('[PUT waf-policy]', err);
    res.status(500).json({ error: 'Failed to save WAF policy', detail: String(err) });
  }
});

export default router;
