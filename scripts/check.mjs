#!/usr/bin/env node
/**
 * Static checks for this repo. No dependencies.
 *
 * It catches the failure modes that make a "private, offline" tool a lie:
 * network calls, hardcoded keys, missing assets, and JavaScript that queries an
 * element the HTML does not contain.
 */
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];
const fail = (message) => failures.push(message);

const REQUIRED = [
  'index.html',
  'styles.css',
  'app.js',
  'config.js',
  'README.md',
  'LICENSE',
  'AGENTS.md',
  'NOTICE.md',
  'CONTRIBUTING.md',
  'CODE_OF_CONDUCT.md',
  'SECURITY.md',
  '.gitignore',
  '.editorconfig',
];

const SECRET_PATTERNS = [
  /AIza[0-9A-Za-z_-]{20,}/,
  /sk_live_[0-9A-Za-z]{10,}/,
  /rzp_live_[0-9A-Za-z]{10,}/,
  /script\.google\.com\/macros\/s\/AKfycb/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]{20,}/,
];

const NETWORK_PATTERNS = [
  [/\bfetch\s*\(/, 'fetch()'],
  [/XMLHttpRequest/, 'XMLHttpRequest'],
  [/new WebSocket/, 'WebSocket'],
  [/sendBeacon/, 'sendBeacon'],
  [/google-analytics|googletagmanager|segment\.(io|com)|mixpanel|posthog/i, 'analytics'],
];

async function walk(dir, files = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (['.git', 'node_modules', '.venv', 'coverage'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, files);
    else files.push(full);
  }
  return files;
}

const files = await walk(root);
const rel = (file) => path.relative(root, file);

for (const name of REQUIRED) {
  try {
    await stat(path.join(root, name));
  } catch {
    fail(`missing required file: ${name}`);
  }
}

for (const file of files) {
  const text = await readFile(file, 'utf8').catch(() => '');
  if (!text || text.includes('\u0000')) continue;

  for (const pattern of SECRET_PATTERNS) {
    if (pattern.test(text)) fail(`${rel(file)} contains something that looks like a secret`);
  }
  if (/AKfycb[a-z0-9_-]{20,}/i.test(text)) fail(`${rel(file)} contains an Apps Script deployment id`);
}

// Client code must not talk to the network, except for the one configured CTA.
const clientFiles = ['app.js', 'config.js', 'lib/profit.js', 'lib/format.js'];
for (const file of clientFiles) {
  const text = await readFile(path.join(root, file), 'utf8');
  for (const [pattern, label] of NETWORK_PATTERNS) {
    if (pattern.test(text)) fail(`${file} uses ${label}; this tool must run offline`);
  }
}

const html = await readFile(path.join(root, 'index.html'), 'utf8');
const app = await readFile(path.join(root, 'app.js'), 'utf8');

// Local asset references must resolve.
for (const match of html.matchAll(/(?:src|href)="([^"#]+)"/g)) {
  const target = match[1];
  if (/^(https?:|data:|mailto:)/.test(target)) continue;
  try {
    await stat(path.join(root, target));
  } catch {
    fail(`index.html references missing asset: ${target}`);
  }
}

// Every element id app.js looks for must exist in the page.
const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
const queried = new Set([
  ...[...app.matchAll(/querySelector(?:All)?\(['"]#([\w-]+)/g)].map((m) => m[1]),
  ...[...app.matchAll(/getElementById\(['"]([\w-]+)/g)].map((m) => m[1]),
]);
// Ids created inside rendered result templates.
for (const match of app.matchAll(/id="([\w-]+)"/g)) queried.delete(match[1]);
for (const id of queried) {
  if (!ids.has(id)) fail(`app.js queries #${id} but index.html does not define it`);
}

// Imported modules must resolve.
for (const match of app.matchAll(/from\s+'(\.\/[^']+)'/g)) {
  try {
    await stat(path.join(root, match[1]));
  } catch {
    fail(`app.js imports missing module: ${match[1]}`);
  }
}

// The CTA, if enabled, must be an absolute https URL.
const configText = await readFile(path.join(root, 'config.js'), 'utf8');
const ctaUrl = configText.match(/url:\s*'([^']*)'/)?.[1] ?? '';
if (ctaUrl && !/^https:\/\//.test(ctaUrl)) fail(`config.cta.url must be https, got ${ctaUrl}`);

// No inline event handlers: they break under a strict CSP.
if (/\son(click|submit|change|load)=/i.test(html)) fail('index.html uses inline event handlers');

for (const file of files.filter((f) => /\.(js|mjs|html|css)$/.test(f))) {
  const text = await readFile(file, 'utf8');
  if (/https?:\/\/(localhost|127\.0\.0\.1)/.test(text)) fail(`${rel(file)} points at localhost`);
}

if (failures.length) {
  console.error('check failed:');
  for (const message of [...new Set(failures)]) console.error(`  - ${message}`);
  process.exit(1);
}

console.log(`check passed: ${files.length} files, ${queried.size} element ids verified`);
