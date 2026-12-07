(function () {
  'use strict';
  const motion = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  function read(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }
  function write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} }

  let codeObserver;
  function setupCodeBlocks(root) {
    codeObserver?.disconnect();
    const blocks = root.querySelectorAll('.article-body .reading-code');
    if (!blocks.length) return;
    function updateEdge(pre) {
      const overflows = pre.scrollWidth > pre.clientWidth + 1;
      pre.tabIndex = overflows ? 0 : -1;
      pre.parentElement.classList.toggle('more-code-right', overflows && pre.scrollLeft + pre.clientWidth < pre.scrollWidth - 1);
    }
    if (typeof ResizeObserver === 'function') {
      codeObserver = new ResizeObserver(entries => entries.forEach(({target}) => updateEdge(target)));
    }
    for (const block of blocks) {
      const pre = block.querySelector('pre');
      codeObserver?.observe(pre);
      updateEdge(pre);
      if (block.querySelector('button')) continue;
      pre.addEventListener('scroll', () => updateEdge(pre), {passive: true});
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = '复制代码';
      button.setAttribute('aria-live', 'polite');
      block.querySelector('.code-toolbar').append(button);
      let reset;
      button.onclick = async () => {
        const code = pre.querySelector('code');
        clearTimeout(reset);
        try {
          await navigator.clipboard.writeText(code.textContent);
          button.textContent = '已复制';
        } catch {
          const range = document.createRange();
          range.selectNodeContents(code);
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
          button.textContent = '已选中，请复制';
        }
        reset = setTimeout(() => { button.textContent = '复制代码'; }, 2400);
      };
    }
    document.fonts?.ready.then(() => blocks.forEach(block => {
      if (block.isConnected) updateEdge(block.querySelector('pre'));
    }));
  }
  setupCodeBlocks(document);
  window.addEventListener('article:rendered', event => setupCodeBlocks(event.detail.root));

  function setupToc(body) {
    let bar = document.querySelector('.mobile-reading-bar');
    if (!bar) {
      bar = document.createElement('div'); bar.className = 'mobile-reading-bar';
      bar.innerHTML = '<a href="./articles.html">← 返回文章</a><div class="mobile-reading-actions"><button type="button" class="reading-more">更多</button></div>';
      bar.querySelector('button').onclick = () => document.querySelector('.menu-toggle')?.click();
      document.body.append(bar); document.body.classList.add('has-mobile-reading-bar');
    }
    const toc = document.querySelector('#articleToc');
    const headings = [...body.querySelectorAll('h1,h2,h3')];
    if (headings.length < 2) return;
    const details = document.createElement('details');
    details.innerHTML = '<summary>此卷目录</summary>';
    const list = document.createElement('ol');
    headings.forEach((heading, i) => {
      if (!heading.id) heading.id = `chapter-${i + 1}`;
      if (!heading.hasAttribute('tabindex')) heading.tabIndex = -1;
      const li = document.createElement('li');
      li.className = `toc-level-${heading.tagName.slice(1)}`;
      const link = document.createElement('a');
      link.href = `#${heading.id}`;
      link.textContent = heading.textContent;
      li.append(link); list.append(li);
    });
    details.append(list); toc.replaceChildren(details); body.before(toc); toc.hidden = false;
    const wide = matchMedia('(min-width:1400px)');
    details.open = wide.matches;
    wide.addEventListener('change', () => { details.open = wide.matches; });
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'reading-toc-trigger'; button.textContent = '目录';
    button.setAttribute('aria-haspopup', 'dialog');
    const dialog = document.createElement('dialog');
    dialog.className = 'reading-toc-dialog'; dialog.setAttribute('aria-label', '此卷目录');
    dialog.innerHTML = '<header><strong>此卷目录</strong><button type="button" aria-label="关闭目录">×</button></header>';
    dialog.append(list.cloneNode(true));
    const mobile = matchMedia('(max-width:900px)');
    let inReading = true;
    const placeToc = () => {
      const parent = mobile.matches ? bar.querySelector('.mobile-reading-actions') : (document.querySelector('.mobile-control-dock') || document.body);
      parent.prepend(button); button.hidden = mobile.matches ? false : !inReading;
    };
    mobile.addEventListener('change', placeToc); placeToc();
    document.body.append(dialog);
    const readingObserver = new IntersectionObserver(entries => { inReading = entries[0].isIntersecting; button.hidden = mobile.matches ? false : !inReading; });
    readingObserver.observe(body);
    button.onclick = () => {
      dialog.showModal();
      dialog.querySelector('a.active')?.scrollIntoView({ block: 'nearest' });
    };
    dialog.querySelector('button').onclick = () => dialog.close();
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
      const link = event.target.closest('a');
      if (!link) return;
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      dialog.close();
      const target = document.getElementById(decodeURIComponent(link.hash.slice(1)));
      target?.focus({ preventScroll: true });
    });
    // Both lists follow document order, including headings with non-ASCII IDs.
    const linkLists = [list, dialog.querySelector('ol')].map(el => el.querySelectorAll('a'));
    let activeIndex = -1;
    function syncChapter() {
      const readingLine = Math.max(readingInset(), innerHeight * 0.3);
      let low = 0, high = headings.length;
      while (low < high) {
        const middle = Math.floor((low + high) / 2);
        if (headings[middle].getBoundingClientRect().top <= readingLine) low = middle + 1;
        else high = middle;
      }
      const next = Math.max(0, low - 1);
      if (next === activeIndex) return;
      for (const links of linkLists) {
        const previous = links[activeIndex], current = links[next];
        if (previous && current.getClientRects().length && motion() !== 'auto') {
          const distance = previous.getBoundingClientRect().top - current.getBoundingClientRect().top;
          current.style.setProperty('--toc-distance', Math.max(-56, Math.min(56, distance)) + 'px');
        }
        previous?.classList.remove('active');
        previous?.removeAttribute('aria-current');
        current.classList.add('active');
        current.setAttribute('aria-current', 'location');
      }
      activeIndex = next;
    }
    let frame = 0;
    function scheduleChapter() {
      if (frame) return;
      frame = requestAnimationFrame(() => { frame = 0; syncChapter(); });
    }
    window.addEventListener('scroll', scheduleChapter, { passive: true });
    window.addEventListener('resize', scheduleChapter);
    new ResizeObserver(scheduleChapter).observe(body);
    syncChapter();
  }

  function readingInset() {
    const bar = document.querySelector('.mobile-reading-bar');
    return bar && getComputedStyle(bar).display !== 'none' ? bar.getBoundingClientRect().height + 24 : 96;
  }
  function setupResume(article) {
    if (article.content_type === 'video') return;
    const body = document.querySelector('#articleDetail .article-body');
    const key = 'hutao-reading-positions';
    const cover = window.articleService.articleCover(article).url;
    const positions = read(key, {});
    const saved = positions[article.id];
    let interacted = false, timer;
    const ratio = () => { const inset = readingInset(); return Math.max(0, Math.min(1, (inset - body.getBoundingClientRect().top) / Math.max(1, body.offsetHeight - innerHeight + inset))); };
    function save() {
      if (!interacted || document.documentElement.classList.contains('ink-site-loading')) return;
      const value = ratio();
      const items = read(key, {});
      if (value > .98) delete items[article.id];
      else if (value > .03) items[article.id] = { ratio: value, title: article.title, slug: article.slug, cover: cover.startsWith('data:') ? null : cover, updatedAt: Date.now() };
      else delete items[article.id];
      write(key, Object.fromEntries(Object.entries(items).sort((a,b) => b[1].updatedAt - a[1].updatedAt).slice(0,100)));
    }
    if (saved?.ratio > .03 && saved.ratio < .98 && !location.hash) {
      const notice = document.createElement('div'); notice.className = 'reading-resume';
      notice.innerHTML = '<span></span><button type="button">继续阅读</button><button type="button">从头阅读</button>';
      notice.querySelector('span').textContent = `上次读到 ${Math.round(saved.ratio * 100)}%`;
      document.querySelector('.article-detail-header').after(notice);
      const [resume, reset] = notice.querySelectorAll('button');
      resume.onclick = async () => {
        await (window.InkLottie?.loaded || document.fonts?.ready);
        notice.remove(); interacted = true;
        const inset = readingInset();
        const top = scrollY + body.getBoundingClientRect().top - inset + saved.ratio * Math.max(1, body.offsetHeight - innerHeight + inset);
        scrollTo({ top, behavior: motion() });
      };
      reset.onclick = () => { delete positions[article.id]; write(key, positions); notice.remove(); };
    }
    ['wheel','touchstart','keydown'].forEach(type => window.addEventListener(type, () => { interacted = true; }, { passive: true }));
    window.addEventListener('scroll', () => {
      document.querySelector('#readingProgress').style.transform = `scaleX(${ratio()})`;
      clearTimeout(timer); timer = setTimeout(save, 350);
    }, { passive: true });
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  }
  window.ArticleReading = { setupToc, setupResume };
}());
