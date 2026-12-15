import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, expect, test } from '@playwright/test';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXTENSION_PATH = path.join(ROOT, 'dist', 'chromium');
const FIXTURE = fs.readFileSync(path.join(ROOT, 'test', 'fixtures', 'whatsapp.html'), 'utf8');

async function launchExtension() {
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: true,
    locale: 'en-US',
    args: [`--disable-extensions-except=${EXTENSION_PATH}`, `--load-extension=${EXTENSION_PATH}`],
  });

  let [worker] = context.serviceWorkers();
  if (!worker) worker = await context.waitForEvent('serviceworker', { timeout: 15_000 });
  const extensionId = new URL(worker.url()).host;

  return { context, worker, extensionId };
}

async function openFixture(context) {
  const page = await context.newPage();
  await page.route('https://web.whatsapp.com/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'text/html; charset=utf-8',
      body: FIXTURE,
    }),
  );
  await page.goto('https://web.whatsapp.com/');
  await page.waitForSelector('html[data-niac-enabled]', { timeout: 10_000 });
  return page;
}

async function setSettings(worker, values) {
  await worker.evaluate(async (next) => {
    await chrome.storage.sync.set(next);
  }, values);
}

function rowByTitle(page, title) {
  return page
    .locator('#pane-side [role="row"]')
    .filter({ has: page.locator(`[data-testid="cell-frame-title"] span[title="${title}"]`) });
}

test('hides AI surfaces and restores them on pause', async () => {
  const { context, worker } = await launchExtension();

  try {
    const page = await openFixture(context);
    const navAi = page.locator('button[aria-label="Meta AI"]');
    const navMuse = page.locator('button[aria-label="Muse"]');
    const metaRow = rowByTitle(page, 'Meta AI');
    const museRow = rowByTitle(page, 'Muse');
    const askButton = page.locator('button', { hasText: 'Perguntar à Meta AI' });
    const dialog = page.locator('[role="dialog"]');

    await expect(navAi).toHaveAttribute('data-niac-hidden', 'control');
    await expect(navAi).toBeHidden();
    await expect(navMuse).toHaveAttribute('data-niac-hidden', 'control');
    await expect(navMuse).toBeHidden();

    await expect(metaRow).toHaveAttribute('data-niac-hidden', 'chat');
    await expect(metaRow).toBeHidden();
    await expect(museRow).toBeHidden();
    await expect(rowByTitle(page, 'Vida')).toBeVisible();
    await expect(rowByTitle(page, 'Museu')).toBeVisible();
    await expect(rowByTitle(page, 'Meta AI News')).toBeVisible();

    await expect(askButton).toHaveAttribute('data-niac-hidden', 'control');
    await expect(askButton).toBeHidden();
    await expect(dialog).toBeHidden();
    await expect(page.locator('#promo')).toBeHidden();

    await expect(page.locator('#message-link')).toHaveAttribute('data-niac-unlinked', '1');
    await expect(page.locator('#message-link')).toHaveAttribute('tabindex', '-1');
    await expect(page.locator('#main .message')).toContainText('I do not like Meta AI.');

    await setSettings(worker, { enabled: false });
    await expect(page.locator('html[data-niac-enabled]')).toHaveCount(0);
    await expect(page.locator('[data-niac-hidden]')).toHaveCount(0);
    await expect(page.locator('[data-niac-unlinked]')).toHaveCount(0);
    await expect(navAi).toBeVisible();
    await expect(navMuse).toBeVisible();
    await expect(metaRow).toBeVisible();
    await expect(askButton).toBeVisible();
    await expect(dialog).toBeVisible();

    await setSettings(worker, { enabled: true });
    await expect(page.locator('html[data-niac-enabled]')).toHaveCount(1);
    await expect(navAi).toBeHidden();
    await expect(metaRow).toBeHidden();
    await expect(dialog).toBeHidden();
  } finally {
    await context.close();
  }
});

test('restores and re-applies AI links when the setting changes', async () => {
  const { context, worker } = await launchExtension();

  try {
    const page = await openFixture(context);
    const messageLink = page.locator('#message-link');

    await expect(messageLink).toHaveAttribute('data-niac-unlinked', '1');

    await setSettings(worker, { blockLinks: false });
    await expect(messageLink).not.toHaveAttribute('data-niac-unlinked', /.*/);
    await expect(messageLink).not.toHaveAttribute('tabindex', /.*/);
    await expect(page.locator('#promo')).toBeVisible();
    await expect(page.locator('#message-link-2')).not.toHaveAttribute('data-niac-unlinked', /.*/);

    await setSettings(worker, { blockLinks: true });
    await expect(messageLink).toHaveAttribute('data-niac-unlinked', '1');
    await expect(page.locator('#promo')).toBeHidden();
  } finally {
    await context.close();
  }
});

test('guards an AI conversation with a focused overlay and chat-list action', async () => {
  const { context } = await launchExtension();

  try {
    const page = await openFixture(context);
    const overlay = page.locator('#niac-blocked-overlay');

    await page.evaluate(() => {
      document.querySelector('[data-testid="conversation-info-header-chat-title"]').textContent =
        'Meta AI';
      document.body.append(document.createElement('span'));
    });

    await expect(overlay).toBeVisible();
    await expect(overlay).toHaveAttribute('role', 'alert');
    await expect(overlay).toHaveAttribute('tabindex', '-1');
    await expect(overlay).toHaveAttribute('lang', 'en-US');

    const main = page.locator('#main');
    await expect(main).toHaveAttribute('data-niac-conversation-hidden', '1');
    await expect(main).toHaveAttribute('aria-hidden', 'true');
    await expect.poll(() => page.evaluate(() => document.querySelector('#main').inert)).toBe(true);
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.id))
      .toBe('niac-blocked-overlay');

    const action = overlay.locator('[data-niac-action="chats"]');
    await expect(action).toBeVisible();
    expect((await action.textContent())?.trim().length).toBeGreaterThan(0);
    await action.click();
    await expect
      .poll(() =>
        page.evaluate(
          () => document.activeElement?.closest('[data-testid="list-item-0"]') !== null,
        ),
      )
      .toBe(true);

    await page.evaluate(() => {
      document.querySelector('[data-testid="conversation-info-header-chat-title"]').textContent =
        'Vida';
      document.body.append(document.createElement('span'));
    });

    await expect(overlay).toHaveCount(0);
    await expect(main).not.toHaveAttribute('data-niac-conversation-hidden', /.*/);
    await expect(main).not.toHaveAttribute('aria-hidden', /.*/);
    await expect.poll(() => page.evaluate(() => document.querySelector('#main').inert)).toBe(false);
  } finally {
    await context.close();
  }
});

test('popup renders and toggles protection through real extension storage', async () => {
  const { context, extensionId } = await launchExtension();

  try {
    const page = await openFixture(context);
    const navAi = page.locator('button[aria-label="Meta AI"]');
    await expect(navAi).toBeHidden();

    const popup = await context.newPage();
    await popup.goto(`chrome-extension://${extensionId}/popup/popup.html`);
    await expect(popup.getByRole('heading', { name: 'No AI Chats' })).toBeVisible();
    await expect(popup.locator('#enabled')).toBeChecked();
    await expect(popup.locator('#blockLinks')).toBeChecked();
    await expect(popup.locator('#showBadge')).toBeChecked();

    await popup.locator('#enabled').uncheck();
    await expect.poll(() => popup.locator('#enabled').isChecked()).toBe(false);
    await expect
      .poll(() =>
        page.evaluate(() => !document.querySelector('html').hasAttribute('data-niac-enabled')),
      )
      .toBe(true);
    await expect(navAi).toBeVisible();

    await popup.locator('#enabled').check();
    await expect
      .poll(() =>
        page.evaluate(() => document.querySelector('html').hasAttribute('data-niac-enabled')),
      )
      .toBe(true);
    await expect(navAi).toBeHidden();
  } finally {
    await context.close();
  }
});
