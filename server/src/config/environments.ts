import { env } from './env.js';
import type { Environment, EnvironmentKey } from '../types/firewall.js';

export const ENVIRONMENTS: Record<EnvironmentKey, Environment> = {
  'dev': {
    key: 'dev',
    label: env.ENV_LABEL_1 || 'Dev',
    tfvarsFile: env.ENV_TFVARS_1 || 'dev.tfvars',
    policyId: env.POLICY_ENV1,
    policyName: env.POLICY_NAME_ENV1,
    storageAccountUrl: env.AZURE_STORAGE_ACCOUNT_URL_ENV1,
    containerName: env.BLOB_CONTAINER_NAME_ENV1,
    fwAddress: env.FW_ADDRESS_ENV1,
    spokeEnvOptions: env.SPOKE_ENV_OPTIONS_ENV1 ? env.SPOKE_ENV_OPTIONS_ENV1.split(',').map(s => s.trim()) : ['dev'],
    classification: env.CLASSIFICATION_ENV1 || 'public',
  },
  'pp-prd': {
    key: 'pp-prd',
    label: env.ENV_LABEL_2 || 'Staging + Production',
    tfvarsFile: env.ENV_TFVARS_2 || 'pp-prd.tfvars',
    policyId: env.POLICY_ENV2,
    policyName: env.POLICY_NAME_ENV2,
    storageAccountUrl: env.AZURE_STORAGE_ACCOUNT_URL_ENV2,
    containerName: env.BLOB_CONTAINER_NAME_ENV2,
    fwAddress: env.FW_ADDRESS_ENV2,
    spokeEnvOptions: env.SPOKE_ENV_OPTIONS_ENV2 ? env.SPOKE_ENV_OPTIONS_ENV2.split(',').map(s => s.trim()) : ['staging', 'prod'],
    classification: env.CLASSIFICATION_ENV2 || 'public',
  },
  'pp-prd-safe': {
    key: 'pp-prd-safe',
    label: env.ENV_LABEL_3 || 'Staging + Production (Safe)',
    tfvarsFile: env.ENV_TFVARS_3 || 'pp-prd-safe.tfvars',
    policyId: env.POLICY_ENV3,
    policyName: env.POLICY_NAME_ENV3,
    storageAccountUrl: env.AZURE_STORAGE_ACCOUNT_URL_ENV3,
    containerName: env.BLOB_CONTAINER_NAME_ENV3,
    fwAddress: env.FW_ADDRESS_ENV3,
    spokeEnvOptions: env.SPOKE_ENV_OPTIONS_ENV3 ? env.SPOKE_ENV_OPTIONS_ENV3.split(',').map(s => s.trim()) : ['staging', 'prod'],
    classification: env.CLASSIFICATION_ENV3 || 'safe',
  },
};

export const ENVIRONMENT_LIST: Environment[] = Object.values(ENVIRONMENTS);
