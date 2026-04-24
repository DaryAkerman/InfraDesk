import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import jwksRsa from 'jwks-rsa';
import { env } from '../config/env.js';

declare global {
  namespace Express {
    interface Request {
      user?: {
        oid: string;
        upn?: string;
        preferred_username?: string;
        name?: string;
        tid: string;
      };
    }
  }
}

const jwksClient = jwksRsa({
  jwksUri: `https://login.microsoftonline.com/${env.AZURE_TENANT_ID}/discovery/v2.0/keys`,
  cache: true,
  cacheMaxEntries: 5,
  cacheMaxAge: 10 * 60 * 1000,
  rateLimit: true,
  jwksRequestsPerMinute: 5,
});

function getSigningKey(header: jwt.JwtHeader, callback: jwt.SigningKeyCallback): void {
  jwksClient.getSigningKey(header.kid ?? '', (err, key) => {
    if (err) return callback(err);
    callback(null, key?.getPublicKey());
  });
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  // ── Dev bypass: skip signature/audience validation ────────────────────────
  if (env.SKIP_AUTH) {
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      // Decode without verifying — still extracts name/email from the token
      const decoded = jwt.decode(authHeader.slice(7));
      if (decoded && typeof decoded === 'object') {
        req.user = decoded as Request['user'];
      }
    }
    if (!req.user) {
      req.user = { oid: 'dev-user', name: 'Dev User', tid: env.AZURE_TENANT_ID };
    }
    next();
    return;
  }

  // ── Production: full JWT validation ──────────────────────────────────────
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or invalid Authorization header' });
    return;
  }

  const token = authHeader.slice(7);

  jwt.verify(
    token,
    getSigningKey,
    {
      algorithms: ['RS256'],
      audience: env.JWT_AUDIENCE,
      issuer: [
        `https://login.microsoftonline.com/${env.AZURE_TENANT_ID}/v2.0`,
        `https://sts.windows.net/${env.AZURE_TENANT_ID}/`,
      ],
    },
    (err, decoded) => {
      if (err) {
        console.error('[JWT] Verification failed:', err.message);
        res.status(403).json({ error: 'Invalid or expired token', detail: err.message });
        return;
      }
      req.user = decoded as Request['user'];
      next();
    }
  );
}

export function getUserDisplayName(req: Request): string {
  return (
    req.user?.name ??
    req.user?.preferred_username ??
    req.user?.upn ??
    req.user?.oid ??
    'Unknown user'
  );
}
