# 虎桃不会振刀

一个水墨武侠风格的个人博客，使用原生 HTML、CSS 和 JavaScript 构建，并通过 GitHub Pages 发布。文章、视频、评论、留言、登录和附件存储由 Supabase 提供。

## 本地预览

直接打开 `index.html`，或在项目目录运行：

```powershell
python -m http.server 8000
```

然后访问 `http://localhost:8000`。

## Lighthouse CI 性能检查

根目录 npm 包仅用于质量检查，不改变静态网站构建方式。安装 Node 22+ 和 Chrome 后，运行
`npm ci --ignore-scripts`、`npm run build:perf`、`npm run perf`、`npm run perf:summary`。
桌面和移动端分别检查首页、文章列表/详情、视频列表/详情、作品页。检测使用本地合成数据，
报告写入被 Git 忽略的 `.lighthouseci-reports/`，不公开上传，也不连接生产 Supabase。
详细配置见 [Lighthouse CI 说明](docs/lighthouse-ci.md)，
初始基线见 [性能基线](docs/lighthouse-baseline-20261019.md)，最新版本核对、修改清单和剩余建议见 [优化结果](docs/lighthouse-optimization-20261019.md)。

## QuantumLab 量子物理虚拟实验室

作品页的“网页”分类链接到 [QuantumLab](./quantumlab/)。子站独立运行，顶部左箭头可返回作品页。计算与工作区记录留在浏览器中。部署时保留 `quantumlab/` 下的资源、Worker 和许可文件。页面使用相对路径，目录 URL 应以斜线结尾。

更新时在 QuantumLab 项目运行 `npm ci`、`npm run build`，然后在博客目录运行 `node scripts/import-quantumlab.mjs "原项目路径/dist"`。脚本加入作品导航标记、规范地址与站点介绍。提交前核对旧哈希资源、作品封面和许可。原始代码与图形遵循 [MIT](quantumlab/LICENSE.txt)，依赖见[第三方许可](quantumlab/THIRD_PARTY_NOTICES.txt)。

## 《下一代，来信了》子站

作品页 `works.html` 已收录子站，入口为 `next-generation-letter/`。子站使用独立样式与脚本，顶部“返回作品”链接回到博客。整个博客作为静态文件部署时，保留这个目录即可，无需额外服务。

当前版本来自 `Kurimi-hutao/next-generation-letter` 的 `13aa883` 提交。更新时，在原项目安装依赖并执行 `npm run build`，然后在博客目录运行：

```powershell
node scripts/import-next-generation.mjs "原项目路径/dist"
```

导入脚本复制构建文件、接入返回导航并更新作品封面。原项目需保持 Vite 的 `base: "./"`，以兼容博客域名及 GitHub Pages 子路径。`.download/` 为本地下载和构建临时目录，不需要部署。

## 双端交互与行旅美术

2026-10-19 完成桌面、手机和平板断点复查，修复短窗口搜索裁切、筛选动画残留、减少动态效果下的键盘反馈和快速关闭筛选菜单后的焦点问题。范围、截图位置及验证限制见 [双端检查记录](docs/dual-ui-review-20261019.md)；运行 `node scripts/check-interaction-polish.cjs` 可回归上述问题。

2026-10-16 接入 A–H 行旅素材：签到成就与七日进度、运势签纸绳结、驿站昼间小景和分类器物、书签、收藏书箧与小屋坐垫。驿站保留六个常用入口，其他入口按分类展开。修复运势大字换行、短屏关闭操作与手机回复引用挤压，统一搜索纸页样式。复查记录见 `docs/journey-ink-validation-20261016.md`；运行 `node scripts/check-journey-ink.cjs` 可执行离线浏览器回归检查。

## 配置网站数据

1. 创建一个 Supabase 项目。
2. 在 Authentication 的 Users 页面创建唯一的站长用户，关闭公开注册，并复制用户 UUID。
3. 检查 `supabase-schema.sql` 中的站长 UUID，然后在 Supabase SQL Editor 执行完整脚本。已有项目也需要重新执行，以添加作品统计、视频系列与完播、评论点赞与置顶、作品回收站、签到和成就数据。
4. 在 Supabase 的 Project Settings > API 中复制 Project URL 和 anon public key，填写到 `supabase-config.js`。
5. 部署后访问 `admin.html`，使用站长邮箱和密码登录，可查看近 14 天统计与热门作品、管理文章和视频、自动保存草稿、使用回收站、置顶或回复评论。

视频支持系列与集数、自动读取时长、播放进度记忆和完播统计。评论支持点赞、站长身份标识与置顶。主页签到以匿名访客令牌计算连续签到和累计成就，不要求访客注册。

阅读页支持正文续读和手机目录，搜索面板内可查看、筛选及移除全部收藏。评论支持纯文字、纯图片、图文与楼内回复，文字和图片草稿按文章保存在当前浏览器。新版兼容现有评论表，无需修改数据库或迁移历史评论；详细说明见 `docs/p1-reading-comments-20261010.md`。

首页可直接进入收藏并继续最近三篇未读完的文章。全站搜索覆盖文章、视频及站内作品，支持类型筛选与展开全部结果；打开作品等页面的搜索时按需加载内容服务。列表读取失败时显示 14 天内保存的公开内容及缓存日期，并提供重试。字体仅为书法标题下载，正文使用系统字体；更新头像后运行 `python scripts/optimize-blog-assets.py` 重新生成资源。验证与变更说明见 `docs/blog-refinements-20261015.md`。

手机导航支持双列入口与底部收起，阅读目录与页面工具合并为横向工具栏；搜索根据键盘占用后的可用视口调整，结果独立滚动。点击特效区分轻点、拖动和长按；手机主动召唤桃花使用限量轻动效，减少动态效果模式提供静态提示。验证说明见 `docs/mobile-motion-20261015.md`。

文章正文支持 Markdown 与 KaTeX 数学公式。行内公式使用 `$E = mc^2$`，块级公式使用 `$$...$$`。

`anon key` 可以公开在前端；真正的文章管理权限由 `supabase-schema.sql` 中的 RLS 策略限制为唯一站长。评论附件仅在前端允许图片、TXT 和 PDF，单个不超过 5 MB；生产环境还应在 Supabase Storage 中配置相同的 MIME 限制。不要把 `service_role key` 写入本项目。

页边 AI 助手使用 DeepSeek 免费网页版的安全跳转方案：它会把包含当前页面上下文的问题复制到剪贴板，并打开 `chat.deepseek.com`。免费网页端没有可供静态站点直接调用的公开免密接口，因此本站不会在前端保存 DeepSeek 账号、Cookie 或 API Key。

## 永劫无间征神图鉴

作品页入口为 `zhengshen-atlas/`。已从本地图鉴项目转换为静态子站，无需 ChatGPT 登录或服务端，包含魂玉检索、词条详情、潜能推演和配装面板。三个页面均可返回博客作品页。配装和潜能方案保存在当前浏览器；原托管域名的数据不会自动迁移。

部署时保留整个 `zhengshen-atlas` 目录；资源及页面链接使用相对路径，兼容独立域名与 GitHub Pages 仓库子路径。原始资料及计算口径沿用项目内容，此次迁移不更新游戏数值。

图鉴 React 入口及数据保留在 `sources/zhengshen-atlas/`，在该目录安装依赖后运行 `npm run build` 可重新生成首页。静态图片、潜能页与配装页直接维护于 `zhengshen-atlas/`；构建不会清空这些文件。
