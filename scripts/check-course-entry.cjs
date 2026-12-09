const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');
const bundled = path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules');
const { chromium } = require(require.resolve('playwright', { paths: [process.cwd(), bundled] }));
const { installFixtures, records } = require('./review-fixtures.cjs');

async function main() {
  const systemChrome = path.join(process.env.ProgramFiles || '', 'Google/Chrome/Application/chrome.exe');
  const executablePath = process.env.CHROME_PATH || (fs.existsSync(systemChrome) ? systemChrome : undefined);
  const browser = await chromium.launch({ executablePath });
  try {
    for (const width of [1440, 390]) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
      process.env.REVIEW_LOCAL_FILES = '1';
      await installFixtures(context);
      const lesson = { ...records[0], id: 'fixture-lesson', slug: 'ai-from-zero-lesson-018', title: '第18课｜课程目录验收' };
      const quantum = [12, 2].map(n => ({ ...records[0], id: 'q'+n, slug: 'quantum-mechanics-lesson-'+n, title: '第'+n+'课：量子课程验收' }));
      await context.route('**/rest/v1/articles?**', route => {
        const params = new URL(route.request().url()).searchParams;
        if (params.get('content_type') !== 'eq.article' || params.has('slug')) return route.fallback();
        return route.fulfill({ json: [lesson, ...quantum, ...records], headers: { 'access-control-allow-origin': '*' } });
      });
      const page = await context.newPage();
      await page.goto('http://localhost:8000/index.html');
      assert(await page.locator('#readingReturn').isHidden());
      await page.evaluate(record => localStorage.setItem('hutao-reading-positions', JSON.stringify({ [record.id]: {...record, ratio:.44, updatedAt:Date.now()} })), lesson);
      await page.reload();
      assert.equal(await page.locator('#readingReturn, #courseIndex').count(), 0);
      await page.goto('http://localhost:8000/articles.html');
      await page.locator('#readingReturnList img').evaluate(img => img.decode());
      assert.match(await page.locator('#readingReturnList').innerText(), /44%/);
      if (width === 390) {
        assert(await page.locator('#courseShelf').isHidden());
        await page.getByRole('button', {name:'课程合辑'}).click();
      }
      await page.locator('#courseIndex summary').click();
      await page.locator('#courseList a').waitFor();
      assert.match(await page.locator('#courseList a').innerText(), /18[\s\S]+44%/);
      await page.locator('#quantumIndex summary').click();
      assert.equal(await page.locator('#quantumCourseCount').innerText(), '共 2 课');
      assert.deepEqual(await page.locator('#quantumList a > small:first-child').allTextContents(), ['02','12']);
      assert.match(await page.locator('#quantumList a').first().getAttribute('href'), /quantum-mechanics-lesson-2/);
      assert.equal(await page.locator('#courseIndex').evaluate(el => el.open), false);
      const shelf = await page.locator('.course-shelf').boundingBox();
      const results = await page.locator('.catalog-results').boundingBox();
      assert(width >= 1200 ? shelf.x + shelf.width <= results.x : shelf.y + shelf.height <= results.y + 1);
      if (width === 390) {
        await page.goto('http://localhost:8000/articles.html#courseList');
        await page.locator('#courseList a').first().waitFor();
        assert.equal(await page.locator('[aria-controls="courseShelf"]').getAttribute('aria-expanded'), 'true');
        await page.locator('[aria-controls="catalogFilters catalogTopics"]').click();
        assert(await page.locator('#courseShelf').isHidden());
        await page.locator('#articleSearch').fill('山行');
        await page.waitForFunction(() => document.querySelectorAll('.article-list-card').length === 1);
        await page.setViewportSize({width:844,height:390});
        await page.locator('#catalogFilters #articleSearch').waitFor({timeout:3000});
        assert.equal(await page.locator('#articleSearch').inputValue(), '山行');
        await page.setViewportSize({width,height:844});
        await page.locator('.catalog-tools #articleSearch').waitFor({timeout:3000});
        await page.locator('#clearFilters').click();
        await page.waitForFunction(() => document.querySelectorAll('.article-list-card').length === 8);
      }
      await page.goto('http://localhost:8000/index.html');
      await page.locator('.station-summary').first().scrollIntoViewIfNeeded();
      for (const icon of await page.locator('#stationFavorites img').all()) await icon.evaluate(img => img.decode());
      await page.locator('#stationFavorites img').first().evaluate(img => { img.src = '/missing-logo.png'; });
      await page.waitForFunction(() => document.querySelector('#stationFavorites .friend-logo:empty')?.dataset.initial);
      await page.goto('http://localhost:8000/videos.html');
      await page.locator('.video-title-card').nth(1).waitFor();
      assert.match(await page.locator('.video-title-card').nth(1).innerText(), /未题封面的录像/);
      await context.close();
      console.log('PASS course, resume, station icons and video title card at ' + width);
    }
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
