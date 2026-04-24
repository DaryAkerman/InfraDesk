import { Router } from 'express';
import type { Request, Response } from 'express';
import { requireAuth, getUserDisplayName } from '../auth/jwtMiddleware.js';
import * as ipGroupSvc from '../services/ipGroupService.js';
import { validateIpGroup } from '../services/ipGroupValidationService.js';
import type { EnvironmentKey } from '../types/ipGroup.js';
import type { IpGroup } from '../types/ipGroup.js';

const router = Router({ mergeParams: true });

function getEnvKey(req: Request): EnvironmentKey {
  return String(req.params['envKey']) as EnvironmentKey;
}

function getGroupName(req: Request): string {
  return decodeURIComponent(String(req.params['groupName']));
}

function getEtag(req: Request): string {
  return (req.headers['x-blob-etag'] as string) ?? '';
}

// ─── GET /api/ipgroups/:envKey ────────────────────────────────────────────────

router.get('/:envKey', requireAuth, async (req: Request, res: Response) => {
  try {
    const state = await ipGroupSvc.loadIpGroups(getEnvKey(req));
    res.setHeader('X-Blob-ETag', state.etag);
    res.json(state);
  } catch (err) {
    console.error('[GET ipgroups]', err);
    res.status(500).json({ error: 'Failed to load IP groups', detail: String(err) });
  }
});

// ─── POST /api/ipgroups/:envKey/group ─────────────────────────────────────────

router.post('/:envKey/group', requireAuth, async (req: Request, res: Response) => {
  try {
    const envKey = getEnvKey(req);
    const current = await ipGroupSvc.loadIpGroups(envKey);
    const group = req.body as IpGroup;

    const errors = validateIpGroup(group, current.groups);
    if (errors.length > 0) {
      res.status(422).json({ errors });
      return;
    }

    const state = await ipGroupSvc.createIpGroup(envKey, group, getEtag(req), getUserDisplayName(req));
    res.setHeader('X-Blob-ETag', state.etag);
    res.status(201).json(state);
  } catch (err) {
    if (err instanceof ipGroupSvc.BlobConflictError) {
      res.status(409).json({ error: err.message });
      return;
    }
    console.error('[POST ipgroups]', err);
    res.status(500).json({ error: 'Failed to create IP group', detail: String(err) });
  }
});

// ─── PUT /api/ipgroups/:envKey/group/:groupName ───────────────────────────────

router.put('/:envKey/group/:groupName', requireAuth, async (req: Request, res: Response) => {
  try {
    const envKey = getEnvKey(req);
    const groupName = getGroupName(req);
    const current = await ipGroupSvc.loadIpGroups(envKey);
    const { addresses } = req.body as { addresses: string[] };

    // Validate using a synthetic group (name stays the same)
    const group: IpGroup = { name: groupName, addresses };
    const errors = validateIpGroup(group, current.groups, groupName);
    if (errors.length > 0) {
      res.status(422).json({ errors });
      return;
    }

    const state = await ipGroupSvc.updateIpGroup(envKey, groupName, addresses, getEtag(req), getUserDisplayName(req));
    res.setHeader('X-Blob-ETag', state.etag);
    res.json(state);
  } catch (err) {
    if (err instanceof ipGroupSvc.BlobConflictError) {
      res.status(409).json({ error: err.message });
      return;
    }
    console.error('[PUT ipgroups]', err);
    res.status(500).json({ error: 'Failed to update IP group', detail: String(err) });
  }
});

// ─── DELETE /api/ipgroups/:envKey/group/:groupName ────────────────────────────

router.delete('/:envKey/group/:groupName', requireAuth, async (req: Request, res: Response) => {
  try {
    const envKey = getEnvKey(req);
    const groupName = getGroupName(req);
    const state = await ipGroupSvc.deleteIpGroup(envKey, groupName, getEtag(req), getUserDisplayName(req));
    res.setHeader('X-Blob-ETag', state.etag);
    res.json(state);
  } catch (err) {
    if (err instanceof ipGroupSvc.BlobConflictError) {
      res.status(409).json({ error: err.message });
      return;
    }
    console.error('[DELETE ipgroups]', err);
    res.status(500).json({ error: 'Failed to delete IP group', detail: String(err) });
  }
});

export default router;
