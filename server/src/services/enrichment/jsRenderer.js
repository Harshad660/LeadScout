import env from '../../config/env.js';
import logger from '../../config/logger.js';

/**
 * Optional Playwright fallback for permitted JS-rendered websites.
 * Disabled by default unless ENABLE_PLAYWRIGHT_FALLBACK=true and playwright is installed.
 */
export async function renderWithPlaywrightIfEnabled(url) {
  if (!env.enablePlaywrightFallback) {
    return null;
  }

  try {
    const playwrightModule = await import('playwright');
    const chromium = playwrightModule.chromium;
    if (!chromium) return null;

    const browser = await chromium.launch({ headless: true });
    try {
      const context = await browser.newContext({
        userAgent: env.osmUserAgent
      });
      const page = await context.newPage();
      await page.goto(url, {
        waitUntil: 'networkidle',
        timeout: env.enrichmentTimeoutMs
      });
      return await page.content();
    } finally {
      await browser.close();
    }
  } catch (err) {
    logger.warn('Playwright fallback unavailable or failed', {
      url,
      message: err.message
    });
    return null;
  }
}

