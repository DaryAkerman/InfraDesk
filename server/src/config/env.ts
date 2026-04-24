import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = z.object({
  AZURE_TENANT_ID: z.string().min(1, 'AZURE_TENANT_ID is required'),
  JWT_AUDIENCE: z.string().optional().default(''),

  // When true: skip JWT audience/signature validation (local dev only, never use in prod)
  SKIP_AUTH: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),

  // When USE_LOCAL_STORAGE=true these are not needed
  USE_LOCAL_STORAGE: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),
  LOCAL_STORAGE_PATH: z.string().optional().default('./testing'),

  // ─── Environment 1 (e.g. Dev) ─────────────────────────────────────────────
  ENV_LABEL_1:                    z.string().optional().default('Dev'),
  ENV_TFVARS_1:                   z.string().optional().default('dev.tfvars'),
  AZURE_STORAGE_ACCOUNT_URL_ENV1: z.string().optional().default(''),
  BLOB_CONTAINER_NAME_ENV1:       z.string().optional().default(''),
  POLICY_ENV1:                    z.string().optional().default(''),
  POLICY_NAME_ENV1:               z.string().optional().default(''),
  FW_ADDRESS_ENV1:                z.string().optional().default(''),
  SPOKE_ENV_OPTIONS_ENV1:         z.string().optional().default('dev'),
  CLASSIFICATION_ENV1:            z.string().optional().default('public'),
  PIPELINE_ID_ENV1:               z.coerce.number().optional().default(0),
  SPOKE_PIPELINE_ID_ENV1:         z.coerce.number().optional().default(0),

  // ─── Environment 2 (e.g. Staging + Production) ────────────────────────────
  ENV_LABEL_2:                    z.string().optional().default('Staging + Production'),
  ENV_TFVARS_2:                   z.string().optional().default('pp-prd.tfvars'),
  AZURE_STORAGE_ACCOUNT_URL_ENV2: z.string().optional().default(''),
  BLOB_CONTAINER_NAME_ENV2:       z.string().optional().default(''),
  POLICY_ENV2:                    z.string().optional().default(''),
  POLICY_NAME_ENV2:               z.string().optional().default(''),
  FW_ADDRESS_ENV2:                z.string().optional().default(''),
  SPOKE_ENV_OPTIONS_ENV2:         z.string().optional().default('staging,prod'),
  CLASSIFICATION_ENV2:            z.string().optional().default('public'),
  PIPELINE_ID_ENV2:               z.coerce.number().optional().default(0),
  SPOKE_PIPELINE_ID_ENV2:         z.coerce.number().optional().default(0),

  // ─── Environment 3 (e.g. Staging + Production Safe) ───────────────────────
  ENV_LABEL_3:                    z.string().optional().default('Staging + Production (Safe)'),
  ENV_TFVARS_3:                   z.string().optional().default('pp-prd-safe.tfvars'),
  AZURE_STORAGE_ACCOUNT_URL_ENV3: z.string().optional().default(''),
  BLOB_CONTAINER_NAME_ENV3:       z.string().optional().default(''),
  POLICY_ENV3:                    z.string().optional().default(''),
  POLICY_NAME_ENV3:               z.string().optional().default(''),
  FW_ADDRESS_ENV3:                z.string().optional().default(''),
  SPOKE_ENV_OPTIONS_ENV3:         z.string().optional().default('staging,prod'),
  CLASSIFICATION_ENV3:            z.string().optional().default('safe'),
  PIPELINE_ID_ENV3:               z.coerce.number().optional().default(0),
  SPOKE_PIPELINE_ID_ENV3:         z.coerce.number().optional().default(0),

  // AES-256-CBC encryption password for blobs (OpenSSL-compatible). Leave empty to disable.
  BLOB_ENCRYPTION_PASSWORD: z.string().optional().default(''),

  PORT: z.coerce.number().default(3000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),

  // ─── Azure DevOps ──────────────────────────────────────────────────────────
  // Organization and project that hosts your Terraform pipelines.
  ADO_ORGANIZATION: z.string().optional().default(''),
  ADO_PROJECT:      z.string().optional().default(''),
  // PAT for triggering pipelines. Scope: Build: Read & execute
  AZURE_DEVOPS_PAT: z.string().optional().default(''),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables:');
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
