(function () {
  const scriptBase = new URL('.', document.currentScript.src);
  const searchModules = new Map();
  function loadSearchModule(path) {
    if (!searchModules.has(path)) {
      searchModules.set(path, new Promise((resolve, reject) => {
        const script = document.createElement('script'); script.src = new URL(path, scriptBase).href;
        script.onload = resolve;
        script.onerror = () => { searchModules.delete(path); script.remove(); reject(new Error('搜索模块未能加载')); };
        document.head.append(script);
      }));
    }
    return searchModules.get(path);
  }
  async function searchPublishedContent() {
    if (!window.articleService) {
      if (!window.supabase) await loadSearchModule('./assets/vendor/supabase/supabase-2.108.2.js');
      if (!window.BLOG_CONFIG) await loadSearchModule('./supabase-config.js');
      await loadSearchModule('./article-service.js?v=20261010-p1');
    }
    if (!window.articleService?.configured) throw new Error('内容服务暂不可用');
    return window.articleService.readPublicFeed();
  }
  const storageKey = "hutao-theme";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "theme-toggle";
  button.setAttribute("aria-label", "切换明暗主题");

  function render() {
    const dark = document.documentElement.dataset.theme === "dark";
    button.textContent = dark ? "昼" : "夜";
    button.title = dark ? "切换为日间主题" : "切换为夜间主题";
  }

  button.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.classList.add('theme-washing');
    clearTimeout(window.themeWashTimer);
    window.themeWashTimer = setTimeout(() => document.documentElement.classList.remove('theme-washing'), 420);
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem(storageKey, next); } catch { /* Theme remains active in this tab. */ }
    button.getAnimations().filter(animation => animation.id === 'theme-ink').forEach(animation => animation.cancel());
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      button.animate([{ boxShadow: '0 0 0 1px var(--ink-soft)' }, { boxShadow: '0 0 8px 9px transparent' }],
        { id: 'theme-ink', duration: 360, easing: 'ease-out' });
    }
    render();
  });

  render();
  document.body.appendChild(button);

  const warmUpFonts = () => {
    if (!document.fonts?.load) return;
    Promise.allSettled([
      document.fonts.load('48px "Blog Brush"', "桃"),
    ]).catch(() => {});
  };

  // The loading seal owns font readiness on pages using InkLottie.
  if (!window.InkLottie) warmUpFonts();

  const header = document.querySelector(".site-header");
  const navigation = header?.querySelector("nav");
  let menuToggle = header?.querySelector(".menu-toggle");
  let mobileChromeController = null;
  let closeMobileNavigation = () => {};

  if (header && navigation) {
    const menuHeading = document.createElement('div'); menuHeading.className = 'mobile-nav-heading';
    menuHeading.innerHTML = '<small>此间目录</small>';
    navigation.prepend(menuHeading);
    const menuDismiss = document.createElement('button'); menuDismiss.type = 'button'; menuDismiss.className = 'mobile-nav-dismiss';
    menuDismiss.textContent = '收起导航 ×'; navigation.append(menuDismiss);
    const primary = document.createElement('div'); primary.className = 'nav-primary';
    const secondary = document.createElement('div'); secondary.className = 'nav-secondary';
    const mainPages = ['articles', 'works', 'videos'];
    mainPages.forEach(page => {
      const link = navigation.querySelector(`[data-nav-page="${page}"]`);
      if (!link) return;
      primary.append(link);
    });
    navigation.querySelectorAll(':scope > a').forEach(link => secondary.append(link));
    navigation.append(primary, secondary);
    const inertBeforeMenu = new Map();
    navigation.classList.add("site-nav");
    const mobileNavigation = matchMedia('(max-width:1080px)');
    navigation.inert = mobileNavigation.matches;
    if (!navigation.id) navigation.id = "siteNav";

    if (!menuToggle) {
      menuToggle = document.createElement("button");
      menuToggle.type = "button";
      menuToggle.className = "menu-toggle";
      menuToggle.innerHTML = '<span></span><span></span><span class="sr-only">打开导航</span>';
      header.insertBefore(menuToggle, navigation);
    }

    menuToggle.setAttribute("aria-controls", navigation.id);
    menuToggle.setAttribute("aria-expanded", "false");
    if (!menuToggle.hasAttribute("aria-label")) {
      menuToggle.setAttribute("aria-label", "打开导航");
    }

    const currentPage = document.body.dataset.navParent || document.body.dataset.page;
    if (currentPage) {
      navigation.querySelectorAll("[data-nav-page]").forEach((link) => {
        link.classList.toggle("active", link.dataset.navPage === currentPage);
      });
    }

    const setMenuOpen = (open) => {
      if (open) mobileChromeController?.forceVisible();
      navigation.classList.toggle("open", open);
      navigation.inert = mobileNavigation.matches && !open;
      menuToggle.classList.toggle("open", open);
      menuToggle.setAttribute("aria-expanded", String(open));
      menuToggle.setAttribute("aria-label", open ? "关闭导航" : "打开导航");
      const menuLabel = menuToggle.querySelector(".sr-only");
      if (menuLabel) menuLabel.textContent = open ? "关闭导航" : "打开导航";
      document.documentElement.classList.toggle("mobile-nav-open", open);
      document.body.classList.toggle("mobile-nav-open", open);
      if (open) {
        document.querySelectorAll('main, body > footer, .mobile-control-dock, .reading-toc-trigger, .mobile-reading-bar, .site-header .brand').forEach(element => {
          if (!inertBeforeMenu.has(element)) inertBeforeMenu.set(element, element.inert);
          element.inert = true;
        });
      } else {
        inertBeforeMenu.forEach((inert, element) => { element.inert = inert; });
        inertBeforeMenu.clear();
      }
      mobileChromeController?.reset();
      document.dispatchEvent(new CustomEvent('mobile-navigation-change', { detail: { open } }));
    };
    closeMobileNavigation = () => setMenuOpen(false);
    menuDismiss.onclick = () => { setMenuOpen(false); menuToggle.focus({ preventScroll: true }); };

    menuToggle.addEventListener("click", () => setMenuOpen(!navigation.classList.contains("open")));
    navigation.addEventListener("click", (event) => {
      if (event.target.closest("a") || event.target === navigation) setMenuOpen(false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && navigation.classList.contains("open")) setMenuOpen(false);
      if (event.key === 'Tab' && navigation.classList.contains('open')) {
        const targets = [menuToggle, header.querySelector('.site-search-trigger'), ...navigation.querySelectorAll('a, button')].filter((element, i, all) => element && all.indexOf(element) === i && element.getClientRects().length && !element.inert);
        const current = targets.indexOf(document.activeElement);
        const next = (current + (event.shiftKey ? -1 : 1) + targets.length) % targets.length;
        event.preventDefault(); targets[next].focus({ preventScroll: true }); targets[next].scrollIntoView({ block: 'nearest' });
      }
    });
    mobileNavigation.addEventListener('change', () => setMenuOpen(false));
  }

  const searchButton = document.createElement("button");
  searchButton.type = "button";
  searchButton.className = "site-search-trigger";
  searchButton.setAttribute("aria-label", "搜索全站内容");
  searchButton.setAttribute('aria-haspopup', 'dialog');
  searchButton.setAttribute('aria-keyshortcuts', '/');
  searchButton.title = "搜索全站（/）";
  searchButton.innerHTML = '<span class="search-lens" aria-hidden="true"></span><span>搜索全站</span>';
  const homeSearch = document.body.classList.contains('home-page');
  if (header) {
    header.insertBefore(searchButton, navigation || null);
  }

  const searchDialog = document.createElement("dialog");
  searchDialog.className = "site-search-dialog";
  searchDialog.setAttribute('aria-labelledby', 'siteSearchTitle');
  searchDialog.innerHTML = `
    <div class="site-search-shell">
      <header>
        <div><small>卷中寻迹 · 全站检索</small><strong id="siteSearchTitle">寻卷</strong></div>
        <button type="button" data-search-close aria-label="关闭搜索">×</button>
      </header>
      <label class="site-search-field">
        <span aria-hidden="true">⌕</span>
        <input type="search" aria-label="搜索全站内容" placeholder="搜索文章、视频、作品或标签……" autocomplete="off" />
        <kbd>ESC</kbd>
      </label>

      <div class="search-type-filters" role="group" aria-label="搜索内容类型">
        <button type="button" data-search-type="all" aria-pressed="true">全部</button>
        <button type="button" data-search-type="article" aria-pressed="false">文章</button>
        <button type="button" data-search-type="video" aria-pressed="false">视频</button>
        <button type="button" data-search-type="work" aria-pressed="false">作品</button>
      </div>
      <div class="search-status" role="status" hidden></div>
      <div class="site-search-results" aria-live="polite">
        <p>输入关键词开始搜索，也可以使用快捷入口。</p>
      </div>
      <nav class="site-quick-links" aria-label="快捷入口">
        <a href="./index.html">首页</a>
        <a href="./articles.html">文章</a>
        <a href="./videos.html">视频</a>
        <a href="./works.html">作品</a>
        <a href="./kurumi.html">胡桃绘卷</a>
        <button type="button" data-search-bookmarks aria-pressed="false">我的收藏</button>
      </nav>
    </div>`;
  document.body.appendChild(searchDialog);

  const searchInput = searchDialog.querySelector("input");
  const searchResults = searchDialog.querySelector(".site-search-results");
  let searchableWorks = null;
  let searchType = 'all';
  let searchLimit = 8;
  let searchPending = false;
  const searchStatus = searchDialog.querySelector('.search-status');
  const typeFilters = searchDialog.querySelector('.search-type-filters');
  typeFilters.addEventListener('click', event => {
    const button = event.target.closest('[data-search-type]');
    if (!button) return;
    searchType = button.dataset.searchType; searchLimit = 8;
    typeFilters.querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    renderSearchResults(searchInput.value);
  });
  function localWorks() {
    return (window.HutaoWorksData?.works || []).map(work => ({ ...work, content_type: 'work', excerpt: work.description, tags: work.tech, searchUrl: work.demo }));
  }
  function updateSearchStatus(text, retry = false) {
    searchStatus.replaceChildren(); searchStatus.hidden = !text;
    const copy = document.createElement('span'); copy.textContent = text; searchStatus.append(copy);
    if (retry) {
      const button = document.createElement('button'); button.type = 'button'; button.textContent = '重新读取';
      button.onclick = () => loadSearchContent(); searchStatus.append(button);
    }
  }
  async function loadSearchContent() {
    if (searchPending) return;
    searchPending = true;
    updateSearchStatus('正在更新文章与视频，作品可以先行搜索……');
    let timer;
    try {
      searchableWorks = await Promise.race([
        searchPublishedContent(),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), 7000); }),
      ]);
      window.ContentCache?.write('search', searchableWorks);
      updateSearchStatus('');
    } catch {
      const cached = window.ContentCache?.read('search');
      searchableWorks = cached?.items || window.SEO_FEED || null;
      updateSearchStatus(searchableWorks ? '暂时连不上，先翻翻已存的篇章。' : '文章与视频暂时无法读取，仍可搜索站内作品。', true);
    } finally {
      clearTimeout(timer); searchPending = false;
      if (searchDialog.open) {
        const focused = searchResults.contains(document.activeElement) && document.activeElement.closest('a.site-result');
        renderSearchResults(searchInput.value);
        if (focused) {
          const replacement = Array.from(searchResults.querySelectorAll('a.site-result')).find(link => link.href === focused.href);
          (replacement || searchInput).focus({ preventScroll: true });
        }
      }
    }
  }
  let searchClosing = false;
  let searchOpeningTimer;
  let searchReturnFocus = null;
  let bookmarksMode = false;
  const bookmarksButton = searchDialog.querySelector('[data-search-bookmarks]');

  function showBookmarks() {
    bookmarksMode = true;
    bookmarksButton.setAttribute('aria-pressed', 'true');
    searchInput.placeholder = '搜索已收藏的标题、分类或标签……';
    renderSearchResults(searchInput.value);
  }
  document.querySelector('#homeBookmarks')?.addEventListener('click', () => {
    openSearch(document.querySelector('#homeBookmarks')); showBookmarks();
  });
  function renderReadingReturn() {
    const list = document.querySelector('#readingReturnList');
    if (!list) return;
    list.replaceChildren();
    let positions = {}, bookmarks = [];
    try { positions = JSON.parse(localStorage.getItem('hutao-reading-positions') || '{}'); } catch {}
    try { bookmarks = JSON.parse(localStorage.getItem('hutao-bookmarked-articles') || '[]'); } catch {}
    const known = [...(window.SEO_FEED || []), ...bookmarks, ...(window.ContentCache?.read('search')?.items || []), ...(window.ContentCache?.read('articles')?.items || [])];
    const entries = Object.entries(positions).filter(([, item]) => item && item.ratio > .03 && item.ratio < .98)
      .sort((a, b) => b[1].updatedAt - a[1].updatedAt);
    for (const [id, item] of entries) {
      const record = known.find(work => String(work.id) === id || work.slug === item.slug);
      const slug = item.slug || record?.slug;
      if (!slug) continue;
      const link = document.createElement('a');
      link.href = `./article.html?slug=${encodeURIComponent(slug)}`;
      const image = document.createElement('img');
      image.width = 96; image.height = 60; image.alt = ''; image.loading = 'lazy';
      const article = record || { id, slug };
      image.src = item.cover || window.articleService.articleCover(article).url;
      image.addEventListener('error', () => { image.src = window.articleService.fallbackCover(article).url; }, { once: true });
      link.className = 'reading-return-card';
      const title = document.createElement('strong'); title.textContent = item.title || record?.title || '继续阅读';
      const ratio = Math.round(item.ratio * 100);
      const progress = document.createElement('span');
      progress.className = 'resume-progress';
      progress.textContent = `已读 ${ratio}%`;
      progress.style.setProperty('--read-percent', ratio + '%');
      const action = document.createElement('span');
      action.className = 'resume-open';
      action.textContent = '继续阅读 →';
      link.append(image, title, progress, action);
      list.append(link);
      if (list.children.length === 3) break;
    }
    const section = list.closest('.reading-return');
    section.hidden = list.children.length === 0;
    section.classList.toggle('has-reading-history', !section.hidden);
  }
  renderReadingReturn();
  window.addEventListener('pageshow', renderReadingReturn);
  window.addEventListener('storage', renderReadingReturn);
  bookmarksButton.addEventListener('click', () => {
    bookmarksMode = !bookmarksMode;
    bookmarksButton.setAttribute('aria-pressed', String(bookmarksMode));
    searchInput.placeholder = bookmarksMode ? '搜索已收藏的标题、分类或标签……' : '搜索文章、视频、作品或标签……';
    renderSearchResults(searchInput.value);
  });
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  function workTypeLabel(work) {
    return work.content_type === "work" ? "作品" : work.content_type === "video" ? "视频" : "文章";
  }

  function highlighted(text, pattern) {
    const fragment = document.createDocumentFragment();
    let start = 0;
    for (const match of text.matchAll(pattern)) {
      fragment.append(text.slice(start, match.index));
      const mark = document.createElement('mark');
      mark.textContent = match[0];
      fragment.append(mark);
      start = match.index + match[0].length;
    }
    fragment.append(text.slice(start));
    return fragment;
  }

  function searchMatch(work, pattern, keyword) {
    if (searchType !== 'all' && (work.content_type || 'article') !== searchType) return null;
    const lesson = window.articleService?.lessonInfo?.(work);
    const rawTitle = work.title || '';
    const displayTitle = lesson?.title || rawTitle;
    const title = displayTitle.search(pattern) < 0 && rawTitle.search(pattern) >= 0 ? rawTitle : displayTitle;
    const byline = lesson?.label || work.category || '随笔';
    const titleIndex = title.search(pattern);
    const category = work.category || '';
    const tags = (work.tags || []).filter(tag => typeof tag === 'string' && tag.search(pattern) >= 0);
    const categoryHit = category.search(pattern) >= 0;
    const metaHit = byline.search(pattern) >= 0 || categoryHit || tags.length > 0;
    const excerpt = (work.excerpt || '').replace(/\s+/g, ' ').trim();
    const hit = excerpt.search(pattern);
    if (titleIndex < 0 && !metaHit && hit < 0) return null;

    let context = '';
    if (tags.length) {
      context = tags.map(tag => '# ' + tag).join('  ');
    } else if (category !== byline && categoryHit) {
      context = category;
    } else if (excerpt) {
      const start = Math.max(hit, 0);
      const left = Array.from(excerpt.slice(0, start));
      const tail = Array.from(excerpt.slice(start));
      const limit = Math.max(46, Array.from(keyword).length);
      context = (left.length > 15 ? '…' : '') + left.slice(-15).join('') +
        tail.slice(0, limit).join('') + (tail.length > limit ? '…' : '');
    }
    const rank = title.toLowerCase() === keyword ? 0 : titleIndex === 0 ? 1 : titleIndex > 0 ? 2 : metaHit ? 3 : 4;
    return {work, title, byline, context, rank};
  }

  function renderSearchResults(query) {
    const keyword = query.trim().toLowerCase();
    typeFilters.hidden = bookmarksMode;
    searchResults.replaceChildren();
    if (bookmarksMode) {
      let bookmarks = [];
      try { bookmarks = JSON.parse(localStorage.getItem('hutao-bookmarked-articles') || '[]'); } catch {}
      const matches = bookmarks.filter(item => [item.title, item.category, ...(item.tags || [])].join(' ').toLowerCase().includes(keyword));
      const caption = document.createElement('p'); caption.className = 'site-search-caption';
      caption.textContent = `我的收藏 · ${matches.length} / ${bookmarks.length} 篇（当前浏览器）`;
      searchResults.append(caption);
      if (!matches.length) {
        const empty = document.createElement('div'); empty.className = 'bookmark-empty';
        const image = document.createElement('img'); image.src = new URL('assets/journey-ink/g1-bookmarks-empty.webp', scriptBase).href;
        image.alt = ''; image.width = 180; image.height = 120;
        const title = document.createElement('strong'); title.textContent = bookmarks.length ? '这一卷，尚未寻得' : '书箧尚空，等一卷心头好';
        const copy = document.createElement('p'); copy.textContent = bookmarks.length ? '试试其他关键词，或查看全部收藏。' : '阅读文章时点击“收藏此卷”，下次便能在这里重逢。';
        const browse = document.createElement('a'); browse.href = './articles.html'; browse.textContent = '去文章里逛逛 →';
        empty.append(image, title, copy);
        if (keyword) {
          const clear = document.createElement('button'); clear.type = 'button'; clear.textContent = '清空关键词';
          clear.onclick = () => { searchInput.value = ''; searchInput.focus(); renderSearchResults(''); };
          empty.append(clear);
        }
        empty.append(browse); searchResults.append(empty);
      }
      matches.forEach(item => {
        const row = document.createElement('div'); row.className = 'bookmark-row';
        const link = document.createElement('a'); link.href = `./article.html?slug=${encodeURIComponent(item.slug)}`;
        const title = document.createElement('strong'); title.textContent = item.title; link.append(title);
        const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = '移除'; remove.setAttribute('aria-label', `移除收藏：${item.title}`);
        remove.onclick = () => {
          try { localStorage.setItem('hutao-bookmarked-articles', JSON.stringify(bookmarks.filter(saved => saved.id !== item.id))); } catch {}
          window.dispatchEvent(new Event('bookmarkschange')); renderSearchResults(searchInput.value);
        };
        row.append(link, remove); searchResults.append(row);
      });
      return;
    }
    if (!keyword) {
    let bookmarks = [];
    try {
      bookmarks = JSON.parse(localStorage.getItem("hutao-bookmarked-articles") || "[]");
    } catch {}
    if (!bookmarks.length) {
      window.InkAssets?.state(searchResults, { title: '翻开一卷江湖', detail: '输入关键词开始搜索，也可以使用快捷入口。' });
      const browse = document.createElement('a'); browse.className = 'search-browse'; browse.href = './articles.html'; browse.textContent = '先去翻翻文章 →'; searchResults.append(browse);
      return;
    }
    const heading = document.createElement("p");
    heading.className = "site-search-caption";
    heading.textContent = "最近收藏";
    searchResults.appendChild(heading);
    bookmarks.slice(0, 4).forEach((item) => {
      const link = document.createElement("a");
      link.href = `./article.html?slug=${encodeURIComponent(item.slug)}`;
      link.innerHTML = `<span>收藏</span><strong></strong><small>继续阅读 →</small>`;
      link.querySelector("strong").textContent = item.title;
      searchResults.appendChild(link);
    });
    const all = document.createElement('button'); all.type = 'button'; all.className = 'bookmark-all'; all.textContent = `查看全部收藏（${bookmarks.length}）`;
    all.onclick = showBookmarks; searchResults.append(all);
    return;
    }

    const literal = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(literal, 'giu');
    const allMatches = [...localWorks(), ...(searchableWorks || [])]
      .map(work => searchMatch(work, pattern, keyword)).filter(Boolean).sort((a, b) => a.rank - b.rank);
    const count = document.createElement('p');
    count.className = 'site-search-caption';
    count.textContent = `找到 ${allMatches.length} 项内容`;
    searchResults.append(count);
    if (!allMatches.length) {
      window.InkAssets?.state(searchResults, { title: '未寻得合卷内容', detail: `没有找到与“${keyword}”相关的内容，换个关键词试试。`, action: '清空关键词', onAction: () => { searchInput.value = ''; searchInput.focus(); renderSearchResults(''); } });
      return;
    }
    for (const {work, title, byline, context} of allMatches.slice(0, searchLimit)) {
      const link = document.createElement('a');
      link.className = 'site-result';
      link.href = work.searchUrl || window.articleService?.articleUrl(work) || `./article.html?slug=${encodeURIComponent(work.slug)}`;
      const type = document.createElement('span');
      type.textContent = workTypeLabel(work);
      const meta = document.createElement('small');
      meta.append(highlighted(byline, pattern));
      const heading = document.createElement('strong');
      heading.append(highlighted(title, pattern));
      link.append(type, meta, heading);
      if (context) {
        const detail = document.createElement('p');
        detail.className = 'site-result-context';
        detail.append(highlighted(context, pattern));
        link.append(detail);
      }
      searchResults.append(link);
    }
    if (allMatches.length > searchLimit) {
      const more = document.createElement('button');
      more.type = 'button'; more.className = 'search-more';
      more.textContent = `查看全部结果（${allMatches.length}）`;
      more.onclick = () => {
        const firstNew = searchLimit;
        searchLimit = allMatches.length;
        renderSearchResults(searchInput.value);
        searchResults.querySelectorAll('a.site-result')[firstNew]?.focus();
      };
      searchResults.append(more);
    }
  }

  function openSearch(trigger = document.activeElement) {
    if (searchClosing || searchDialog.open) return;
    searchReturnFocus = navigation?.classList.contains('open')
      ? (document.querySelector('.mobile-reading-bar .reading-more') || menuToggle)
      : trigger;
    closeMobileNavigation();
    mobileChromeController?.forceVisible();
    if (!searchDialog.open) searchDialog.showModal();
    searchDialog.classList.remove("is-closing");
    searchDialog.classList.add("is-opening");
    document.documentElement.classList.add("search-dialog-open");
    document.body.classList.add("search-dialog-open");
    searchInput.value = "";
    bookmarksMode = false;
    bookmarksButton.setAttribute('aria-pressed', 'false');
    searchInput.placeholder = '搜索文章、视频、作品或标签……';
    renderSearchResults("");
    searchInput.focus({ preventScroll: true });
    searchOpeningTimer = window.setTimeout(() => {
      searchDialog.classList.remove("is-opening");
    }, reducedMotionQuery.matches ? 0 : 360);
    searchLimit = 8;
    if (searchableWorks === null) {
      searchableWorks = window.ContentCache?.read('search')?.items || window.SEO_FEED || null;
      renderSearchResults(searchInput.value);
      void loadSearchContent();
    }
  }

  function closeSearchAnimated() {
    if (!searchDialog.open || searchClosing) return;
    searchClosing = true;
    clearTimeout(searchOpeningTimer);
    searchDialog.classList.remove("is-opening");
    searchDialog.classList.add("is-closing");
    const finish = () => {
      searchDialog.close();
      searchClosing = false;
      searchDialog.classList.remove("is-closing");
    };
    // A reversed entrance can finish sooner than the full CSS duration.
    const fade = !reducedMotionQuery.matches && searchDialog.getAnimations()
      .find(animation => animation.transitionProperty === 'opacity');
    if (fade) fade.finished.then(finish, finish);
    else finish();
  }

  searchButton.addEventListener("click", () => openSearch(searchButton));
  searchDialog.querySelector("[data-search-close]").addEventListener("click", closeSearchAnimated);
  searchDialog.addEventListener("close", () => {
    if (searchDialog.open) return;
    document.documentElement.classList.remove("search-dialog-open");
    document.body.classList.remove("search-dialog-open");
    mobileChromeController?.forceVisible();
    mobileChromeController?.reset();
    const candidates = [searchReturnFocus, searchButton, document.querySelector('.reading-more'), menuToggle];
    const target = candidates.find(el => el && el !== document.body && el.getClientRects().length && !el.closest('[inert]'));
    target?.focus({ preventScroll: true });
    searchReturnFocus = null;
  });
  searchDialog.addEventListener("keydown", event => {
    if (event.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeSearchAnimated();
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || bookmarksMode) return;
    const inField = event.target === searchInput;
    if (!inField && !event.target.matches('a.site-result')) return;
    const rows = Array.from(searchResults.querySelectorAll('a.site-result'));
    if (!rows.length) return;
    if (inField && event.key === 'Enter') {
      event.preventDefault();
      rows[0].click();
    } else if (event.key === 'ArrowDown' || (!inField && event.key === 'ArrowUp')) {
      event.preventDefault();
      const next = rows.indexOf(event.target) + (event.key === 'ArrowDown' ? 1 : -1);
      (next < 0 ? searchInput : rows[Math.min(next, rows.length - 1)]).focus();
    }
  });
  searchDialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeSearchAnimated();
  });
  searchDialog.addEventListener("click", (event) => {
    if (event.target === searchDialog) closeSearchAnimated();
  });
  searchResults.addEventListener("click", (event) => {
    if (event.target.closest("a")) closeSearchAnimated();
  });
  searchInput.addEventListener("input", () => { searchLimit = 8; renderSearchResults(searchInput.value); });
  window.addEventListener("keydown", (event) => {
    const editing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "");
    if (event.key === "/" && !editing && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      openSearch();
    }
  });

  const backToTop = document.createElement("button");
  backToTop.type = "button";
  backToTop.className = "back-to-top";
  backToTop.setAttribute("aria-label", "返回顶部");
  backToTop.textContent = "↑";
  const ring = document.createElement("span");
  ring.className = "back-to-top-ring";
  ring.setAttribute("aria-hidden", "true");
  backToTop.append(ring);
  const footerRing = ring.cloneNode(false);
  document.body.appendChild(backToTop);
  backToTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" }));
  let backToTopFrame = 0;
  const updateBackToTop = () => {
    backToTopFrame = 0;
    const distance = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = distance > 0 ? Math.max(0, Math.min(1, window.scrollY / distance)) : 0;
    const angle = `${Math.round(ratio * 360)}deg`;
    ring.style.setProperty("--read-angle", angle);
    footerRing.style.setProperty("--read-angle", angle);
    backToTop.classList.toggle("visible", Math.max(0, window.scrollY) > 650);
  };
  const requestBackToTopUpdate = () => {
    if (backToTopFrame) return;
    backToTopFrame = window.requestAnimationFrame(updateBackToTop);
  };
  window.addEventListener("scroll", requestBackToTopUpdate, { passive: true });
  window.addEventListener("resize", requestBackToTopUpdate, { passive: true });
  updateBackToTop();

  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  let reducedMotion = reducedMotionQuery.matches;
  reducedMotionQuery.addEventListener("change", (event) => {
    reducedMotion = event.matches;
    if (reducedMotion) document.documentElement.classList.remove("cursor-ready");
    document.querySelectorAll(".ink-cursor-trail").forEach((trail) => {
      trail.getAnimations().forEach((animation) => animation.cancel());
      trail.remove();
    });
  });

  function setupMobileScrollChrome() {
    const mobileQuery = window.matchMedia("(max-width: 900px)");
    let lastScrollY = clampScrollY();
    let accumulatedDelta = 0;
    let scrollFrame = 0;
    let chromeVisible = true;

    const setVisible = (visible) => {
      chromeVisible = visible;
      document.body.classList.toggle("mobile-chrome-visible", visible);
      document.body.classList.toggle("mobile-chrome-hidden", !visible);
    };

    const hasOpenMobileOverlay = () => (
      document.documentElement.classList.contains("mobile-nav-open") ||
      document.body.classList.contains("mobile-nav-open") ||
      document.documentElement.classList.contains("search-dialog-open") ||
      document.body.classList.contains("search-dialog-open") ||
      Boolean(document.querySelector("dialog[open]")) ||
      /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "")
    );

    function clampScrollY() {
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      return Math.max(0, Math.min(window.scrollY || 0, maxScroll));
    }

    const reset = (show = false) => {
      lastScrollY = clampScrollY();
      accumulatedDelta = 0;
      if (!mobileQuery.matches) {
        setVisible(true);
        return;
      }
      if (show || lastScrollY <= 24 || hasOpenMobileOverlay()) setVisible(true);
    };

    const update = () => {
      scrollFrame = 0;

      if (!mobileQuery.matches) {
        reset();
        return;
      }

      const currentY = clampScrollY();
      const delta = currentY - lastScrollY;

      if (currentY <= 24 || hasOpenMobileOverlay()) {
        setVisible(true);
        accumulatedDelta = 0;
        lastScrollY = currentY;
        return;
      }

      if (Math.abs(delta) < 2) {
        lastScrollY = currentY;
        return;
      }

      const sameDirection = accumulatedDelta === 0 || Math.sign(accumulatedDelta) === Math.sign(delta);
      accumulatedDelta = sameDirection ? accumulatedDelta + delta : delta;

      if (accumulatedDelta > 14 && currentY > 90 && chromeVisible) {
        setVisible(false);
        accumulatedDelta = 0;
      } else if (accumulatedDelta < -10 && !chromeVisible) {
        setVisible(true);
        accumulatedDelta = 0;
      }

      lastScrollY = currentY;
    };

    const requestUpdate = () => {
      if (scrollFrame) return;
      scrollFrame = window.requestAnimationFrame(update);
    };

    const forceVisible = () => {
      setVisible(true);
      reset();
    };

    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", () => reset(true), { passive: true });
    window.addEventListener("orientationchange", () => reset(true), { passive: true });
    window.addEventListener("pageshow", () => reset(true), { passive: true });
    document.addEventListener("focusin", (event) => {
      if (event.target.closest?.("input, textarea, select")) forceVisible();
    });
    document.addEventListener("focusout", () => reset(true));

    mobileQuery.addEventListener?.("change", () => reset(true));
    reset(true);

    return { forceVisible, reset: () => reset(true), requestUpdate };
  }

  function setupMobileControlDock({ themeToggle, windToggle, backToTop }) {
    let dock = document.querySelector(".mobile-control-dock");

    if (!dock) {
      dock = document.createElement("div");
      dock.className = "mobile-control-dock";
      dock.setAttribute("aria-label", "页面快捷操作");
      document.body.appendChild(dock);
    }

    [backToTop, windToggle, themeToggle].filter(Boolean).forEach((control) => {
      dock.appendChild(control);
    });

    return dock;
  }

  function setupFloatingControls() {
    const windToggle = document.querySelector(".wind-toggle");
    const leftControls = [button].filter(Boolean);
    const rightControls = [windToggle, backToTop].filter(Boolean);
    if (!leftControls.length && !rightControls.length) return;

    document.body.classList.add("floating-controls-ready");

    if (!finePointer) {
      document.body.classList.remove("floating-left-open", "floating-right-open", "floating-controls-awake");
      if (!window.matchMedia("(max-width: 900px)").matches) {
        document.body.classList.add("floating-left-open", "floating-right-open");
      }
      return;
    }

    let frame = 0;
    let lastX = window.innerWidth / 2;
    let hideTimer = 0;
    let holdTimer = 0;

    const setSide = (side, visible) => {
      document.body.classList.toggle(`floating-${side}-open`, visible);
    };

    const scheduleHide = () => {
      window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => {
        if (Date.now() < holdTimer) {
          scheduleHide();
          return;
        }
        if (document.querySelector(".theme-toggle:hover, .wind-toggle:hover, .back-to-top:hover, .theme-toggle:focus-visible, .wind-toggle:focus-visible, .back-to-top:focus-visible")) return;
        setSide("left", false);
        setSide("right", false);
      }, 1200);
    };

    const updateFromPointer = () => {
      frame = 0;
      const edge = Math.min(90, Math.max(72, window.innerWidth * 0.06));
      if (lastX <= edge) setSide("left", true);
      if (lastX >= window.innerWidth - edge) setSide("right", true);
      scheduleHide();
    };

    window.addEventListener("pointermove", (event) => {
      lastX = event.clientX;
      if (!frame) frame = window.requestAnimationFrame(updateFromPointer);
    }, { passive: true });

    [...leftControls, ...rightControls].forEach((control) => {
      control.addEventListener("pointerenter", () => {
        if (leftControls.includes(control)) setSide("left", true);
        if (rightControls.includes(control)) setSide("right", true);
        window.clearTimeout(hideTimer);
      });
      control.addEventListener("pointerleave", scheduleHide);
      control.addEventListener("focus", () => {
        if (leftControls.includes(control)) setSide("left", true);
        if (rightControls.includes(control)) setSide("right", true);
      });
      control.addEventListener("blur", scheduleHide);
      control.addEventListener("click", () => {
        holdTimer = Date.now() + 1600;
        scheduleHide();
      });
    });
  }

  mobileChromeController = setupMobileScrollChrome();
  setupMobileControlDock({
    themeToggle: button,
    windToggle: document.querySelector(".wind-toggle"),
    backToTop,
  });
  // Controls remain discoverable; the dock owns layout at every viewport.
  if (navigation) {
    const utilities = document.createElement('div'); utilities.className = 'nav-utilities';
    const savedButton = document.createElement('button'); savedButton.type = 'button'; savedButton.textContent = '收藏';
    savedButton.onclick = () => { openSearch(savedButton); showBookmarks(); };
    utilities.append(savedButton);
    const petals = document.querySelector('#summonPetals');
    if (petals) {
      const summon = document.createElement('button'); summon.type = 'button'; summon.textContent = '唤桃花'; summon.className = 'nav-summon-petals';
      summon.onclick = () => { closeMobileNavigation(); petals.click(); }; utilities.append(summon);
    }
    navigation.append(utilities);
    const layout = matchMedia('(max-width:900px)');
    const placeUtilities = () => {
      if (layout.matches) {
        utilities.prepend(button);
        if (homeSearch && !navigation.classList.contains('open')) header.insertBefore(searchButton, menuToggle);
        else utilities.prepend(searchButton);
      }
      else { header.insertBefore(searchButton, menuToggle); document.querySelector('.mobile-control-dock')?.append(button); }
    };
    if (homeSearch) document.addEventListener('mobile-navigation-change', placeUtilities);
    layout.addEventListener('change', placeUtilities); placeUtilities();
    const topLink = document.createElement('button'); topLink.type = 'button'; topLink.className = 'mobile-scroll-top'; topLink.textContent = '回到卷首 ↑';
    topLink.prepend(footerRing);
    topLink.onclick = () => backToTop.click(); document.querySelector('body > footer')?.append(topLink);
  }

  // Keep dialogs inside the visual viewport when a phone keyboard is open.
  let viewportFrame = 0;
  const updateVisualViewport = () => {
    viewportFrame = 0;
    const viewport = window.visualViewport;
    const height = viewport?.height || innerHeight;
    document.documentElement.style.setProperty('--visual-viewport-height', `${height}px`);
    document.documentElement.style.setProperty('--visual-viewport-top', `${viewport?.offsetTop || 0}px`);
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '');
    document.body.classList.toggle('mobile-keyboard-open', typing && (height < innerHeight * .8 || height < 520));
  };
  const requestViewportUpdate = () => {
    if (!viewportFrame) viewportFrame = requestAnimationFrame(updateVisualViewport);
  };
  window.visualViewport?.addEventListener('resize', requestViewportUpdate, { passive: true });
  window.visualViewport?.addEventListener('scroll', requestViewportUpdate, { passive: true });
  window.addEventListener('resize', requestViewportUpdate, { passive: true });
  document.addEventListener('focusin', requestViewportUpdate);
  document.addEventListener('focusout', requestViewportUpdate);
  updateVisualViewport();

  if (finePointer && !document.querySelector(".ink-cursor")) {
    const cursor = document.createElement("div");
    cursor.className = "ink-cursor";
    cursor.setAttribute("aria-hidden", "true");
    cursor.innerHTML = '<span class="ink-cursor-ring"></span><span class="ink-cursor-dot"></span>';
    document.body.appendChild(cursor);
    const resetCursor = () => document.documentElement.classList.remove("cursor-ready");
    let trailAt = 0;

    window.addEventListener("pointermove", (event) => {
      if (reducedMotion || document.hidden || event.pointerType !== "mouse") return;
      cursor.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
      document.documentElement.classList.add("cursor-ready");

      const now = performance.now();
      if (document.documentElement.classList.contains('has-ink-particles') || now - trailAt < 42 || window.innerWidth <= 840) return;
      trailAt = now;

      const trail = document.createElement("i");
      trail.className = "ink-cursor-trail";
      trail.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0) translate(-50%, -50%)`;
      document.body.appendChild(trail);
      trail.animate(
        [
          { opacity: 0.4, transform: trail.style.transform },
          {
            opacity: 0,
            transform: `translate3d(${event.clientX - 9}px, ${event.clientY + 8}px, 0) translate(-50%, -50%) scale(.2)`,
          },
        ],
        { duration: 580, easing: "ease-out" },
      ).onfinish = () => trail.remove();
    }, { passive: true });

    document.addEventListener("pointerover", (event) => {
      if (event.pointerType !== "mouse") return;
      cursor.classList.toggle(
        "is-interactive",
        Boolean(event.target.closest("a, button, input, textarea, select")),
      );
    });

    document.documentElement.addEventListener("mouseleave", resetCursor);
    window.addEventListener("blur", resetCursor);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) resetCursor();
    });
  }

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("./service-worker.js", { updateViaCache: "none" }).catch(() => {});
  }
})();
