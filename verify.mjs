import { chromium } from 'playwright';
const url = 'file://' + process.argv[2];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
const errors = [];
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
await page.goto(url);
try {
  await page.waitForFunction(() => window.renderer && window.renderer.info.render.calls > 0, null, { timeout: 20000 });
} catch (e) { errors.push('TIMEOUT waiting for first render'); }
await page.waitForTimeout(1500);
await page.screenshot({ path: '/tmp/hg_sunny.png' });
// 天气: 雨
await page.click('[data-wx="rain"]');
await page.waitForTimeout(2500);
await page.screenshot({ path: '/tmp/hg_rain.png' });
// 天气: 雾
await page.click('[data-wx="fog"]');
await page.waitForTimeout(2500);
await page.screenshot({ path: '/tmp/hg_fog.png' });
// 回到晴, 点击列表中的京唐港区
await page.click('[data-wx="sunny"]');
await page.waitForTimeout(1200);
const items = page.locator('.poi-item', { hasText: '京唐港区' });
await items.first().click();
await page.waitForTimeout(2500);
await page.screenshot({ path: '/tmp/hg_port.png' });
const state = await page.evaluate(() => ({
  drawCalls: window.renderer.info.render.calls,
  triangles: window.renderer.info.render.triangles,
  infoShown: document.getElementById('info').classList.contains('show'),
  infoName: document.getElementById('info-name').textContent,
  poiCount: document.querySelectorAll('.poi-item').length,
}));
console.log(JSON.stringify({ state, errors }, null, 2));
await browser.close();
process.exit(errors.length ? 1 : 0);
