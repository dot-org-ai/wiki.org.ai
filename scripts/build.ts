#!/usr/bin/env node
/**
 * Build script for wiki.org.ai monorepo
 */

import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, '..');

/**
 * Package build order (respects dependencies)
 */
const buildOrder = [
  'types',   // No dependencies
  'ingest',  // Depends on types
  'client',  // Depends on types
  'worker',  // Depends on types
];

/**
 * Run a command in a directory
 */
function run(command: string, cwd: string = rootDir): void {
  console.log(`\n> ${command}`);
  execSync(command, { cwd, stdio: 'inherit' });
}

/**
 * Build a single package
 */
function buildPackage(name: string): void {
  const packageDir = join(rootDir, 'packages', name);

  if (!existsSync(packageDir)) {
    console.error(`Package not found: ${name}`);
    process.exit(1);
  }

  console.log(`\n${'='.repeat(60)}`);
  console.log(`Building @wiki.org.ai/${name}`);
  console.log('='.repeat(60));

  run('pnpm run build', packageDir);
}

/**
 * Build all packages
 */
function buildAll(): void {
  console.log('Building all packages...\n');

  for (const name of buildOrder) {
    buildPackage(name);
  }

  console.log('\n' + '='.repeat(60));
  console.log('All packages built successfully!');
  console.log('='.repeat(60));
}

/**
 * Clean all packages
 */
function cleanAll(): void {
  console.log('Cleaning all packages...\n');

  for (const name of buildOrder) {
    const packageDir = join(rootDir, 'packages', name);
    if (existsSync(packageDir)) {
      console.log(`Cleaning @wiki.org.ai/${name}`);
      try {
        run('pnpm run clean', packageDir);
      } catch {
        // Ignore if clean script doesn't exist
      }
    }
  }

  console.log('\nAll packages cleaned!');
}

/**
 * Type check all packages
 */
function typeCheckAll(): void {
  console.log('Type checking all packages...\n');
  run('tsc --build', rootDir);
  console.log('\nType check passed!');
}

/**
 * Main
 */
function main(): void {
  const args = process.argv.slice(2);
  const command = args[0];

  switch (command) {
    case 'clean':
      cleanAll();
      break;

    case 'typecheck':
      typeCheckAll();
      break;

    case undefined:
    case 'all':
      buildAll();
      break;

    default:
      // Build specific package
      if (buildOrder.includes(command)) {
        buildPackage(command);
      } else {
        console.error(`Unknown command or package: ${command}`);
        console.error(`\nUsage: build.ts [command|package]`);
        console.error(`\nCommands:`);
        console.error(`  all        Build all packages (default)`);
        console.error(`  clean      Clean all packages`);
        console.error(`  typecheck  Type check all packages`);
        console.error(`\nPackages: ${buildOrder.join(', ')}`);
        process.exit(1);
      }
  }
}

main();
