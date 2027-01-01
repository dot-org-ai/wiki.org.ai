#!/usr/bin/env npx tsx
/**
 * Build script for wiki.org.ai Cloudflare Snippet
 */

import * as esbuild from 'esbuild';
import * as fs from 'node:fs';
import * as path from 'node:path';

const DIST_DIR = './dist';
const SIZE_WARN_KB = 500;
const SIZE_ERROR_KB = 1024;

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function main() {
  console.log('Building wiki.org.ai Cloudflare Snippet...\n');

  // Clean dist directory
  if (fs.existsSync(DIST_DIR)) {
    fs.rmSync(DIST_DIR, { recursive: true });
  }
  fs.mkdirSync(DIST_DIR, { recursive: true });

  // Build minified version
  await esbuild.build({
    entryPoints: ['./src/snippet.ts'],
    outfile: path.join(DIST_DIR, 'snippet.min.js'),
    bundle: true,
    format: 'esm',
    target: 'es2022',
    platform: 'browser',
    minify: true,
    sourcemap: false,
    treeShaking: true,
  });

  // Build debug version
  await esbuild.build({
    entryPoints: ['./src/snippet.ts'],
    outfile: path.join(DIST_DIR, 'snippet.js'),
    bundle: true,
    format: 'esm',
    target: 'es2022',
    platform: 'browser',
    minify: false,
    sourcemap: true,
    treeShaking: true,
  });

  // Get file sizes
  const minifiedSize = fs.statSync(path.join(DIST_DIR, 'snippet.min.js')).size;
  const debugSize = fs.statSync(path.join(DIST_DIR, 'snippet.js')).size;
  const gzipEstimate = Math.round(minifiedSize * 0.3);

  console.log('Build Results:');
  console.log('-'.repeat(50));
  console.log(`Debug:    ${formatSize(debugSize)}`);
  console.log(`Minified: ${formatSize(minifiedSize)}`);
  console.log(`~Gzipped: ${formatSize(gzipEstimate)}`);
  console.log('-'.repeat(50));

  const sizeKb = minifiedSize / 1024;
  if (sizeKb > SIZE_ERROR_KB) {
    console.log('\nERROR: Bundle exceeds 1MB Snippets limit!');
    process.exitCode = 1;
  } else if (sizeKb > SIZE_WARN_KB) {
    console.log('\nWARNING: Bundle approaching size limit.');
  } else {
    console.log('\nBuild successful!');
  }
}

main().catch(console.error);
