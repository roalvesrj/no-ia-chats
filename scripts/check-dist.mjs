#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const { version } = JSON.parse(await fs.readFile(path.join(ROOT, 'package.json'), 'utf8'));

const TARGETS = ['chromium', 'firefox'];
const REQUIRED_FILES = [
  'manifest.json',
  'background.js',
  'content.js',
  'content.css',
  'popup/popup.html',
  'popup/popup.js',
  'popup/popup.css',
  'options/options.html',
  'options/options.js',
  'options/options.css',
  'icons/icon-16.png',
  'icons/icon-32.png',
  'icons/icon-48.png',
  'icons/icon-128.png',
  '_locales/en/messages.json',
  '_locales/pt_BR/messages.json',
  'LICENSE',
  'NOTICE',
];

function expect(condition, message) {
  assert.ok(condition, message);
}

function expectEqual(actual, expected, message) {
  assert.deepEqual(actual, expected, message);
}

async function checkTarget(target) {
  const dir = path.join(DIST, target);
  const manifestPath = path.join(dir, 'manifest.json');
  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));

  for (const file of REQUIRED_FILES) {
    await fs.access(path.join(dir, file));
  }

  expectEqual(manifest.version, version, `${target}: manifest version`);
  expectEqual(manifest.manifest_version, 3, `${target}: manifest V3`);
  expectEqual(manifest.permissions, ['storage'], `${target}: permissions`);
  expectEqual(manifest.default_locale, 'en', `${target}: default locale`);
  expectEqual(manifest.options_ui?.page, 'options/options.html', `${target}: options page`);
  expectEqual(manifest.options_ui?.open_in_tab, true, `${target}: options open in tab`);

  expectEqual(manifest.content_scripts?.length, 1, `${target}: content_scripts count`);
  const script = manifest.content_scripts[0];
  expectEqual(script.matches, ['https://web.whatsapp.com/*'], `${target}: content matches`);
  expectEqual(script.js, ['content.js'], `${target}: content js`);
  expectEqual(script.css, ['content.css'], `${target}: content css`);
  expectEqual(script.run_at, 'document_start', `${target}: run_at`);

  if (target === 'firefox') {
    expectEqual(manifest.background?.scripts, ['background.js'], 'firefox: background scripts');
    expect(!('minimum_chrome_version' in manifest), 'firefox: must not declare Chrome minimum');
    const gecko = manifest.browser_specific_settings?.gecko;
    expect(gecko, 'firefox: gecko settings missing');
    expectEqual(gecko.strict_min_version, '140.0', 'firefox: strict_min_version');
    expectEqual(
      manifest.browser_specific_settings?.gecko_android?.strict_min_version,
      '142.0',
      'firefox: gecko_android strict_min_version',
    );
    expectEqual(gecko.id, 'no-ia-chats@roalvesrj.github.io', 'firefox: gecko id');
    expectEqual(
      gecko.data_collection_permissions?.required,
      ['none'],
      'firefox: data collection permissions',
    );
  } else {
    expectEqual(
      manifest.background?.service_worker,
      'background.js',
      'chromium: background service worker',
    );
    expectEqual(manifest.minimum_chrome_version, '109', 'chromium: minimum version');
    expect(!('browser_specific_settings' in manifest), 'chromium: must not declare gecko settings');
  }

  const zip = path.join(DIST, `no-ia-chats-${version}-${target}.zip`);
  const zipStat = await fs.stat(zip).catch(() => null);
  expect(zipStat?.size > 0, `${target}: zip missing (run npm run package)`);

  console.log(`ok dist/${target} and ${path.basename(zip)}`);
}

for (const target of TARGETS) await checkTarget(target);
console.log(`validated ${TARGETS.length} extension packages`);
