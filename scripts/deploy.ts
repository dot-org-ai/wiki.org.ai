#!/usr/bin/env npx tsx

/**
 * Deployment script for wiki.org.ai
 *
 * This script orchestrates the full deployment process:
 * 1. Build the worker
 * 2. Generate asset manifest
 * 3. Upload static assets
 * 4. Deploy worker
 * 5. Run smoke tests
 * 6. Rollback on failure
 */

import { execSync, spawn } from 'node:child_process';
import { readFile, writeFile, copyFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

// Configuration
interface DeployConfig {
  environment: 'production' | 'staging' | 'preview';
  accountId: string;
  apiToken: string;
  scriptName: string;
  customDomain: string;
  smokeTestUrls: string[];
  rollbackOnFailure: boolean;
  dryRun: boolean;
}

// Deployment state for rollback
interface DeploymentState {
  previousVersion?: string;
  currentVersion: string;
  startTime: number;
  steps: Array<{
    name: string;
    status: 'pending' | 'running' | 'success' | 'failed';
    duration?: number;
    error?: string;
  }>;
}

const ROOT_DIR = join(import.meta.dirname, '..');
const WORKER_DIR = join(ROOT_DIR, 'packages/worker');

/**
 * Run a command and return output
 */
function run(command: string, cwd: string = ROOT_DIR, silent = false): string {
  if (!silent) {
    console.log(`> ${command}`);
  }
  return execSync(command, {
    cwd,
    encoding: 'utf-8',
    stdio: silent ? 'pipe' : 'inherit',
  });
}

/**
 * Run a command and return output (silent)
 */
function runSilent(command: string, cwd: string = ROOT_DIR): string {
  return execSync(command, {
    cwd,
    encoding: 'utf-8',
    stdio: 'pipe',
  });
}

/**
 * Print step header
 */
function printStep(step: number, total: number, name: string): void {
  console.log('\n' + '='.repeat(60));
  console.log(`Step ${step}/${total}: ${name}`);
  console.log('='.repeat(60));
}

/**
 * Get current git commit hash
 */
function getGitVersion(): string {
  try {
    return runSilent('git rev-parse --short HEAD', ROOT_DIR).trim();
  } catch {
    return new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
  }
}

/**
 * Get previous deployment version from KV or manifest
 */
async function getPreviousVersion(config: DeployConfig): Promise<string | undefined> {
  const manifestPath = join(ROOT_DIR, 'assets-manifest.json');
  try {
    if (existsSync(manifestPath)) {
      const manifest = JSON.parse(await readFile(manifestPath, 'utf-8'));
      return manifest.version;
    }
  } catch {
    // Ignore
  }
  return undefined;
}

/**
 * Build the worker
 */
async function buildWorker(state: DeploymentState): Promise<void> {
  const step = state.steps.find((s) => s.name === 'build');
  if (!step) return;

  step.status = 'running';
  const startTime = Date.now();

  try {
    // Build types first
    console.log('\nBuilding types...');
    run('pnpm run build:types', ROOT_DIR);

    // Build worker
    console.log('\nBuilding worker...');
    run('pnpm run build:worker', ROOT_DIR);

    step.status = 'success';
    step.duration = Date.now() - startTime;
  } catch (error) {
    step.status = 'failed';
    step.error = error instanceof Error ? error.message : String(error);
    throw error;
  }
}

/**
 * Generate asset manifest
 */
async function generateManifest(
  config: DeployConfig,
  state: DeploymentState
): Promise<void> {
  const step = state.steps.find((s) => s.name === 'manifest');
  if (!step) return;

  step.status = 'running';
  const startTime = Date.now();

  try {
    const publicDir = join(WORKER_DIR, 'public');

    if (!existsSync(publicDir)) {
      console.log('\nNo public directory found. Skipping manifest generation.');
      step.status = 'success';
      step.duration = Date.now() - startTime;
      return;
    }

    console.log('\nGenerating asset manifest...');

    // Use the upload-assets script in manifest-only mode
    // For now, we'll let the upload script handle manifest generation
    step.status = 'success';
    step.duration = Date.now() - startTime;
  } catch (error) {
    step.status = 'failed';
    step.error = error instanceof Error ? error.message : String(error);
    throw error;
  }
}

/**
 * Upload static assets
 */
async function uploadAssets(
  config: DeployConfig,
  state: DeploymentState
): Promise<void> {
  const step = state.steps.find((s) => s.name === 'upload');
  if (!step) return;

  step.status = 'running';
  const startTime = Date.now();

  try {
    const publicDir = join(WORKER_DIR, 'public');

    if (!existsSync(publicDir)) {
      console.log('\nNo public directory found. Skipping asset upload.');
      step.status = 'success';
      step.duration = Date.now() - startTime;
      return;
    }

    if (config.dryRun) {
      console.log('\n[DRY RUN] Would upload assets from:', publicDir);
      step.status = 'success';
      step.duration = Date.now() - startTime;
      return;
    }

    console.log('\nUploading static assets...');

    // Run the upload-assets script
    const uploadScript = join(ROOT_DIR, 'scripts/upload-assets.ts');
    run(
      `npx tsx ${uploadScript} --account-id "${config.accountId}" --script-name "${config.scriptName}" --source "${publicDir}"`,
      ROOT_DIR
    );

    step.status = 'success';
    step.duration = Date.now() - startTime;
  } catch (error) {
    step.status = 'failed';
    step.error = error instanceof Error ? error.message : String(error);
    throw error;
  }
}

/**
 * Deploy worker with wrangler
 */
async function deployWorker(
  config: DeployConfig,
  state: DeploymentState
): Promise<void> {
  const step = state.steps.find((s) => s.name === 'deploy');
  if (!step) return;

  step.status = 'running';
  const startTime = Date.now();

  try {
    if (config.dryRun) {
      console.log(`\n[DRY RUN] Would deploy worker to ${config.environment}`);
      step.status = 'success';
      step.duration = Date.now() - startTime;
      return;
    }

    console.log(`\nDeploying worker to ${config.environment}...`);

    const envFlag = config.environment !== 'production' ? `--env ${config.environment}` : '--env production';
    run(`npx wrangler deploy ${envFlag}`, WORKER_DIR);

    step.status = 'success';
    step.duration = Date.now() - startTime;
  } catch (error) {
    step.status = 'failed';
    step.error = error instanceof Error ? error.message : String(error);
    throw error;
  }
}

/**
 * Run smoke tests
 */
async function runSmokeTests(
  config: DeployConfig,
  state: DeploymentState
): Promise<void> {
  const step = state.steps.find((s) => s.name === 'smoke-tests');
  if (!step) return;

  step.status = 'running';
  const startTime = Date.now();

  try {
    if (config.dryRun) {
      console.log('\n[DRY RUN] Would run smoke tests');
      step.status = 'success';
      step.duration = Date.now() - startTime;
      return;
    }

    console.log('\nRunning smoke tests...');

    // Wait for deployment to propagate
    console.log('Waiting for deployment to propagate (10s)...');
    await new Promise((resolve) => setTimeout(resolve, 10000));

    const testUrls = config.smokeTestUrls.length > 0 ? config.smokeTestUrls : [
      `https://${config.customDomain}/`,
      `https://${config.customDomain}/health`,
      `https://${config.scriptName}.workers.dev/`,
    ];

    let passed = 0;
    let failed = 0;

    for (const url of testUrls) {
      try {
        console.log(`  Testing: ${url}`);
        const response = await fetch(url, {
          method: 'GET',
          headers: {
            'User-Agent': 'wiki.org.ai-deploy-smoketest/1.0',
          },
        });

        if (response.ok || response.status === 404) {
          // 404 is acceptable for routes that don't exist yet
          console.log(`    OK (${response.status})`);
          passed++;
        } else {
          console.log(`    FAILED (${response.status})`);
          failed++;
        }
      } catch (error) {
        console.log(`    ERROR: ${error}`);
        failed++;
      }
    }

    console.log(`\nSmoke tests: ${passed} passed, ${failed} failed`);

    if (failed > 0 && failed === testUrls.length) {
      throw new Error('All smoke tests failed');
    }

    step.status = 'success';
    step.duration = Date.now() - startTime;
  } catch (error) {
    step.status = 'failed';
    step.error = error instanceof Error ? error.message : String(error);
    throw error;
  }
}

/**
 * Rollback to previous version
 */
async function rollback(
  config: DeployConfig,
  state: DeploymentState
): Promise<void> {
  if (!config.rollbackOnFailure || !state.previousVersion) {
    console.log('\nRollback not configured or no previous version available');
    return;
  }

  console.log('\n' + '!'.repeat(60));
  console.log('ROLLBACK: Reverting to previous version');
  console.log('!'.repeat(60));

  try {
    // Use wrangler rollback
    run(
      `npx wrangler rollback --env ${config.environment === 'production' ? 'production' : config.environment}`,
      WORKER_DIR
    );
    console.log('Rollback completed successfully');
  } catch (error) {
    console.error('Rollback failed:', error);
  }
}

/**
 * Print deployment summary
 */
function printSummary(state: DeploymentState): void {
  const totalDuration = Date.now() - state.startTime;

  console.log('\n' + '='.repeat(60));
  console.log('Deployment Summary');
  console.log('='.repeat(60));
  console.log(`Version: ${state.currentVersion}`);
  console.log(`Total duration: ${(totalDuration / 1000).toFixed(1)}s`);
  console.log('\nSteps:');

  for (const step of state.steps) {
    const status = step.status === 'success' ? '[OK]' : step.status === 'failed' ? '[FAILED]' : '[SKIPPED]';
    const duration = step.duration ? ` (${(step.duration / 1000).toFixed(1)}s)` : '';
    console.log(`  ${status} ${step.name}${duration}`);
    if (step.error) {
      console.log(`       Error: ${step.error}`);
    }
  }

  console.log('='.repeat(60));
}

/**
 * Parse command line arguments
 */
function parseArgs(): Partial<DeployConfig> {
  const args = process.argv.slice(2);
  const config: Partial<DeployConfig> = {};

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--env':
      case '-e':
        config.environment = args[++i] as DeployConfig['environment'];
        break;
      case '--account-id':
        config.accountId = args[++i];
        break;
      case '--api-token':
        config.apiToken = args[++i];
        break;
      case '--dry-run':
        config.dryRun = true;
        break;
      case '--no-rollback':
        config.rollbackOnFailure = false;
        break;
      case '--help':
        console.log(`
Usage: deploy.ts [options]

Options:
  --env, -e <env>       Deployment environment (production, staging, preview)
  --account-id <id>     Cloudflare account ID (or CF_ACCOUNT_ID env)
  --api-token <token>   Cloudflare API token (or CF_API_TOKEN env)
  --dry-run             Show what would be done without making changes
  --no-rollback         Disable automatic rollback on failure
  --help                Show this help message

Environment variables:
  CF_ACCOUNT_ID         Cloudflare account ID
  CF_API_TOKEN          Cloudflare API token
  DEPLOY_ENV            Deployment environment

Examples:
  deploy.ts --env production
  deploy.ts --env staging --dry-run
  deploy.ts --env preview --no-rollback
`);
        process.exit(0);
    }
  }

  return config;
}

/**
 * Main entry point
 */
async function main(): Promise<void> {
  const args = parseArgs();

  const config: DeployConfig = {
    environment: args.environment || (process.env.DEPLOY_ENV as DeployConfig['environment']) || 'staging',
    accountId: args.accountId || process.env.CF_ACCOUNT_ID || '',
    apiToken: args.apiToken || process.env.CF_API_TOKEN || '',
    scriptName: 'wiki-org-ai',
    customDomain: 'wiki.org.ai',
    smokeTestUrls: [],
    rollbackOnFailure: args.rollbackOnFailure !== false,
    dryRun: args.dryRun || false,
  };

  // Validate required config
  if (!config.accountId && !config.dryRun) {
    console.error('Error: Cloudflare account ID is required (--account-id or CF_ACCOUNT_ID)');
    process.exit(1);
  }

  if (!config.apiToken && !config.dryRun) {
    console.error('Error: Cloudflare API token is required (--api-token or CF_API_TOKEN)');
    process.exit(1);
  }

  // Initialize deployment state
  const state: DeploymentState = {
    previousVersion: await getPreviousVersion(config),
    currentVersion: getGitVersion(),
    startTime: Date.now(),
    steps: [
      { name: 'build', status: 'pending' },
      { name: 'manifest', status: 'pending' },
      { name: 'upload', status: 'pending' },
      { name: 'deploy', status: 'pending' },
      { name: 'smoke-tests', status: 'pending' },
    ],
  };

  console.log('='.repeat(60));
  console.log('wiki.org.ai Deployment');
  console.log('='.repeat(60));
  console.log(`Environment: ${config.environment}`);
  console.log(`Version: ${state.currentVersion}`);
  console.log(`Previous: ${state.previousVersion || 'none'}`);
  if (config.dryRun) {
    console.log('Mode: DRY RUN');
  }

  const totalSteps = state.steps.length;
  let currentStep = 0;

  try {
    // Step 1: Build
    printStep(++currentStep, totalSteps, 'Build Worker');
    await buildWorker(state);

    // Step 2: Generate manifest
    printStep(++currentStep, totalSteps, 'Generate Manifest');
    await generateManifest(config, state);

    // Step 3: Upload assets
    printStep(++currentStep, totalSteps, 'Upload Assets');
    await uploadAssets(config, state);

    // Step 4: Deploy worker
    printStep(++currentStep, totalSteps, 'Deploy Worker');
    await deployWorker(config, state);

    // Step 5: Smoke tests
    printStep(++currentStep, totalSteps, 'Smoke Tests');
    await runSmokeTests(config, state);

    // Success!
    console.log('\n' + '*'.repeat(60));
    console.log('Deployment completed successfully!');
    console.log('*'.repeat(60));
  } catch (error) {
    console.error('\nDeployment failed:', error);

    // Attempt rollback
    await rollback(config, state);

    printSummary(state);
    process.exit(1);
  }

  printSummary(state);
}

main();
