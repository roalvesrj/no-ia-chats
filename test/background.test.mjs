import test from 'node:test';
import assert from 'node:assert/strict';

import { badgeText, createBadgeController } from '../src/background/badge.js';
import { DEFAULTS } from '../src/shared/browser.js';
import { createFakeBadgeBrowser } from '../test-support/helpers.mjs';

test('badgeText caps at 99+ and respects the setting', () => {
  assert.equal(badgeText(0, true), '');
  assert.equal(badgeText(3, true), '3');
  assert.equal(badgeText(99, true), '99');
  assert.equal(badgeText(100, true), '99+');
  assert.equal(badgeText(3, false), '');
  assert.equal(badgeText('not-a-number', true), '');
});

test('updateBadge writes the per-tab badge', async () => {
  const { browserApi, calls, getSettings } = createFakeBadgeBrowser({ showBadge: true });
  const controller = createBadgeController({ browserApi, getSettings });

  await controller.updateBadge(1, 7);
  await controller.updateBadge(1, 0);

  assert.deepEqual(calls.badge, [
    { tabId: 1, text: '7' },
    { tabId: 1, text: '' },
  ]);
});

test('updateBadge clears the badge when the setting is off', async () => {
  const { browserApi, calls, getSettings } = createFakeBadgeBrowser({ showBadge: false });
  const controller = createBadgeController({ browserApi, getSettings });

  await controller.updateBadge(1, 7);
  assert.deepEqual(calls.badge, [{ tabId: 1, text: '' }]);
});

test('clearAllBadges clears every open tab', async () => {
  const { browserApi, calls, getSettings } = createFakeBadgeBrowser({
    tabs: [{ id: 1 }, { id: 2 }, {}],
  });
  const controller = createBadgeController({ browserApi, getSettings });

  await controller.clearAllBadges();

  assert.deepEqual(calls.badge, [
    { tabId: 1, text: '' },
    { tabId: 2, text: '' },
  ]);
});

test('ensureDefaults writes missing settings and sets the badge color', async () => {
  const { browserApi, calls, getSettings } = createFakeBadgeBrowser();
  const controller = createBadgeController({ browserApi, getSettings });

  await controller.ensureDefaults();

  assert.deepEqual(calls.set, [DEFAULTS]);
  assert.deepEqual(calls.color, [{ color: '#e11d48' }]);
});
