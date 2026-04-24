import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import environmentsRouter from './routes/environments.js';
import policyRouter from './routes/policy.js';
import pipelineRouter from './routes/pipeline.js';
import appgwRouter from './routes/appgw.js';
import ipGroupsRouter from './routes/ipGroups.js';
import settingsRouter from './routes/settings.js';
import wafPolicyRouter from './routes/wafPolicy.js';
import spokeRouter from './routes/spoke.js';

export function createApp() {
  const app = express();

  // Security & parsing
  app.use(helmet());
  app.use(cors({
    origin: env.CLIENT_ORIGIN,
    exposedHeaders: ['X-Blob-ETag'],
  }));
  app.use(express.json({ limit: '2mb' }));

  // Health check (no auth)
  app.get('/health', (_req, res) => res.json({ status: 'ok' }));

  // API routes
  app.use('/api/environments', environmentsRouter);
  app.use('/api/policy', policyRouter);
  app.use('/api/pipeline', pipelineRouter);
  app.use('/api/appgw', appgwRouter);
  app.use('/api/ipgroups', ipGroupsRouter);
  app.use('/api/settings', settingsRouter);
  app.use('/api/waf-policy', wafPolicyRouter);
  app.use('/api/spoke', spokeRouter);

  return app;
}
