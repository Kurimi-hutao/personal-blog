// Offline browser regression for the public pages. No production requests.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { installFixtures, records } = require('./review-fixtures.cjs');
const bundled = path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules');
const { chromium } = require(require.resolve('playwright', { paths: [process.cwd(), bundled] }));
const systemChrome = path.join(process.env.ProgramFiles || '', 'Google/Chrome/Application/chrome.exe');
const origin = 'http://localhost:8000';
const out = process.env.LAYOUT_SCREENSHOTS;
process.env.REVIEW_LOCAL_FILES = '1';

async function check(browser, file, width, height, inspect, motion = false) {
  const context = await browser.newContext({
    viewport: { width, height }, hasTouch: width <= 900, isMobile: width <= 900,
    reducedMotion: motion ? 'no-preference' : 'reduce', serviceWorkers: 'block'
  });
  try {
    await context.route('**/*', route => route.abort());
    await installFixtures(context);
    await context.route('**/kurumi-hero.mp4*', route => route.fulfill({
      path: path.resolve(__dirname, '../assets/ink-refinement-20261104/kurumi-hero.mp4'), contentType: 'video/mp4'
    }));
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin + '/' + file);
    await page.locator('.ink-site-loader').waitFor({ state: 'hidden', timeout: 20000 });
    await page.evaluate(() => document.fonts.ready);
    const shot = async name => {
      if (out) await page.screenshot({ path: path.join(out, name + '-' + width + '.png') });
    };
    await inspect(page, shot);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'page overflow');
    assert.deepEqual(errors, []);
    console.log('PASS', file, width, height);
  } catch (error) {
    console.error('FAIL', file, width, height, error);
    process.exitCode = 1;
  } finally {
    await context.close();
  }
}

async function navigation(page, shot) {
  const menu = page.locator('.menu-toggle');
  await menu.click();
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForFunction(() => !document.querySelector('main').inert);
  assert.equal(await menu.getAttribute('aria-expanded'), 'false');
  await page.locator('.hero-actions a').first().click();
  await page.waitForURL('**/articles.html');
  await page.locator('.article-list-card').first().waitFor();
  await shot('navigated');
}

async function reading(page, shot) {
  await page.locator('.article-body h2').nth(1).waitFor();
  await page.evaluate(() => scrollTo({top:695,behavior:'instant'}));
  const toc = page.locator('.reading-toc-trigger');
  const top = page.locator('.back-to-top.visible');
  await top.waitFor();
  await toc.waitFor();
  const rect = await toc.boundingBox();
  assert(rect.y + rect.height < (await top.boundingBox()).y, 'TOC overlaps return button');
  const body = await page.locator('.article-body').boundingBox();
  assert(body.x + body.width < rect.x, 'TOC covers text');
  const y = await page.evaluate(() => scrollY);
  await shot('reading');
  await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await page.locator('.reading-toc-dialog[open]').waitFor();
  assert.equal(await page.evaluate(() => scrollY), y);
  await page.keyboard.press('Escape');
  await page.locator('#commentForm').scrollIntoViewIfNeeded();
  await toc.waitFor({ state: 'hidden' });
  await top.click();
  await page.waitForFunction(() => scrollY === 0);
}

async function exhibit(page, shot) {
  const toggle = page.locator('.kurumi-motion-toggle');
  await toggle.waitFor();
  const button = await toggle.boundingBox();
  const theme = await page.locator('.mobile-control-dock .theme-toggle').boundingBox();
  assert(button.x + button.width <= theme.x - 11, 'theme covers pause');
  await shot('motion');
  const last = await toggle.evaluate(e => {
    const range = document.createRange();
    range.selectNodeContents(e);
    const r = range.getBoundingClientRect();
    return { x: r.right - 5, y: r.y + r.height / 2 };
  });
  await page.mouse.click(last.x, last.y);
  assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
  await page.locator('.kurumi-profile-card').evaluate(e => window.scrollBy(0,e.getBoundingClientRect().top - 75));
  const lines = await page.locator('.kurumi-profile-copy h2').evaluate(e =>
    Math.round(e.offsetHeight / parseFloat(getComputedStyle(e).lineHeight)));
  assert.equal(lines, 2);
  await shot('profile');
}

async function main() {
  if (out) fs.mkdirSync(out, { recursive: true });
  const executablePath = process.env.CHROME_PATH || (fs.existsSync(systemChrome) ? systemChrome : undefined);
  const browser = await chromium.launch({ executablePath });
  const test = check.bind(null, browser);
  try {
    await test('index.html', 1024, 768, navigation);
    const sample = { ...records[0] };
    Object.assign(records[0], require('./fixtures/lesson-018-source-20261104.json'), { attachments: [] });
    for (const width of [901, 912, 995, 1280, 1399]) {
      await test('article.html?slug=' + records[0].slug, width, 850, reading);
    }
    records[0] = sample;
    for (const width of [1024, 1280, 1440]) {
      await test('kurumi.html', width, 768, exhibit, true);
    }
    for (const [width,height] of [[568,320], [740,445], [844,390], [932,430]]) {
      await test('index.html', width, height, async (page, shot) => {
        const actions = await page.locator('.hero-actions').boundingBox();
        assert(actions.y + actions.height <= height, 'primary links below fold');
        await shot('home');
        await page.locator('.menu-toggle').click();
        const nav = page.locator('.site-nav');
        await nav.evaluate(e => { e.scrollTop = e.scrollHeight; });
        assert((await nav.boundingBox()).y >= (await page.locator('.site-header').boundingBox()).height);
        await shot('menu');
      });
    }
    await test('index.html', 390, 844, async (page, shot) => {
      const title = await page.locator('#videos h2').boundingBox();
      const link = await page.locator('#videos .section-heading-link').boundingBox();
      assert(Math.abs(title.y + title.height/2 - link.y - link.height/2) < 1);
      await page.locator('#videos').evaluate(e => scrollBy(0, e.getBoundingClientRect().top - 68));
      await shot('videos');
    });
    await test('index.html', 1024, 768, async (page, shot) => {
      const note = await page.locator('.vertical-note').boundingBox();
      assert(note.x + note.width < (await page.locator('.mobile-control-dock').boundingBox()).x);
      await shot('note');
    });
    for (const width of [768, 1200, 1280]) {
      await test('articles.html', width, 900, async (page, shot) => {
        const last = page.locator('#topicFilters button').last();
        await last.waitFor();
        assert(await page.locator('#topicFilters').evaluate(e => e.clientWidth >= e.scrollWidth));
        await shot('catalog');
        await last.click();
        assert.equal(await last.getAttribute('aria-pressed'), 'true');
      });
    }
    await test('works.html', 1280, 720, async (page, shot) => {
      for (const name of ['桌宠','视觉','比赛']) {
        await page.locator('#worksToolbar').getByText(name, { exact: true }).click();
        const card = page.locator('#worksGrid .work-card:only-child');
        await card.waitFor();
        assert.equal((await card.boundingBox()).width, (await page.locator('#worksGrid').boundingBox()).width);
        await page.locator('#worksToolbar').evaluate(e => scrollBy(0,e.getBoundingClientRect().top - 100));
        await shot('works-' + name);
      }
    });
    await test('kurumi.html', 390, 844, async (page, shot) => {
      await page.locator('.kurumi-art-grid').scrollIntoViewIfNeeded();
      const heights = await page.locator('.kurumi-art-card').evaluateAll(cards =>
        cards.map(card => card.querySelector('figcaption').offsetTop));
      assert(heights.length > 1 && new Set(heights).size === 1);
      await shot('gallery');
    });
    await test('pet.html', 900, 800, async (page, shot) => {
      await page.locator('#petEntry').waitFor({state:'hidden'});
      assert(await page.locator('.profile-level').evaluate(e => e.offsetHeight < 28 && e.scrollWidth <= e.clientWidth));
      await page.locator('.menu-toggle').click();
      await page.setViewportSize({width:1280,height:800});
      await page.locator('#visitToggle').click({trial:true});
      await page.setViewportSize({width:900,height:800});
      await shot('pet');
    });
    records[0].content += '\n\n| 分词方法 | 词表 | 时长 |\n| --- | --- | --- |\n| 单字 | 100 | 5 秒 |';
    for (const width of [320,390,430]) {
      await test('article.html?slug=review-0', width, 850, async (page, shot) => {
        const tables = page.locator('.article-table-scroll');
        await tables.last().scrollIntoViewIfNeeded();
        assert.equal(await tables.count(), 2);
        assert(await tables.first().evaluate(e => e.scrollWidth > e.clientWidth));
        assert(await tables.last().evaluate(e => e.scrollWidth <= e.clientWidth));
        await shot('table');
      });
    }
    Object.assign(records[0], { content_type:'video', content:'', attachments:[],
      video_url:origin + '/assets/ink-refinement-20261104/kurumi-hero.mp4' });
    for (const width of [390,1280]) {
      await test('article.html?slug=review-0', width, 844, async (page, shot) => {
        const duration = page.locator('.video-playback-info .video-duration');
        await duration.filter({ hasText:'时长' }).waitFor();
        assert.equal((await duration.boundingBox()).y, (await page.locator('.video-playback-info').boundingBox()).y);
        assert.equal(await page.locator('.video-description').count(),0);
        await shot('duration');
      });
    }
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
