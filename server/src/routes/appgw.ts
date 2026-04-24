import { Router } from 'express';
import type { Request, Response } from 'express';
import { requireAuth, getUserDisplayName } from '../auth/jwtMiddleware.js';
import * as appGw from '../services/appGwService.js';
import { validateEntry } from '../services/appGwValidationService.js';
import type { EnvironmentKey } from '../types/appgw.js';
import type { AppGwEntry } from '../types/appgw.js';

const router = Router({ mergeParams: true });

function getEnvKey(req: Request): EnvironmentKey {
  return String(req.params['envKey']) as EnvironmentKey;
}

function param(req: Request, key: string): string {
  return String(req.params[key]);
}

function getEtag(req: Request): string {
  return (req.headers['x-blob-etag'] as string) ?? '';
}

// ─── GET /api/appgw/:envKey ───────────────────────────────────────────────────

router.get('/:envKey', requireAuth, async (req: Request, res: Response) => {
  try {
    const state = await appGw.loadAppGw(getEnvKey(req));
    res.setHeader('X-Blob-ETag', state.etag);
    res.json(state);
  } catch (err) {
    console.error('[GET appgw]', err);
    res.status(500).json({ error: 'Failed to load AppGW configuration', detail: String(err) });
  }
});

// ─── POST /api/appgw/:envKey/entry ────────────────────────────────────────────

router.post('/:envKey/entry', requireAuth, async (req: Request, res: Response) => {
  try {
    const envKey = getEnvKey(req);
    const current = await appGw.loadAppGw(envKey);
    const entry = req.body as AppGwEntry;

    const errors = validateEntry(entry, current.entries);
    if (errors.length > 0) {
      res.status(422).json({ errors });
      return;
    }

    const state = await appGw.createEntry(envKey, entry, getEtag(req), getUserDisplayName(req));
    res.setHeader('X-Blob-ETag', state.etag);
    res.status(201).json(state);
  } catch (err) {
    if (err instanceof appGw.BlobConflictError) {
      res.status(409).json({ error: err.message });
      return;
    }
    console.error('[POST appgw entry]', err);
    res.status(500).json({ error: 'Failed to create AppGW entry', detail: String(err) });
  }
});

// ─── PUT /api/appgw/:envKey/entry/:entryKey ───────────────────────────────────

router.put('/:envKey/entry/:entryKey', requireAuth, async (req: Request, res: Response) => {
  try {
    const envKey = getEnvKey(req);
    const entryKey = decodeURIComponent(param(req, 'entryKey'));
    const current = await appGw.loadAppGw(envKey);

    const entry: AppGwEntry = { key: entryKey, ...(req.body as Omit<AppGwEntry, 'key'>) };

    const errors = validateEntry(entry, current.entries, entryKey);
    if (errors.length > 0) {
      res.status(422).json({ errors });
      return;
    }

    const state = await appGw.updateEntry(envKey, entryKey, req.body as Omit<AppGwEntry, 'key'>, getEtag(req), getUserDisplayName(req));
    res.setHeader('X-Blob-ETag', state.etag);
    res.json(state);
  } catch (err) {
    if (err instanceof appGw.BlobConflictError) {
      res.status(409).json({ error: err.message });
      return;
    }
    console.error('[PUT appgw entry]', err);
    res.status(500).json({ error: 'Failed to update AppGW entry', detail: String(err) });
  }
});

// ─── DELETE /api/appgw/:envKey/entry/:entryKey ────────────────────────────────

router.delete('/:envKey/entry/:entryKey', requireAuth, async (req: Request, res: Response) => {
  try {
    const envKey = getEnvKey(req);
    const entryKey = decodeURIComponent(param(req, 'entryKey'));
    const state = await appGw.deleteEntry(envKey, entryKey, getEtag(req), getUserDisplayName(req));
    res.setHeader('X-Blob-ETag', state.etag);
    res.json(state);
  } catch (err) {
    if (err instanceof appGw.BlobConflictError) {
      res.status(409).json({ error: err.message });
      return;
    }
    console.error('[DELETE appgw entry]', err);
    res.status(500).json({ error: 'Failed to delete AppGW entry', detail: String(err) });
  }
});

export default router;
