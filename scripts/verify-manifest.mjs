import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const distDir = resolve(rootDir, 'dist');
const manifestPath = resolve(distDir, 'manifest.json');

function fail(message) {
  console.error(`[verify-manifest] FAIL: ${message}`);
  process.exit(1);
}

if (!existsSync(manifestPath)) {
  fail(`Missing ${manifestPath}. Run build first.`);
}

let manifest;
try {
  manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
} catch (err) {
  fail(`Invalid JSON in manifest.json: ${err.message}`);
}

if (manifest.manifest_version !== 3) {
  fail(`Expected manifest_version === 3, got ${manifest.manifest_version}`);
}
if (!manifest.name || typeof manifest.name !== 'string') {
  fail('Missing valid manifest.name');
}
if (!manifest.version || typeof manifest.version !== 'string') {
  fail('Missing valid manifest.version');
}
if (manifest.default_locale !== 'en') {
  fail(`Expected manifest.default_locale === "en", got ${manifest.default_locale}`);
}
if (manifest.description !== '__MSG_appDescription__') {
  fail(`Expected manifest.description === "__MSG_appDescription__", got ${manifest.description}`);
}

for (const loc of ['en', 'zh_CN']) {
  const msgPath = resolve(distDir, `_locales/${loc}/messages.json`);
  if (!existsSync(msgPath)) {
    fail(`Missing locale messages file: ${msgPath}`);
  }
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(msgPath, 'utf8'));
  } catch (err) {
    fail(`Invalid JSON in ${msgPath}: ${err.message}`);
  }
  if (!parsed?.appDescription?.message) {
    fail(`Missing appDescription.message in ${msgPath}`);
  }
}

const perms = Array.isArray(manifest.permissions) ? manifest.permissions : [];
for (const requiredPerm of ['storage', 'unlimitedStorage']) {
  if (!perms.includes(requiredPerm)) {
    fail(`Missing required permission: ${requiredPerm}`);
  }
}

const hostPerms = Array.isArray(manifest.host_permissions)
  ? manifest.host_permissions
  : [];
if (!hostPerms.includes('file:///*')) {
  fail('host_permissions must include "file:///*"');
}

if (!manifest.action?.default_popup) {
  fail('Missing action.default_popup');
}
const popupPath = resolve(distDir, manifest.action.default_popup);
if (!existsSync(popupPath)) {
  fail(`Missing popup file: ${popupPath}`);
}

const libraryPath = resolve(distDir, 'library.html');
if (!existsSync(libraryPath)) {
  fail(`Missing library page: ${libraryPath}`);
}

const contentScripts = Array.isArray(manifest.content_scripts)
  ? manifest.content_scripts
  : [];
if (contentScripts.length === 0) {
  fail('Missing content_scripts entry');
}
const cs = contentScripts[0];
const matches = Array.isArray(cs.matches) ? cs.matches : [];
for (const pattern of ['file:///*.html', 'file:///*.htm']) {
  if (!matches.includes(pattern)) {
    fail(`content_scripts[0].matches must include "${pattern}"`);
  }
}

const jsFiles = Array.isArray(cs.js) ? cs.js : [];
if (jsFiles.length === 0) {
  fail('content_scripts[0].js must list at least one script');
}
for (const jsFile of jsFiles) {
  const fullJs = resolve(distDir, jsFile);
  if (!existsSync(fullJs)) {
    fail(`Missing content script output: ${fullJs}`);
  }
}

// Check icons
for (const iconSize of ['16', '48', '128']) {
  const iconRel = manifest.icons?.[iconSize];
  if (!iconRel || !existsSync(resolve(distDir, iconRel))) {
    fail(`Missing icon (${iconSize}): ${iconRel}`);
  }
}

// Ensure content.js is a single self-contained IIFE without ESM import/export or React
const contentJs = readFileSync(resolve(distDir, jsFiles[0]), 'utf8');
if (/^\s*(import|export)\s/m.test(contentJs)) {
  fail('dist/content.js must not contain top-level ESM import/export statements');
}
if (contentJs.includes('__REACT_DEVTOOLS_GLOBAL_HOOK__') || contentJs.includes('react-dom')) {
  fail('dist/content.js must not bundle React');
}

// Security audit across src/ (excluding __tests__)
function collectSourceFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    if (entry === '__tests__') continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...collectSourceFiles(full));
    } else if (/\.(ts|tsx|js|jsx|css)$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

const srcFiles = collectSourceFiles(resolve(rootDir, 'src'));
for (const file of srcFiles) {
  const code = readFileSync(file, 'utf8');
  if (/\beval\s*\(/.test(code) || /\bnew\s+Function\s*\(/.test(code)) {
    fail(`Disallowed dynamic code execution in ${file}`);
  }
  if (/createElement\s*\(\s*['"]script['"]\s*\)/.test(code)) {
    fail(`Disallowed <script> element creation in ${file}`);
  }
  if (/\bfetch\s*\(\s*['"`]https?:\/\//.test(code)) {
    fail(`Disallowed external network fetch in ${file}`);
  }
}

console.log('[verify-manifest] OK: dist/manifest.json, assets, and security checks passed.');
