import { api, onSettingsChanged } from './shared/browser.js';
import { createBadgeController } from './background/badge.js';

const badge = createBadgeController({ browserApi: api });

function swallow(promise) {
  promise?.catch?.(() => {});
}

api?.runtime?.onInstalled?.addListener(() => {
  swallow(badge.ensureDefaults());
});

api?.runtime?.onStartup?.addListener(() => {
  badge.setBadgeStyle();
});

api?.runtime?.onMessage?.addListener((message, sender) => {
  if (message?.type !== 'NIAC_STATS') return false;
  if (sender.tab?.id == null) return false;

  swallow(badge.updateBadge(sender.tab.id, Number(message.count) || 0));
  return false;
});

api?.tabs?.onUpdated?.addListener((tabId, info) => {
  if (info.status === 'loading') badge.setBadge(tabId, '');
});

onSettingsChanged((changes) => {
  if (changes.showBadge === false) swallow(badge.clearAllBadges());
});
