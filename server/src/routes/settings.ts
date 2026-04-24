import { Router } from 'express';
import type { Request, Response } from 'express';
import { requireAuth, getUserDisplayName } from '../auth/jwtMiddleware.js';
import * as svc from '../services/settingsService.js';
import type { EnvironmentKey } from '../types/firewall.js';
import type { GeneralSetting, SaveSettingsPayload } from '../types/settings.js';

const router = Router({ mergeParams: true });

const FQDN_RE = /^[a-zA-Z0-9][a-zA-Z0-9\-.]*\.[a-zA-Z]{2,}$/;
const PRIVATE_DNS_ZONE_RE = /^(privatelink\.|[a-z0-9\-]+\.)[a-zA-Z0-9\-.]+\.[a-zA-Z]{2,}$/;

function getEnvKey(req: Request): EnvironmentKey {
  return String(req.params['envKey']) as EnvironmentKey;
}

function getEtag(req: Request): string {
  return (req.headers['x-blob-etag'] as string) ?? '';
}

// ─── Validation ───────────────────────────────────────────────────────────────

interface ValidationError {
  field: string;
  message: string;
}

function validateSettings(settings: GeneralSetting[]): ValidationError[] {
  const errors: ValidationError[] = [];

  for (const setting of settings) {
    const field = setting.key;

    if (setting.type === 'string_list') {
      const list = setting.value as string[];

      // Check for duplicates
      const seen = new Set<string>();
      for (const item of list) {
        if (!item.trim()) {
          errors.push({ field, message: `"${field}": entries must not be empty` });
          break;
        }
        if (seen.has(item)) {
          errors.push({ field, message: `"${field}": duplicate entry "${item}"` });
          break;
        }
        seen.add(item);
      }

      // Per-key validation
      if (field === 'private_dns_zones') {
        for (const zone of list) {
          if (!FQDN_RE.test(zone)) {
            errors.push({ field, message: `"${zone}" is not a valid DNS zone name` });
          }
        }
      }
    }

    if (setting.type === 'string') {
      const val = setting.value as string;
      if (field !== 'location' && val.trim() === '') {
        errors.push({ field, message: `"${field}" must not be empty` });
      }
    }

    if (setting.type === 'number') {
      if (isNaN(Number(setting.value))) {
        errors.push({ field, message: `"${field}" must be a number` });
      }
    }
  }

  return errors;
}

// ─── GET /api/settings/:envKey ────────────────────────────────────────────────

router.get('/:envKey', requireAuth, async (req: Request, res: Response) => {
  try {
    const state = await svc.loadSettings(getEnvKey(req));
    res.setHeader('X-Blob-ETag', state.etag);
    res.json(state);
  } catch (err) {
    console.error('[GET settings]', err);
    res.status(500).json({ error: 'Failed to load settings', detail: String(err) });
  }
});

// ─── PUT /api/settings/:envKey ────────────────────────────────────────────────

router.put('/:envKey', requireAuth, async (req: Request, res: Response) => {
  try {
    const payload = req.body as SaveSettingsPayload;

    if (!Array.isArray(payload?.settings)) {
      res.status(400).json({ error: 'Invalid payload: settings must be an array' });
      return;
    }

    const errors = validateSettings(payload.settings);
    if (errors.length > 0) {
      res.status(422).json({ errors });
      return;
    }

    const state = await svc.saveSettings(
      getEnvKey(req),
      payload.settings,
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
    console.error('[PUT settings]', err);
    res.status(500).json({ error: 'Failed to save settings', detail: String(err) });
  }
});

export default router;
