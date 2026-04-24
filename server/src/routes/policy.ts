import { Router } from 'express';
import type { Request, Response } from 'express';
import { requireAuth, getUserDisplayName } from '../auth/jwtMiddleware.js';
import * as fw from '../services/firewallService.js';
import {
  validateCreateRcg,
  findPriorityConflict,
  validateRuleMatchesCollectionType,
  validateRuleFields,
  validateSlug,
  findRcgNameConflict,
  findRcNameConflict,
  findRcPriorityConflict,
  findRuleNameConflict,
  type ValidationError,
} from '../services/validationService.js';
import { broadcastStateUpdate } from '../socket/socketHandlers.js';
import type { EnvironmentKey, AnyRule } from '../types/firewall.js';

const router = Router({ mergeParams: true });

function getEnvKey(req: Request): EnvironmentKey {
  return String(req.params['envKey']) as EnvironmentKey;
}

/** Safe string extraction from req.params (compatible with @types/express v5) */
function param(req: Request, key: string): string {
  return String(req.params[key]);
}

function getEtag(req: Request): string {
  return (req.headers['x-blob-etag'] as string) ?? '';
}

// ─── GET /api/policy/:envKey ──────────────────────────────────────────────────

router.get('/:envKey', requireAuth, async (req: Request, res: Response) => {
  try {
    const state = await fw.loadPolicy(getEnvKey(req));
    res.setHeader('X-Blob-ETag', state.etag);
    res.json(state);
  } catch (err) {
    console.error('[GET policy]', err);
    res.status(500).json({ error: 'Failed to load policy', detail: String(err) });
  }
});

// ─── POST /api/policy/:envKey/rcg ─────────────────────────────────────────────

router.post('/:envKey/rcg', requireAuth, async (req: Request, res: Response) => {
  try {
    const envKey = getEnvKey(req);
    const current = await fw.loadPolicy(envKey);

    const errors = validateCreateRcg(req.body, current.rcgs);

    // Name uniqueness check
    const rcgName = req.body.rule_collection_group_name as string | undefined;
    if (rcgName && findRcgNameConflict(current.rcgs, rcgName)) {
      errors.push({ field: 'rule_collection_group_name', message: `A group named "${rcgName}" already exists` });
    }

    if (errors.length > 0) {
      res.status(422).json({ errors });
      return;
    }

    const state = await fw.createRcg(envKey, req.body, getEtag(req), getUserDisplayName(req));
    broadcastStateUpdate(envKey, state, getUserDisplayName(req), 'rcg.created');
    res.setHeader('X-Blob-ETag', state.etag);
    res.status(201).json(state);
  } catch (err) {
    if (err instanceof fw.BlobConflictError) {
      res.status(409).json({ error: err.message });
      return;
    }
    console.error('[POST rcg]', err);
    res.status(500).json({ error: 'Failed to create RCG', detail: String(err) });
  }
});

// ─── PUT /api/policy/:envKey/rcg/:rcgId ───────────────────────────────────────

router.put('/:envKey/rcg/:rcgId', requireAuth, async (req: Request, res: Response) => {
  try {
    const envKey = getEnvKey(req);
    const rcgErrors: ValidationError[] = [];

    const nameVal = req.body.rule_collection_group_name as string | undefined;
    if (nameVal !== undefined) {
      const slugErr = validateSlug(nameVal, 'rule_collection_group_name');
      if (slugErr) rcgErrors.push(slugErr);
    }

    if (req.body.priority !== undefined || nameVal !== undefined) {
      const current = await fw.loadPolicy(envKey);
      if (req.body.priority !== undefined) {
        const conflict = findPriorityConflict(current.rcgs, Number(req.body.priority), param(req, 'rcgId'));
        if (conflict) {
          rcgErrors.push({ field: 'priority', message: `Priority already used by "${conflict}"` });
        }
      }
      if (nameVal) {
        const nameConflict = findRcgNameConflict(current.rcgs, nameVal, param(req, 'rcgId'));
        if (nameConflict) {
          rcgErrors.push({ field: 'rule_collection_group_name', message: `A group named "${nameVal}" already exists` });
        }
      }
    }

    if (rcgErrors.length > 0) {
      res.status(422).json({ errors: rcgErrors });
      return;
    }

    const state = await fw.updateRcg(
      envKey,
      param(req, 'rcgId'),
      req.body,
      getEtag(req),
      getUserDisplayName(req)
    );
    broadcastStateUpdate(envKey, state, getUserDisplayName(req), 'rcg.updated');
    res.setHeader('X-Blob-ETag', state.etag);
    res.json(state);
  } catch (err) {
    if (err instanceof fw.BlobConflictError) {
      res.status(409).json({ error: err.message });
      return;
    }
    console.error('[PUT rcg]', err);
    res.status(500).json({ error: 'Failed to update RCG', detail: String(err) });
  }
});

// ─── DELETE /api/policy/:envKey/rcg/:rcgId ────────────────────────────────────

router.delete('/:envKey/rcg/:rcgId', requireAuth, async (req: Request, res: Response) => {
  try {
    const envKey = getEnvKey(req);
    const state = await fw.deleteRcg(envKey, param(req, 'rcgId'), getEtag(req), getUserDisplayName(req));
    broadcastStateUpdate(envKey, state, getUserDisplayName(req), 'rcg.deleted');
    res.setHeader('X-Blob-ETag', state.etag);
    res.json(state);
  } catch (err) {
    if (err instanceof fw.BlobConflictError) {
      res.status(409).json({ error: err.message });
      return;
    }
    console.error('[DELETE rcg]', err);
    res.status(500).json({ error: 'Failed to delete RCG', detail: String(err) });
  }
});

// ─── POST /api/policy/:envKey/rcg/:rcgId/rc ──────────────────────────────────

router.post('/:envKey/rcg/:rcgId/rc', requireAuth, async (req: Request, res: Response) => {
  try {
    const envKey = getEnvKey(req);
    const rcErrors: ValidationError[] = [];

    const rcName = req.body.name as string | undefined;
    if (!rcName) {
      rcErrors.push({ field: 'name', message: 'Name is required' });
    } else {
      const slugErr = validateSlug(rcName, 'name');
      if (slugErr) rcErrors.push(slugErr);
    }

    const current = await fw.loadPolicy(envKey);
    const rcg = current.rcgs.find((g) => g.id === param(req, 'rcgId'));
    if (rcg) {
      if (rcName && findRcNameConflict(rcg, rcName)) {
        rcErrors.push({ field: 'name', message: `A rule collection named "${rcName}" already exists in this group` });
      }
      const rcPriority = Number(req.body.rule_priority);
      if (!isNaN(rcPriority)) {
        const priorityConflict = findRcPriorityConflict(rcg, rcPriority);
        if (priorityConflict) {
          rcErrors.push({ field: 'rule_priority', message: `Priority ${rcPriority} is already used by "${priorityConflict}" in this group` });
        }
      }
    }

    if (rcErrors.length > 0) {
      res.status(422).json({ errors: rcErrors });
      return;
    }

    const state = await fw.createRc(envKey, param(req, 'rcgId'), req.body, getEtag(req), getUserDisplayName(req));
    broadcastStateUpdate(envKey, state, getUserDisplayName(req), 'rc.created');
    res.setHeader('X-Blob-ETag', state.etag);
    res.status(201).json(state);
  } catch (err) {
    if (err instanceof fw.BlobConflictError) {
      res.status(409).json({ error: err.message });
      return;
    }
    console.error('[POST rc]', err);
    res.status(500).json({ error: 'Failed to create rule collection', detail: String(err) });
  }
});

// ─── PUT /api/policy/:envKey/rcg/:rcgId/rc/:rcId ─────────────────────────────

router.put('/:envKey/rcg/:rcgId/rc/:rcId', requireAuth, async (req: Request, res: Response) => {
  try {
    const envKey = getEnvKey(req);
    const rcErrors: ValidationError[] = [];

    const rcName = req.body.name as string | undefined;
    if (rcName !== undefined) {
      const slugErr = validateSlug(rcName, 'name');
      if (slugErr) rcErrors.push(slugErr);
    }

    const rcPriority = req.body.rule_priority !== undefined ? Number(req.body.rule_priority) : undefined;

    if (rcName || rcPriority !== undefined) {
      const current = await fw.loadPolicy(envKey);
      const rcg = current.rcgs.find((g) => g.id === param(req, 'rcgId'));
      if (rcg) {
        if (rcName && findRcNameConflict(rcg, rcName, param(req, 'rcId'))) {
          rcErrors.push({ field: 'name', message: `A rule collection named "${rcName}" already exists in this group` });
        }
        if (rcPriority !== undefined && !isNaN(rcPriority)) {
          const priorityConflict = findRcPriorityConflict(rcg, rcPriority, param(req, 'rcId'));
          if (priorityConflict) {
            rcErrors.push({ field: 'rule_priority', message: `Priority ${rcPriority} is already used by "${priorityConflict}" in this group` });
          }
        }
      }
    }

    if (rcErrors.length > 0) {
      res.status(422).json({ errors: rcErrors });
      return;
    }

    const state = await fw.updateRc(
      envKey, param(req, 'rcgId'), param(req, 'rcId'), req.body, getEtag(req), getUserDisplayName(req)
    );
    broadcastStateUpdate(envKey, state, getUserDisplayName(req), 'rc.updated');
    res.setHeader('X-Blob-ETag', state.etag);
    res.json(state);
  } catch (err) {
    if (err instanceof fw.BlobConflictError) {
      res.status(409).json({ error: err.message });
      return;
    }
    console.error('[PUT rc]', err);
    res.status(500).json({ error: 'Failed to update rule collection', detail: String(err) });
  }
});

// ─── DELETE /api/policy/:envKey/rcg/:rcgId/rc/:rcId ──────────────────────────

router.delete('/:envKey/rcg/:rcgId/rc/:rcId', requireAuth, async (req: Request, res: Response) => {
  try {
    const envKey = getEnvKey(req);
    const state = await fw.deleteRc(envKey, param(req, 'rcgId'), param(req, 'rcId'), getEtag(req), getUserDisplayName(req));
    broadcastStateUpdate(envKey, state, getUserDisplayName(req), 'rc.deleted');
    res.setHeader('X-Blob-ETag', state.etag);
    res.json(state);
  } catch (err) {
    if (err instanceof fw.BlobConflictError) {
      res.status(409).json({ error: err.message });
      return;
    }
    console.error('[DELETE rc]', err);
    res.status(500).json({ error: 'Failed to delete rule collection', detail: String(err) });
  }
});

// ─── POST /api/policy/:envKey/rcg/:rcgId/rc/:rcId/rule ───────────────────────

router.post('/:envKey/rcg/:rcgId/rc/:rcId/rule', requireAuth, async (req: Request, res: Response) => {
  try {
    const envKey = getEnvKey(req);
    const current = await fw.loadPolicy(envKey);
    const rcg = current.rcgs.find((g) => g.id === param(req, 'rcgId'));
    const rc = rcg?.rule_collections.find((c) => c.id === param(req, 'rcId'));
    if (!rc) {
      res.status(404).json({ error: 'Rule collection not found' });
      return;
    }
    const ruleErrors = [];
    const typeError = validateRuleMatchesCollectionType(req.body, rc.type);
    if (typeError) ruleErrors.push(typeError);

    ruleErrors.push(...validateRuleFields(req.body, rc.type, current.ipGroups));

    const newRuleName = (req.body as Record<string, unknown>).name as string | undefined;
    if (newRuleName && findRuleNameConflict(rc, newRuleName)) {
      ruleErrors.push({ field: 'name', message: `A rule named "${newRuleName}" already exists in this collection` });
    }

    if (ruleErrors.length > 0) {
      res.status(422).json({ errors: ruleErrors });
      return;
    }
    const state = await fw.createRule(
      envKey, param(req, 'rcgId'), param(req, 'rcId'), req.body as AnyRule, getEtag(req), getUserDisplayName(req)
    );
    broadcastStateUpdate(envKey, state, getUserDisplayName(req), 'rule.created');
    res.setHeader('X-Blob-ETag', state.etag);
    res.status(201).json(state);
  } catch (err) {
    if (err instanceof fw.BlobConflictError) {
      res.status(409).json({ error: err.message });
      return;
    }
    console.error('[POST rule]', err);
    res.status(500).json({ error: 'Failed to create rule', detail: String(err) });
  }
});

// ─── PUT /api/policy/:envKey/rcg/:rcgId/rc/:rcId/rule/:ruleName ──────────────

router.put('/:envKey/rcg/:rcgId/rc/:rcId/rule/:ruleName', requireAuth, async (req: Request, res: Response) => {
  try {
    const envKey = getEnvKey(req);
    const current = await fw.loadPolicy(envKey);
    const rcg = current.rcgs.find((g) => g.id === param(req, 'rcgId'));
    const rc = rcg?.rule_collections.find((c) => c.id === param(req, 'rcId'));
    if (!rc) {
      res.status(404).json({ error: 'Rule collection not found' });
      return;
    }
    const ruleErrors = [];
    const typeError = validateRuleMatchesCollectionType(req.body, rc.type);
    if (typeError) ruleErrors.push(typeError);

    ruleErrors.push(...validateRuleFields(req.body, rc.type, current.ipGroups));

    const updatedRuleName = (req.body as Record<string, unknown>).name as string | undefined;
    const currentRuleName = decodeURIComponent(param(req, 'ruleName'));
    if (updatedRuleName && findRuleNameConflict(rc, updatedRuleName, currentRuleName)) {
      ruleErrors.push({ field: 'name', message: `A rule named "${updatedRuleName}" already exists in this collection` });
    }

    if (ruleErrors.length > 0) {
      res.status(422).json({ errors: ruleErrors });
      return;
    }
    const state = await fw.updateRule(
      envKey, param(req, 'rcgId'), param(req, 'rcId'),
      decodeURIComponent(param(req, 'ruleName')),
      req.body as AnyRule, getEtag(req), getUserDisplayName(req)
    );
    broadcastStateUpdate(envKey, state, getUserDisplayName(req), 'rule.updated');
    res.setHeader('X-Blob-ETag', state.etag);
    res.json(state);
  } catch (err) {
    if (err instanceof fw.BlobConflictError) {
      res.status(409).json({ error: err.message });
      return;
    }
    console.error('[PUT rule]', err);
    res.status(500).json({ error: 'Failed to update rule', detail: String(err) });
  }
});

// ─── DELETE /api/policy/:envKey/rcg/:rcgId/rc/:rcId/rule/:ruleName ───────────

router.delete('/:envKey/rcg/:rcgId/rc/:rcId/rule/:ruleName', requireAuth, async (req: Request, res: Response) => {
  try {
    const envKey = getEnvKey(req);
    const state = await fw.deleteRule(
      envKey, param(req, 'rcgId'), param(req, 'rcId'),
      decodeURIComponent(param(req, 'ruleName')),
      getEtag(req), getUserDisplayName(req)
    );
    broadcastStateUpdate(envKey, state, getUserDisplayName(req), 'rule.deleted');
    res.setHeader('X-Blob-ETag', state.etag);
    res.json(state);
  } catch (err) {
    if (err instanceof fw.BlobConflictError) {
      res.status(409).json({ error: err.message });
      return;
    }
    console.error('[DELETE rule]', err);
    res.status(500).json({ error: 'Failed to delete rule', detail: String(err) });
  }
});

export default router;
