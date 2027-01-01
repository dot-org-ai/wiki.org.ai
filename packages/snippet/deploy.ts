#!/usr/bin/env npx tsx
/**
 * Deploy script for wiki.org.ai Cloudflare Snippet
 *
 * Prerequisites:
 *   1. Set CF_API_TOKEN environment variable
 *   2. Set CF_ZONE_ID environment variable (workers.do zone)
 *   3. Build snippet first: pnpm build
 *
 * Usage:
 *   pnpm deploy           # Deploy snippet
 *   pnpm deploy --list    # List deployed snippets
 *   pnpm deploy --delete  # Delete snippet
 */

import * as fs from 'node:fs';

// =============================================================================
// Configuration
// =============================================================================

const DIST_DIR = './dist';

const SNIPPET_CONFIG = {
  name: 'wiki_org_ai',
  routes: ['wiki.org.ai/*'],
  description: 'wiki.org.ai Wikidata API snippet',
};

interface CloudflareResponse<T> {
  success: boolean;
  errors: Array<{ code: number; message: string }>;
  messages: string[];
  result: T;
}

interface Snippet {
  snippet_name: string;
  created_on: string;
  modified_on: string;
}

interface SnippetRule {
  id?: string;
  description?: string;
  enabled: boolean;
  expression: string;
  snippet_name: string;
}

// =============================================================================
// API Helpers
// =============================================================================

function getCredentials(): { apiToken: string; zoneId: string } {
  const apiToken = process.env.CLOUDFLARE_API_TOKEN || process.env.CF_API_TOKEN;
  const zoneId = process.env.CF_ZONE_ID;

  if (!apiToken) {
    console.error('Error: CLOUDFLARE_API_TOKEN or CF_API_TOKEN required');
    process.exit(1);
  }

  if (!zoneId) {
    console.error('Error: CF_ZONE_ID required (workers.do zone)');
    process.exit(1);
  }

  return { apiToken, zoneId };
}

async function cfApi<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<CloudflareResponse<T>> {
  const { apiToken, zoneId } = getCredentials();

  const url = `https://api.cloudflare.com/client/v4/zones/${zoneId}${endpoint}`;

  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  const data = (await response.json()) as CloudflareResponse<T>;

  if (!data.success) {
    console.error('API Error:', data.errors);
    throw new Error(data.errors.map((e) => e.message).join(', '));
  }

  return data;
}

// =============================================================================
// Snippet Operations
// =============================================================================

async function listSnippets(): Promise<void> {
  console.log('Fetching deployed snippets...\n');

  const data = await cfApi<Snippet[]>('/snippets');

  if (data.result.length === 0) {
    console.log('No snippets deployed.');
    return;
  }

  console.log('Deployed Snippets:');
  console.log('-'.repeat(50));

  for (const snippet of data.result) {
    console.log(`  ${snippet.snippet_name}`);
    console.log(`    Created: ${snippet.created_on}`);
    console.log(`    Modified: ${snippet.modified_on}`);
    console.log();
  }
}

async function deploySnippet(): Promise<void> {
  const snippetPath = `${DIST_DIR}/snippet.min.js`;

  if (!fs.existsSync(snippetPath)) {
    console.error(`Error: Built snippet not found at ${snippetPath}`);
    console.log('Run "pnpm build" first.');
    process.exit(1);
  }

  const code = fs.readFileSync(snippetPath, 'utf-8');
  const size = code.length;

  console.log(`Deploying ${SNIPPET_CONFIG.name}...`);
  console.log(`  Size: ${(size / 1024).toFixed(2)} KB`);
  console.log(`  Routes: ${SNIPPET_CONFIG.routes.join(', ')}`);

  const { apiToken, zoneId } = getCredentials();

  // Deploy snippet using multipart form data
  const formData = new FormData();
  const blob = new Blob([code], { type: 'application/javascript' });
  formData.append('files', blob, 'snippet.js');
  formData.append('metadata', JSON.stringify({ main_module: 'snippet.js' }));

  const url = `https://api.cloudflare.com/client/v4/zones/${zoneId}/snippets/${SNIPPET_CONFIG.name}`;

  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${apiToken}`,
    },
    body: formData,
  });

  const data = (await response.json()) as CloudflareResponse<unknown>;

  if (!response.ok || !data.success) {
    console.error('Deployment failed:', data.errors);
    throw new Error(data.errors?.map((e) => e.message).join(', ') || 'Unknown error');
  }

  console.log('  Snippet deployed successfully!');

  // Configure routing rules
  await configureRules();
}

async function configureRules(): Promise<void> {
  console.log('\nConfiguring snippet rules...');

  // Get existing rules
  let existingRules: SnippetRule[] = [];
  try {
    const existing = await cfApi<{ rules: SnippetRule[] }>('/snippets/snippet_rules');
    existingRules = existing.result?.rules || [];
  } catch {
    // No existing rules
  }

  // Build new rules for this snippet
  const newRules: SnippetRule[] = SNIPPET_CONFIG.routes.map((route) => {
    // Parse route like "wiki.org.ai/*"
    const [host, ...pathParts] = route.split('/');
    const pathPattern = '/' + pathParts.join('/').replace('*', '');

    // Build Cloudflare expression
    const expression =
      pathPattern === '/'
        ? `(http.host eq "${host}")`
        : `(http.host eq "${host}" and starts_with(http.request.uri.path, "${pathPattern}"))`;

    return {
      description: SNIPPET_CONFIG.description,
      enabled: true,
      expression,
      snippet_name: SNIPPET_CONFIG.name,
    };
  });

  // Keep rules for other snippets
  const preservedRules = existingRules.filter((r) => r.snippet_name !== SNIPPET_CONFIG.name);
  const allRules = [...preservedRules, ...newRules];

  // Update all rules
  await cfApi('/snippets/snippet_rules', {
    method: 'PUT',
    body: JSON.stringify({ rules: allRules }),
  });

  console.log(`  ${newRules.length} rule(s) configured`);
}

async function deleteSnippet(): Promise<void> {
  console.log(`Deleting snippet: ${SNIPPET_CONFIG.name}...`);

  await cfApi(`/snippets/${SNIPPET_CONFIG.name}`, {
    method: 'DELETE',
  });

  console.log('Snippet deleted');
}

// =============================================================================
// Main
// =============================================================================

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
wiki.org.ai Snippet Deployment

Usage:
  pnpm deploy           Deploy snippet
  pnpm deploy --list    List deployed snippets
  pnpm deploy --delete  Delete snippet

Environment variables:
  CF_API_TOKEN          Cloudflare API token
  CF_ZONE_ID            workers.do zone ID
`);
    return;
  }

  if (args.includes('--list')) {
    await listSnippets();
    return;
  }

  if (args.includes('--delete')) {
    await deleteSnippet();
    return;
  }

  await deploySnippet();
  console.log('\nDeployment complete!');
  console.log(`Snippet available at: https://wiki.org.ai/`);
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
