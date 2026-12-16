#!/usr/bin/env node
/**
 * Capture sanitized store screenshots from the unpacked Chromium extension.
 * The WhatsApp Web page is a local mock fixture (no real account or chats).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXTENSION_PATH = path.join(ROOT, 'dist', 'chromium');
const OUT_DIR = path.join(ROOT, 'docs', 'store', 'screenshots');
const FIXTURE = fs.readFileSync(
  path.join(ROOT, 'docs', 'store', 'screenshot-fixture.html'),
  'utf8',
);

async function main() {
  await fs.promises.mkdir(OUT_DIR, { recursive: true });
  fs.accessSync(path.join(EXTENSION_PATH, 'manifest.json'));

  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: true,
    locale: 'pt-BR',
    colorScheme: 'dark',
    args: [`--disable-extensions-except=${EXTENSION_PATH}`, `--load-extension=${EXTENSION_PATH}`],
  });

  try {
    let [worker] = context.serviceWorkers();
    if (!worker) worker = await context.waitForEvent('serviceworker', { timeout: 15_000 });
    const extensionId = new URL(worker.url()).host;

    const options = await context.newPage();
    await options.setViewportSize({ width: 1280, height: 800 });
    await options.goto(`chrome-extension://${extensionId}/options/options.html`);
    await options.locator('h1').waitFor();
    await options.waitForTimeout(400);
    await options.screenshot({ path: path.join(OUT_DIR, 'options.png') });

    const page = await context.newPage();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.route('https://web.whatsapp.com/**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'text/html; charset=utf-8',
        body: FIXTURE,
      }),
    );
    await page.goto('https://web.whatsapp.com/');
    await page.waitForSelector('html[data-niac-enabled]');
    await page.waitForSelector('[data-niac-hidden]', { state: 'attached' });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT_DIR, 'whatsapp-web.png') });

    await page.evaluate(() => {
      document.querySelector('[data-testid="conversation-info-header-chat-title"]').textContent =
        'Meta AI';
      document.body.append(document.createElement('span'));
    });
    await page.waitForSelector('#niac-blocked-overlay');
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT_DIR, 'overlay.png') });
  } finally {
    await context.close();
  }

  const files = await fs.promises.readdir(OUT_DIR);
  console.log(`wrote ${files.length} screenshots to ${path.relative(ROOT, OUT_DIR)}`);
}

await main();
