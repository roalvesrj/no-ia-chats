import { initContent } from './controller.js';

if (typeof document !== 'undefined' && document.documentElement) {
  initContent().catch((error) => {
    console.error('[No AI Chats] content initialization failed', error);
  });
}

export { initContent };
