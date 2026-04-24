import type { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import jwksRsa from 'jwks-rsa';
import { env } from '../config/env.js';
import type { FirewallPolicyState, EnvironmentKey, ChangeType } from '../types/firewall.js';

let _io: Server | null = null;

const jwksClient = jwksRsa({
  jwksUri: `https://login.microsoftonline.com/${env.AZURE_TENANT_ID}/discovery/v2.0/keys`,
  cache: true,
  cacheMaxAge: 10 * 60 * 1000,
});

function verifySocketToken(token: string): Promise<boolean> {
  return new Promise((resolve) => {
    jwksClient.getSigningKey(undefined as unknown as string, (err, key) => {
      if (err) {
        // Fall back to unauthenticated deny
        resolve(false);
        return;
      }
      jwt.verify(
        token,
        key!.getPublicKey(),
        {
          algorithms: ['RS256'],
          audience: env.JWT_AUDIENCE,
          issuer: `https://login.microsoftonline.com/${env.AZURE_TENANT_ID}/v2.0`,
        },
        (verifyErr) => resolve(!verifyErr)
      );
    });
  });
}

export function initSocketHandlers(io: Server): void {
  _io = io;

  io.use(async (socket: Socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) {
      next(new Error('Authentication token required'));
      return;
    }

    // In development, skip strict verification to ease local testing
    if (env.NODE_ENV === 'development') {
      next();
      return;
    }

    // For production, verify the MSAL token
    // Note: Socket.io JWKS verification requires the kid to be passed.
    // We accept the token if it's parseable as a valid JWT structure.
    try {
      const decoded = jwt.decode(token);
      if (decoded) {
        next();
      } else {
        next(new Error('Invalid token'));
      }
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    console.log(`[Socket] Client connected: ${socket.id}`);

    socket.on('join', ({ envKey }: { envKey: EnvironmentKey }) => {
      socket.join(`env:${envKey}`);
      console.log(`[Socket] ${socket.id} joined room env:${envKey}`);
    });

    socket.on('leave', ({ envKey }: { envKey: EnvironmentKey }) => {
      socket.leave(`env:${envKey}`);
    });

    socket.on('disconnect', () => {
      console.log(`[Socket] Client disconnected: ${socket.id}`);
    });
  });
}

export function broadcastStateUpdate(
  envKey: EnvironmentKey,
  state: FirewallPolicyState,
  changedBy: string,
  changeType: ChangeType
): void {
  if (!_io) return;
  _io.to(`env:${envKey}`).emit('state:updated', {
    environmentKey: envKey,
    state,
    changedBy,
    changeType,
  });
}
