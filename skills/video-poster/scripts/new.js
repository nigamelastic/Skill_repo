#!/usr/bin/env node
/**
 * new.js — scaffold a poster into the current project.
 *
 *   node ~/.agents/skills/video-poster/scripts/new.js
 *   node ~/.agents/skills/video-poster/scripts/new.js --dir campaigns/summer
 *   node ~/.agents/skills/video-poster/scripts/new.js --force
 *
 * Copies templates/poster.html to <dir>/index.html. It never overwrites an
 * existing poster unless --force is passed.
 */
import { copyFile, mkdir, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CWD = process.cwd();
const argv = process.argv.slice(2);

const dirIdx = argv.indexOf('--dir');
const DIR = path.resolve(CWD, dirIdx === -1 ? 'poster' : argv[dirIdx + 1]);
const FORCE = argv.includes('--force');
const TARGET = path.join(DIR, 'index.html');

const exists = (p) => access(p).then(() => true, () => false);

if (!FORCE && await exists(TARGET)) {
  console.error(`\n${path.relative(CWD, TARGET)} already exists.`);
  console.error('Pass --force to overwrite, or --dir <path> to scaffold elsewhere.\n');
  process.exit(1);
}

await mkdir(DIR, { recursive: true });
await copyFile(path.join(SKILL, 'templates', 'poster.html'), TARGET);

console.log(`\ncreated   ${path.relative(CWD, TARGET)}\n`);
console.log('next:');
console.log(`  1. edit the CONFIG block at the top of ${path.relative(CWD, TARGET)}`);
console.log(`  2. open "${path.relative(CWD, TARGET)}?safe" to check safe areas`);
console.log('  3. node ~/.agents/skills/video-poster/render.js --still 3.2');
console.log('  4. node ~/.agents/skills/video-poster/render.js --out out/poster.mp4\n');
