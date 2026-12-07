const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');
const bundled = path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules');
const { chromium } = require(require.resolve('playwright', { paths: [process.cwd(), bundled] }));
const { installFixtures, records } = require('./review-fixtures.cjs');

const origin = 'http://localhost:8000';
const items = [
  { slug: 'excerpt', title: '摘要匹配', excerpt: '这里是背景。'.repeat(9) + 'C++ 与工具链' },
  { slug: 'tag', title: '编程手记', tags: ['C++'] },
  { slug: 'contains', title: '认识 C++' },
  { slug: 'prefix', title: 'C++ 入门' },
  { slug: 'exact', title: 'C++' },
].map((item, i) => ({ ...records[i], excerpt: '', tags: [], ...item }));

async function check(browser, width) {
  const context = await browser.newContext({
    viewport: { width, height: 820 }, reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  try {
    await context.route('**/*', route => route.abort());
    await installFixtures(context, { origin });
    await context.route('**/rest/v1/articles*', route => route.fulfill({
      json: items, headers: { 'access-control-allow-origin': '*' },
    }));
    const page = await context.newPage();
    await page.goto(origin + '/kurumi.html');
    await page.keyboard.press('/');
    const field = page.getByRole('searchbox');
    await field.fill('c++');
    const links = page.locator('a.site-result');
    await links.nth(4).waitFor();
    assert.deepEqual(await links.locator('strong').allTextContents(), ['C++', 'C++ 入门', '认识 C++', '编程手记', '摘要匹配']);
    assert.deepEqual(await links.locator('mark').allTextContents(), Array(5).fill('C++'));
    assert.match(await links.last().locator('p').innerText(), /^….*C\+\+ 与工具链$/);
    assert.match(await links.nth(3).locator('p').innerText(), /^# C\+\+$/);
    const layout = await links.last().evaluate(link => {
      const title = link.querySelector('strong').getBoundingClientRect();
      const detail = link.querySelector('p').getBoundingClientRect();
      return {
        titleBottom: title.bottom, detailTop: detail.top,
        titleLeft: title.left, detailLeft: detail.left,
        width: link.clientWidth, scrollWidth: link.scrollWidth,
      };
    });
    assert(layout.titleBottom <= layout.detailTop && Math.abs(layout.titleLeft - layout.detailLeft) <= 1 && layout.scrollWidth <= layout.width, JSON.stringify(layout));
    await field.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    assert(await links.nth(1).evaluate(link => link === document.activeElement));
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    assert(await field.evaluate(input => input === document.activeElement));
    await field.press('Enter');
    await page.waitForURL('**/article.html?slug=exact');
    console.log('Rank, literal highlights, excerpt layout and keyboard navigation passed at ' + width + 'px');
  } finally {
    await context.close();
  }
}

(async () => {
  process.env.REVIEW_LOCAL_FILES = '1';
  const systemChrome = path.join(process.env.ProgramFiles || '', 'Google/Chrome/Application/chrome.exe');
  const executablePath = process.env.CHROME_PATH || (fs.existsSync(systemChrome) ? systemChrome : undefined);
  const browser = await chromium.launch({ executablePath });
  try {
    for (const width of [375, 1440]) await check(browser, width);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
