const videoList = document.querySelector("#videoList");
const videoSearch = document.querySelector("#videoSearch");
const videoCategory = document.querySelector("#videoCategory");
const clearVideoFilters = document.querySelector("#clearVideoFilters");

let videos = (window.SEO_FEED || []).filter(a => a.content_type === "video");
const videoCards = new Map();
let videoFilterTimer = null;
let videoFiltersReady = false;

function renderVideoState(title, detail, kind = 'search') {
  if (window.InkAssets) return InkAssets.state(videoList, {
    kind, title, detail,
    action: kind === 'empty' ? null : (kind === 'error' ? '重新翻阅' : '清除筛选'),
    onAction: kind === 'error' ? loadVideos : () => clearVideoFilters.click(),
  });
  videoList.replaceChildren();
  const state = document.createElement("div");
  state.className = "hutao-state article-state";
  const heading = document.createElement("strong");
  heading.textContent = title;
  const copy = document.createElement("span");
  copy.textContent = detail;
  state.append(heading, copy);
  videoList.appendChild(state);
}


function createVideoCard(video) {
  const link = document.createElement("a");
  link.className = "video-card reveal";
  link.href = articleService.articleUrl(video);
  // Embedded players do not expose a lightweight media stream for previews.
  if (video.video_url && /\.(mp4|webm)(?:[?#]|$)/i.test(video.video_url)) {
    link.dataset.previewUrl = video.video_url;
  }

  const visual = document.createElement("div");
  visual.className = "video-card-visual";
  window.InkAssets.videoCover(visual, video);
  const play = document.createElement("span");
  play.className = "media-play-button";
  play.setAttribute("aria-hidden", "true");
  const playIcon = document.createElement("span");
  playIcon.className = "media-play-button__icon";
  play.appendChild(playIcon);
  visual.appendChild(play);

  const copy = document.createElement("div");
  copy.className = "video-card-copy";
  const { series, duration } = articleService.videoMetadata(video);
  if (duration) {
    const badge = document.createElement('span');
    badge.className = 'video-duration';
    badge.textContent = duration;
    badge.setAttribute('aria-label', '时长 ' + duration);
    visual.append(badge);
  }
  if (series) {
    const heading = document.createElement('small');
    heading.className = 'video-series';
    heading.textContent = series;
    copy.append(heading);
  }
  const title = document.createElement("h2");
  title.textContent = video.title || "未题视频";
  const excerpt = document.createElement("p");
  excerpt.textContent = video.excerpt || "这段影像还没有写下简介。";
  const stats = document.createElement("span");
  stats.className = 'video-publication';
  stats.textContent = [video.published_at && articleService.formatDate(video.published_at),
    `${video.view_count || 0} 次播放`, `${video.like_count || 0} 人点赞`].filter(Boolean).join(' · ');

  copy.append(title);
  if (video.excerpt) copy.append(excerpt);
  copy.append(stats);
  link.append(visual, copy);
  return link;
}

function filteredVideos() {
  const keyword = videoSearch.value.trim().toLowerCase();
  const category = videoCategory.value;
  return videos.filter((video) => {
    const title = video.title || "";
    const excerpt = video.excerpt || "";
    return (
      (!keyword || title.toLowerCase().includes(keyword) || excerpt.toLowerCase().includes(keyword)) &&
      (!category || video.category === category)
    );
  });
}

function renderVideoDom(filtered) {
  videoList.removeAttribute('aria-busy');
  videoList.replaceChildren();
  if (!filtered.length) {
    if (!videos.length) renderVideoState("第一段影像正在路上", "这里还没有发布的视频，值得留下的片刻会在这里归档。", 'empty');
    else renderVideoState("未寻得合卷视频", "换一个关键词或分类再试试，新的影像会在这里归档。");
    return;
  }
  filtered.forEach((video, index) => {
    const key = video.id || video.slug;
    const signature = JSON.stringify(video);
    if (videoCards.get(key)?.signature !== signature) videoCards.set(key, { signature, node: createVideoCard(video) });
    const node = videoCards.get(key).node; node.dataset.videoId = key;
    if (index < 2) { const img = node.querySelector('img'); if (img) img.loading = 'eager'; }
    videoList.appendChild(node);
  });
}

function renderVideos(options = {}) {
  if (!options.fromHistory) {
    const url = new URL(location.href);
    for (const [key, value] of [['q', videoSearch.value.trim()], ['category', videoCategory.value]]) {
      if (value) url.searchParams.set(key, value); else url.searchParams.delete(key);
    }
    if (url.href !== location.href) history.pushState(null, '', url);
  }
  const filtered = filteredVideos();
  const render = () => renderVideoDom(filtered);
  if (options.immediate || !videoFiltersReady || !window.MotionCore?.animateListUpdate) {
    render();
    return;
  }
  window.MotionCore.animateListUpdate(videoList, render);
}

function scheduleRenderVideos(delay = 150) {
  window.clearTimeout(videoFilterTimer);
  videoFilterTimer = window.setTimeout(() => renderVideos(), delay);
}

function renderVideoCategories() {
  const selected = videoCategory.value;
  videoCategory.querySelectorAll('option:not(:first-child)').forEach(option => option.remove());
  [...new Set(videos.map(video => video.category).filter(Boolean))].forEach(category => {
    const option = document.createElement('option'); option.value = category; option.textContent = category;
    videoCategory.append(option);
  });
  const requestedCategory = selected || new URLSearchParams(location.search).get('category') || '';
  // Keep a requested category even when the saved feed predates it.
  if (requestedCategory && ![...videoCategory.options].some(option => option.value === requestedCategory)) {
    const option = document.createElement('option');
    option.value = requestedCategory; option.textContent = requestedCategory;
    videoCategory.append(option);
  }
  videoCategory.value = requestedCategory;
  window.MotionCore?.setupCustomSelects?.(document.querySelector('.article-filters'));
  videoFiltersReady = true;
}

async function loadVideos() {
  if (videoList.dataset.refreshing) return;
  videoList.dataset.refreshing = 'true';
  try { return await loadVideosRequest(); }
  finally { delete videoList.dataset.refreshing; }
}
async function loadVideosRequest() {
  if (!articleService.configured) {
    renderVideoState("视频卷宗暂未开启", "视频服务暂不可用，请稍后再来。", 'error');
    return;
  }

  try {
    window.ContentCache?.clearNotice(videoList);
    const saved = window.ContentCache?.read('videos');
    if (saved) { videos = saved.items; renderVideoCategories(); renderVideos({ immediate: true }); window.ContentCache.notice(videoList, loadVideos, saved.savedAt, true); }
    if (!saved && !videos.length) window.InkAssets?.loading(videoList, '正在整理影像……');
    videos = await articleService.readPublicFeed(null, { contentType: "video" });
    window.ContentCache?.clearNotice(videoList);
    window.ContentCache?.write('videos', videos);
    renderVideoCategories();
    renderVideos({ immediate: true });
  } catch (error) {
    const cached = window.ContentCache?.read('videos') || (videos.length ? { items: videos, savedAt: Date.now() } : null);
    if (cached) {
      videos = cached.items.map(articleService.publicVideoCopy); renderVideoCategories(); renderVideos({ immediate: true });
      window.ContentCache.notice(videoList, loadVideos, cached.savedAt);
      return;
    }
    renderVideoState("视频读取暂时受阻", "连接暂时不可用，请重新读取。这不代表视频卷宗为空。", 'error');
  }
}

videoSearch.addEventListener("input", () => scheduleRenderVideos(150));
videoCategory.addEventListener("change", () => renderVideos());
clearVideoFilters.addEventListener("click", () => {
  videoSearch.value = "";
  videoCategory.value = "";
  window.MotionCore?.setupCustomSelects?.(document.querySelector(".article-filters"));
  renderVideos();
});

function restoreVideoFilters() {
  const params = new URLSearchParams(location.search);
  videoSearch.value = params.get('q') || '';
  videoCategory.value = params.get('category') || '';
}
window.addEventListener('popstate', () => {
  restoreVideoFilters();
  window.MotionCore?.setupCustomSelects?.(document.querySelector('.article-filters'));
  renderVideos({ fromHistory: true });
});
videoSearch.value = new URLSearchParams(location.search).get('q') || '';
loadVideos();
