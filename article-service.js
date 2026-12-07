(function () {
  const config = window.BLOG_CONFIG || {};
  const configured =
    config.supabaseUrl &&
    config.supabaseAnonKey &&
    !config.supabaseUrl.startsWith("YOUR_") &&
    !config.supabaseAnonKey.startsWith("YOUR_");

  const client =
    configured && window.supabase
      ? window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey)
      : null;

  function requireClient() {
    if (!client) {
      throw new Error("文章服务尚未配置，请先填写 supabase-config.js。");
    }
    return client;
  }

  function formatDate(value) {
    return new Intl.DateTimeFormat("zh-CN", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(new Date(value));
  }

  function articleUrl(article) {
    return window.SEO_URLS?.[article.slug] || `./article.html?slug=${encodeURIComponent(article.slug)}`;
  }

  function contentLabel(item) {
    return item.content_type === "video" ? "视频" : "文章";
  }

  function isOwner(session) {
    return Boolean(session?.user?.id && session.user.id === config.ownerUserId);
  }

  function firstImage(article) {
    return (article.attachments || []).find((file) => file.type?.startsWith("image/"));
  }

  const coverBase = new URL('.', document.currentScript.src);
  const videoCoverStorage = 'https://uhcmzlhzrgyjnvqnnpss.supabase.co/storage/v1/object/public/article-attachments/';
  // Use a site-hosted copy only while the published poster still matches its original.
  const videoCoverCopies = {
    'isaac-newton-bilibili-video': 'bilibili-covers/BV1V2J16ME7Z.jpg',
    'icecube-bilibili-video': 'bilibili-covers/BV1Urp26gEky-canonical-20261019.jpg',
    wave: '35bd70b7-54c4-4238-b583-e4fbcd2fea52/fc59c410-2224-4f5c-8051-616e30a765f5-cover.jpg',
    multipleintegrals: '35bd70b7-54c4-4238-b583-e4fbcd2fea52/94a2ff90-f8d7-43c9-8796-e6b04019a3f6-cover.jpg',
    shuangqu: '35bd70b7-54c4-4238-b583-e4fbcd2fea52/45ba16b7-df10-41d4-b040-b4a2cb38217b-cover.jpg',
    trianglefunction: '35bd70b7-54c4-4238-b583-e4fbcd2fea52/d939cfc4-8f71-42c8-bd85-64019c3d11fa-cover.jpg',
    einsteintheoryintro: '35bd70b7-54c4-4238-b583-e4fbcd2fea52/e42e6687-4f8b-4e3a-b91b-524347ac0952-cover.jpg',
  };

  function videoCoverCopy(video) {
    if (!Object.hasOwn(videoCoverCopies, video.slug)) return null;
    if (video.video_poster !== videoCoverStorage + videoCoverCopies[video.slug]) return null;
    return new URL('assets/video-covers/' + video.slug + '.webp', coverBase).href;
  }

  const defaultCovers = [
    'assets/article-covers/mist-river.webp',
    'assets/article-covers/bamboo-bridge.webp',
    'assets/article-covers/moon-pavilion.webp',
    'assets/mobile-publication/article-cover-education-concept.webp',
    'assets/mobile-publication/article-cover-physics-concept.webp',
    'assets/hutao-entry-shanshui.webp',
  ];
  const courses = {
    'ai-from-zero': { name: 'AI 从零开始', art: 'course-punched-tape', directory: 'courseList' },
    'quantum-mechanics': { name: '量子力学', art: 'course-double-slit', directory: 'quantumList' },
  };
  function lessonInfo(article) {
    const match = /^(ai-from-zero|quantum-mechanics)-lesson-(\d+)$/i.exec(article.slug || '');
    if (!match || article.content_type === 'video') return null;
    const series = match[1].toLowerCase(), number = Number(match[2]);
    const title = (article.title || '').replace(/^第\s*\d+\s*课\s*[：:｜|·—-]?\s*/, '') || article.title;
    return { ...courses[series], series, number, title, label: courses[series].name + ' · 第 ' + number + ' 课' };
  }
  function lessonNumber(article, series = 'ai-from-zero') {
    const lesson = lessonInfo(article);
    return lesson?.series === series ? lesson.number : null;
  }
  function courseLessons(rows, series) {
    return rows.flatMap(article => {
      const lesson = lessonInfo(article);
      return lesson?.series === series ? [{ article, number: lesson.number, title: lesson.title }] : [];
    }).sort((a, b) => a.number - b.number);
  }

  const lessonIllustrations = {
    'quantum-mechanics-lesson-023': 'bell-pair',
    'ai-from-zero-lesson-047': 'agent-workflow',
    'ai-from-zero-lesson-048': 'agent-trace',
    'ai-from-zero-lesson-049': 'context-window',
  };

  function fallbackCover(article) {
    if (Object.hasOwn(lessonIllustrations, article.slug)) {
      return { url: new URL('assets/article-covers/' + lessonIllustrations[article.slug] + '.svg', coverBase).href, type: 'image/svg+xml' };
    }
    const lesson = lessonInfo(article);
    if (lesson) return { url: new URL('assets/article-covers/' + lesson.art + '.webp', coverBase).href, type: 'image/webp' };
    // A distributed choice tied to the article: filtering and revisiting never shuffle it.
    const key = String(article.id || article.slug || article.title || 'untitled');
    let hash = 2166136261;
    for (const char of key) hash = Math.imul(hash ^ char.codePointAt(0), 16777619) >>> 0;
    return { url: new URL(defaultCovers[hash % defaultCovers.length], coverBase).href, type: 'image/webp' };
  }
  function designatedCover(article) {
    const uploaded = (article.attachments || []).find(file => file.role === 'cover' && file.type?.startsWith('image/'));
    if (uploaded) return uploaded;
    const lesson = lessonInfo(article);
    const art = lesson?.series === 'ai-from-zero' && lesson.number === 50 ? 'agent-sandbox'
      : lesson?.series === 'quantum-mechanics' && lesson.number === 24 ? 'density-matrix' : null;
    if (art) return { url: new URL('assets/article-covers/' + art + '.webp', coverBase).href, type: 'image/webp' };
    if (article.slug === 'quantum-mechanics-lesson-007') {
      return { url: new URL('assets/article-covers/stationary-waves.webp', coverBase).href, type: 'image/webp' };
    }
    return null;
  }

  function articleCover(article) {
    return designatedCover(article) || firstImage(article) || fallbackCover(article);
  }

  function publicVideoCopy(article) {
    if (article?.slug !== 'isaac-newton-bilibili-video') return article;
    const cleaned = { ...article };
    if (cleaned.excerpt?.trim() === '《Isaac Newton》视频作品，由哔哩哔哩提供在线播放。') cleaned.excerpt = '';
    if (typeof cleaned.content === 'string') {
      cleaned.content = cleaned.content.replace('《Isaac Newton》现已发布于哔哩哔哩。可在本页直接观看；如播放器加载失败，可打开 B站原始视频页面。', '').trim();
    }
    return cleaned;
  }

  function isSchemaMismatch(error) {
    return /column .* does not exist|schema cache|could not find|deleted_at|pinned|series_name|duration_seconds/i.test(error?.message || "");
  }

  async function listPublishedLegacy(limit, filters = {}) {
    if (filters.contentType === "video") throw new Error("当前接口无法读取视频字段，请稍后重试");
    let query = requireClient()
      .from("articles")
      .select("id,title,slug,excerpt,attachments,published_at,created_at")
      .eq("published", true)
      .order("published_at", { ascending: false });
    if (limit) query = query.limit(limit);
    if (filters.lessons) query = query.like("slug", "ai-from-zero-lesson-%");
    if (filters.signal) query = query.abortSignal(filters.signal);
    const { data, error } = await query;
    if (error) throw error;
    return data.map((article) => ({
      ...article,
      category: "随笔",
      tags: [],
      view_count: 0,
      like_count: 0,
      favorite_count: 0,
      content_type: "article",
      video_url: null,
      video_poster: null,
      video_path: null,
      video_name: null,
    }));
  }

  async function listPublishedV6(limit, filters = {}) {
    let query = requireClient()
      .from("articles")
      .select("id,title,slug,excerpt,attachments,category,tags,published_at,created_at,view_count,like_count,favorite_count,content_type,video_url,video_poster,video_path,video_name")
      .eq("published", true)
      .or(`scheduled_at.is.null,scheduled_at.lte.${new Date().toISOString()}`)
      .order("published_at", { ascending: false });
    if (filters.category) query = query.eq("category", filters.category);
    if (filters.contentType) query = query.eq("content_type", filters.contentType);
    if (filters.search) {
      const search = filters.search.replace(/[%_,()]/g, " ").trim();
      if (search) query = query.or(`title.ilike.%${search}%,excerpt.ilike.%${search}%`);
    }
    if (filters.tag) query = query.contains("tags", [filters.tag]);
    if (limit) query = query.limit(limit);
    if (filters.lessons) query = query.like("slug", "ai-from-zero-lesson-%");
    if (filters.signal) query = query.abortSignal(filters.signal);
    const { data, error } = await query;
    if (error && isSchemaMismatch(error)) return listPublishedLegacy(limit, filters);
    if (error) throw error;
    return data.map((item) => ({
      ...item,
      series_name: null,
      episode_number: null,
      duration_seconds: null,
    }));
  }

  function getVisitorToken() {
    const key = "hutao-visitor-token";
    let token = localStorage.getItem(key);
    if (!token) {
      token = crypto.randomUUID();
      localStorage.setItem(key, token);
    }
    return token;
  }

  async function listPublished(limit, filters = {}) {
    let query = requireClient()
      .from("articles")
      .select(filters.lessons ? "id,title,slug" : filters.home ? (filters.contentType === "video"
        ? "id,title,slug,excerpt,attachments,category,published_at,view_count,video_url,video_poster"
        : "id,title,slug,excerpt,attachments,category,published_at,view_count")
        : "id,title,slug,excerpt,attachments,category,tags,published_at,created_at,view_count,like_count,favorite_count,content_type,video_url,video_poster,video_path,video_name,series_name,episode_number,duration_seconds")
      .eq("published", true)
      .is("deleted_at", null)
      .or(`scheduled_at.is.null,scheduled_at.lte.${new Date().toISOString()}`)
      .order("published_at", { ascending: false });

    if (filters.category) query = query.eq("category", filters.category);
    if (filters.contentType) query = query.eq("content_type", filters.contentType);
    if (filters.search) {
      const search = filters.search.replace(/[%_,()]/g, " ").trim();
      if (search) query = query.or(`title.ilike.%${search}%,excerpt.ilike.%${search}%`);
    }
    if (filters.tag) query = query.contains("tags", [filters.tag]);
    if (limit) query = query.limit(limit);
    if (filters.lessons) query = query.like("slug", "ai-from-zero-lesson-%");
    if (filters.signal) query = query.abortSignal(filters.signal);
    const { data, error } = await query;
    if (error && isSchemaMismatch(error)) {
      return listPublishedV6(limit, filters);
    }
    if (error) throw error;
    return data;
  }

  const pendingFeeds = new Map();
  function readPublicFeed(limit, filters = {}, timeout = 10000) {
    const key = JSON.stringify([limit, filters, timeout]);
    if (!pendingFeeds.has(key)) {
      const pending = requestPublicFeed(limit, filters, timeout).finally(() => pendingFeeds.delete(key));
      pendingFeeds.set(key, pending);
    }
    return pendingFeeds.get(key);
  }
  async function requestPublicFeed(limit, filters, timeout) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      return (await listPublished(limit, { ...filters, signal: controller.signal })).map(publicVideoCopy);
    } finally {
      clearTimeout(timer);
    }
  }

  async function getPublished(slug) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try { return publicVideoCopy(await getPublishedRequest(slug, controller.signal)); }
    finally { clearTimeout(timer); }
  }

  async function getPublishedRequest(slug, signal) {
    let { data, error } = await requireClient()
      .from("articles")
      .select("*")
      .eq("slug", slug)
      .eq("published", true)
      .is("deleted_at", null)
      .or(`scheduled_at.is.null,scheduled_at.lte.${new Date().toISOString()}`)
      .abortSignal(signal).single();
    if (error && isSchemaMismatch(error)) {
      ({ data, error } = await requireClient()
        .from("articles")
        .select("*")
        .eq("slug", slug)
        .eq("published", true)
        .abortSignal(signal)
        .single());
      if (data) {
        data.category ||= "随笔";
        data.tags ||= [];
        data.view_count ||= 0;
        data.like_count ||= 0;
        data.favorite_count ||= 0;
        data.content_type ||= "article";
        data.video_url ||= null;
        data.video_poster ||= null;
        data.video_path ||= null;
        data.video_name ||= null;
        data.series_name = null;
        data.episode_number = null;
        data.duration_seconds = null;
      }
    }
    if (error) throw error;
    return data;
  }

  async function listAllArticles() {
    const { data, error } = await requireClient()
      .from("articles")
      .select("*")
      .order("updated_at", { ascending: false });
    if (error) throw error;
    return data.map((article) => ({
      category: "随笔",
      tags: [],
      view_count: 0,
      like_count: 0,
      favorite_count: 0,
      content_type: "article",
      video_url: null,
      video_poster: null,
      video_path: null,
      video_name: null,
      ...article,
    }));
  }

  async function listRelated(article, limit = 3) {
    let query = requireClient()
      .from("articles")
      .select("id,title,slug,excerpt,attachments,category,tags,published_at,content_type,video_url,video_poster,series_name,episode_number")
      .eq("published", true)
      .is("deleted_at", null)
      .neq("id", article.id)
      .eq("content_type", article.content_type || "article")
      .or(`scheduled_at.is.null,scheduled_at.lte.${new Date().toISOString()}`)
      .order("published_at", { ascending: false })
      .limit(limit);
    if (article.category) query = query.eq("category", article.category);
    const { data, error } = await query;
    if (error && isSchemaMismatch(error)) {
      let legacyQuery = requireClient()
        .from("articles")
        .select("id,title,slug,excerpt,attachments,category,tags,published_at,content_type,video_url,video_poster")
        .eq("published", true)
        .neq("id", article.id)
        .eq("content_type", article.content_type || "article")
        .order("published_at", { ascending: false })
        .limit(limit);
      if (article.category) legacyQuery = legacyQuery.eq("category", article.category);
      const legacy = await legacyQuery;
      if (legacy.error) return [];
      return legacy.data;
    }
    if (error) throw error;
    return data;
  }

  async function getSession() {
    const { data, error } = await requireClient().auth.getSession();
    if (error) throw error;
    return data.session;
  }

  async function signIn(email, password) {
    const { data, error } = await requireClient().auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  }

  async function signOut() {
    const { error } = await requireClient().auth.signOut();
    if (error) throw error;
  }

  async function uploadFiles(files, userId) {
    const uploaded = [];
    for (const file of files) {
      const cleanName = file.name.replace(/[^\w.\-]+/g, "-");
      const path = `${userId}/${crypto.randomUUID()}-${cleanName}`;
      const { error } = await requireClient().storage
        .from("article-attachments")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw error;

      const { data } = requireClient().storage.from("article-attachments").getPublicUrl(path);
      uploaded.push({
        name: file.name,
        path,
        url: data.publicUrl,
        type: file.type || "application/octet-stream",
        size: file.size,
      });
    }
    return uploaded;
  }

  async function removeFiles(files) {
    const paths = files.map((file) => file.path).filter(Boolean);
    if (!paths.length) return;
    const { error } = await requireClient().storage.from("article-attachments").remove(paths);
    if (error) throw error;
  }

  // Recover old cached Bilibili CDN posters when mobile Safari blocks hotlinks.
  // The public endpoint only serves a thumbnail for an already published video.
  async function resolveBilibiliThumbnail(video) {
    try {
      const poster = new URL(video.video_poster || "");
      if (!/^i\d{1,2}\.hdslb\.com$/.test(poster.hostname)) return null;
      const target = new URL(video.video_url || "");
      if (!["www.bilibili.com", "m.bilibili.com", "bilibili.com"].includes(target.hostname)) return null;
      const match = target.pathname.match(/^\/video\/(BV[a-zA-Z0-9]{10})(?:\/|$)/);
      if (!match) return null;
      const response = await fetch(config.supabaseUrl + "/functions/v1/bilibili-cover?bvid=" + match[1], {
        signal: AbortSignal.timeout(9000),
      });
      if (!response.ok) return null;
      const data = await response.json();
      const prefix = config.supabaseUrl + "/storage/v1/object/public/article-attachments/bilibili-covers/";
      return typeof data.coverUrl === "string" && data.coverUrl.startsWith(prefix) ? data.coverUrl : null;
    } catch {
      return null;
    }
  }

  async function fetchBilibiliCover(bvid) {
    if (!/^BV[a-zA-Z0-9]{10}$/.test(bvid)) throw new Error("无效的 B站 BV 号");
    const { data, error } = await requireClient().functions.invoke("bilibili-cover", {
      body: { bvid },
    });
    if (error || !data?.coverUrl) throw new Error("B站封面暂时无法获取，请手动填写封面链接");
    return data;
  }

  async function uploadVideo(file, userId) {
    const cleanName = file.name.replace(/[^\w.\-]+/g, "-") || "video";
    const path = `${userId}/${crypto.randomUUID()}-${cleanName}`;
    const { error } = await requireClient().storage
      .from("video-assets")
      .upload(path, file, { contentType: file.type, upsert: false });
    if (error) throw error;
    const { data } = requireClient().storage.from("video-assets").getPublicUrl(path);
    return {
      name: file.name,
      path,
      url: data.publicUrl,
      type: file.type,
      size: file.size,
    };
  }

  async function removeVideo(video) {
    if (!video?.path) return;
    if (String(video.path).startsWith("r2:")) {
      console.info("R2 video deletion is skipped locally. Remove it from Cloudflare R2 if it is no longer needed:", video.path);
      return;
    }
    const { error } = await requireClient().storage.from("video-assets").remove([video.path]);
    if (error) throw error;
  }

  async function publishArticle(article) {
    const { data, error } = await requireClient()
      .from("articles")
      .insert(article)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async function updateArticle(id, article) {
    const { data, error } = await requireClient()
      .from("articles")
      .update({ ...article, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async function deleteArticle(id) {
    const { error } = await requireClient()
      .from("articles")
      .update({ deleted_at: new Date().toISOString(), published: false })
      .eq("id", id);
    if (error) throw error;
  }

  async function restoreArticle(id) {
    const { error } = await requireClient().from("articles").update({ deleted_at: null }).eq("id", id);
    if (error) throw error;
  }

  async function permanentlyDeleteArticle(id) {
    const { error } = await requireClient().from("articles").delete().eq("id", id);
    if (error) throw error;
  }

  function decodeComment(row) {
    const stored = row.attachments || [];
    const context = stored.find(file => file.__hutao_comment?.version === 1)?.__hutao_comment;
    const attachments = stored.filter(file => file.kind !== 'hutao-comment-context').map(file => {
      const { __hutao_comment, ...attachment } = file;
      return attachment;
    });
    return { ...row, attachments, body: context?.imageOnly ? '' : row.body, reply_to_id: row.reply_to_id || context?.replyToId || null };
  }

  async function listComments(articleId) {
    let { data, error } = await requireClient()
      .from("comments")
      .select("*")
      .eq("article_id", articleId)
      .order("pinned", { ascending: false })
      .order("created_at", { ascending: true });
    if (error && isSchemaMismatch(error)) {
      ({ data, error } = await requireClient()
        .from("comments")
        .select("*")
        .eq("article_id", articleId)
        .order("created_at", { ascending: true }));
      if (data) {
        data = data.map((comment) => ({
          like_count: 0,
          pinned: false,
          is_owner: false,
          ...comment,
        }));
      }
    }
    if (error) throw error;
    return data.map(decodeComment);
  }

  async function listAllComments() {
    const { data, error } = await requireClient()
      .from("comments")
      .select("*,articles(title,content_type)")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data.map(decodeComment);
  }

  async function uploadCommentFiles(files, articleId) {
    const uploaded = [];
    for (const file of files) {
      const cleanName = file.name.replace(/[^\w.\-]+/g, "-") || "file";
      const path = `${articleId}/${crypto.randomUUID()}-${cleanName}`;
      const { error } = await requireClient().storage
        .from("comment-attachments")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw error;

      const { data } = requireClient().storage.from("comment-attachments").getPublicUrl(path);
      uploaded.push({
        name: file.name,
        path,
        url: data.publicUrl,
        type: file.type || "application/octet-stream",
        size: file.size,
      });
    }
    return uploaded;
  }

  async function createComment(comment) {
    // Existing installations already have a JSON attachment field. Keep reply
    // context there so this release requires neither DDL nor historical copies.
    const { reply_to_id, ...payload } = comment;
    const attachments = [...(comment.attachments || [])];
    const imageOnly = !comment.body?.trim() && attachments.length > 0;
    if (reply_to_id || imageOnly) {
      const context = { version: 1, replyToId: reply_to_id || null, imageOnly };
      if (attachments.length) attachments[0] = { ...attachments[0], __hutao_comment: context };
      else attachments.push({ kind: 'hutao-comment-context', __hutao_comment: context });
    }
    payload.attachments = attachments;
    if (imageOnly) payload.body = '图片评论';
    const { data, error } = await requireClient()
      .from("comments")
      .insert(payload)
      .select()
      .single();
    // Never silently downgrade a reply to a new root comment on old schemas.
    if (error) throw error;
    return decodeComment(data);
  }

  async function updateCommentApproval(id, approved) {
    const { error } = await requireClient().from("comments").update({ approved }).eq("id", id);
    if (error) throw error;
  }

  async function updateCommentPinned(id, pinned) {
    const { error } = await requireClient().from("comments").update({ pinned }).eq("id", id);
    if (error) throw error;
  }

  async function toggleCommentReaction(commentId) {
    const { data, error } = await requireClient().rpc("toggle_comment_reaction", {
      target_comment: commentId,
      target_token: getVisitorToken(),
    });
    if (error) throw error;
    localStorage.setItem(`hutao-comment-like-${commentId}`, String(data.active));
    return data;
  }

  function hasCommentReaction(commentId) {
    return localStorage.getItem(`hutao-comment-like-${commentId}`) === "true";
  }

  async function deleteComment(id) {
    const { error } = await requireClient().from("comments").delete().eq("id", id);
    if (error) throw error;
  }

  async function removeCommentFiles(files) {
    const paths = files.map((file) => file.path).filter(Boolean);
    if (!paths.length) return;
    const { error } = await requireClient().storage.from("comment-attachments").remove(paths);
    if (error) throw error;
  }

  async function listMessages(limit = 20) {
    const { data, error } = await requireClient()
      .from("guestbook_messages")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return data;
  }

  async function createMessage(message) {
    const { data, error } = await requireClient()
      .from("guestbook_messages")
      .insert(message)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async function deleteMessage(id) {
    const { error } = await requireClient().from("guestbook_messages").delete().eq("id", id);
    if (error) throw error;
  }

  async function recordView(articleId) {
    const { data, error } = await requireClient().rpc("record_article_view", {
      target_article: articleId,
      target_token: getVisitorToken(),
    });
    if (error && /function .* does not exist|schema cache/i.test(error.message || "")) return 0;
    if (error) throw error;
    return data;
  }

  async function recordVideoComplete(articleId) {
    const { error } = await requireClient().rpc("record_video_complete", {
      target_article: articleId,
      target_token: getVisitorToken(),
    });
    if (error) throw error;
  }

  async function checkIn() {
    const { data, error } = await requireClient().rpc("visitor_check_in", {
      target_token: getVisitorToken(),
    });
    if (error) throw error;
    const now = new Date();
    const localDate = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-");
    localStorage.setItem("hutao-last-checkin", localDate);
    return data;
  }

  function checkedInToday() {
    const now = new Date();
    const localDate = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-");
    return localStorage.getItem("hutao-last-checkin") === localDate;
  }

  async function getOwnerDashboard() {
    const { data, error } = await requireClient().rpc("get_owner_dashboard");
    if (error) throw error;
    return data;
  }

  async function recordSiteVisit() {
    const visitKey = "hutao-site-visit";
    const alreadyVisited = sessionStorage.getItem(visitKey);
    const { data, error } = await requireClient().rpc("record_site_visit", {
      should_increment: !alreadyVisited,
    });
    if (error && /function .* does not exist|schema cache/i.test(error.message || "")) {
      const articles = await listPublished();
      return articles.reduce((total, article) => total + Number(article.view_count || 0), 0);
    }
    if (error) throw error;
    sessionStorage.setItem(visitKey, "1");
    return Number(data || 0);
  }

  async function toggleReaction(articleId) {
    const { data, error } = await requireClient().rpc("toggle_article_reaction", {
      target_article: articleId,
      target_token: getVisitorToken(),
      target_type: "like",
    });
    if (error) throw error;
    localStorage.setItem(`hutao-like-${articleId}`, String(data.active));
    return data;
  }

  function hasReaction(articleId) {
    return localStorage.getItem(`hutao-like-${articleId}`) === "true";
  }

  function readingNeighbors(article, rows) {
    const series = article.slug?.match(/^(.*-lesson-)\d+$/)?.[1];
    const kind = article.content_type || 'article';
    const ordered = series
      ? rows.filter(row => row.slug?.match(/^(.*-lesson-)\d+$/)?.[1] === series)
          .sort((a,b) => a.slug.localeCompare(b.slug, 'en', {numeric:true}))
      : rows.filter(row => (row.content_type || 'article') === kind)
          .sort((a,b) => String(a.published_at).localeCompare(String(b.published_at)));
    const i = ordered.findIndex(row => row.slug === article.slug);
    if (i < 0) return [];
    return [
      {item:ordered[i-1], direction:'previous', label:series ? '上一课' : kind === 'video' ? '上一个视频' : '上一篇'},
      {item:ordered[i+1], direction:'next', label:series ? '下一课' : kind === 'video' ? '下一个视频' : '下一篇'}
    ].filter(neighbor => neighbor.item);
  }

  function readingLinks(article, rows, urlFor = articleUrl) {
    const course = lessonInfo(article);
    const links = readingNeighbors(article, rows).map(({item, direction, label}) => {
      const lesson = lessonInfo(item);
      const primary = Boolean(course && direction === 'next');
      return { direction, href: urlFor(item), title: lesson?.title || item.title,
        label: lesson ? label + ' · 第 ' + lesson.number + ' 课' : label,
        image: primary ? articleCover(item).url : null };
    });
    if (course && !links.some(link => link.direction === 'next') && rows.some(row => row.slug === article.slug)) {
      links.push({ direction: 'directory', href: './articles.html#' + course.directory,
        label: '课程目录', title: '返回' + course.name + '目录',
        image: new URL('assets/article-covers/' + course.art + '.webp', coverBase).href });
    }
    return links;
  }

  function videoMetadata(video) {
    const seconds = Math.floor(Number(video.duration_seconds));
    const duration = seconds > 0 && Number.isFinite(seconds)
      ? Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') : '';
    const series = [video.series_name, video.episode_number ? '第 ' + video.episode_number + ' 集' : ''].filter(Boolean).join(' · ');
    return { duration, series: series || (video.category !== '视频' ? video.category : '') || '' };
  }

  window.articleService = {
    readingNeighbors,
    readingLinks,
    lessonInfo,
    videoMetadata,
    client,
    configured,
    formatDate,
    articleUrl,
    contentLabel,
    isOwner,
    firstImage,
    articleCover,
    designatedCover,
    videoCoverCopy,
    lessonNumber,
    courseLessons,
    fallbackCover,
    getVisitorToken,
    publicVideoCopy,
    listPublished,
    readPublicFeed,
    getPublished,
    listAllArticles,
    listRelated,
    getSession,
    signIn,
    signOut,
    uploadFiles,
    removeFiles,
    resolveBilibiliThumbnail,
    fetchBilibiliCover,
    uploadVideo,
    removeVideo,
    publishArticle,
    updateArticle,
    deleteArticle,
    restoreArticle,
    permanentlyDeleteArticle,
    listComments,
    listAllComments,
    uploadCommentFiles,
    createComment,
    updateCommentApproval,
    updateCommentPinned,
    toggleCommentReaction,
    hasCommentReaction,
    deleteComment,
    removeCommentFiles,
    listMessages,
    createMessage,
    deleteMessage,
    recordView,
    recordVideoComplete,
    recordSiteVisit,
    checkIn,
    checkedInToday,
    getOwnerDashboard,
    toggleReaction,
    hasReaction,
  };
})();
