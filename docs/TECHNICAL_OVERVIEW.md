# 咻蛋之家技术总览

> 当前系统事实的长期入口。最后核验：2026-09-12。
>
> 正式站：<https://life-vlog-site.pages.dev/>

## 1. 产品与技术边界

咻蛋之家是家庭成员共同使用的生活记录 PWA，主要功能包括日记与 VLOG、心情日记、评论和收藏、菜谱、感谢留言、心愿与购物、周末计划、衣柜、纪念日、个人图书馆、通知和秘藏相册。

项目采用原生 ES Modules，不使用 React/Vue 等 UI 框架：

- 前端：HTML、CSS、JavaScript ES Modules、Vite。
- PWA：`vite-plugin-pwa` + Workbox `injectManifest`。
- 后端：Cloudflare Worker。
- 数据库：Cloudflare D1。
- 媒体：Cloudflare R2，公开展示通过 `PUBLIC_R2_URL`，写入和删除通过 Worker。
- 托管：Cloudflare Pages。
- 本地测试运行时：Node `>=22.5.0`；Worker/Pages CLI 使用锁定的 `wrangler@4.131.0`。

## 2. 系统结构

```mermaid
flowchart LR
  U[浏览器 / 安装后的 PWA] --> P[Cloudflare Pages]
  P --> A[前端应用壳]
  A --> RL[按需路由加载器]
  A --> S[Service / Repository 层]
  S --> W[Cloudflare Worker]
  W --> D[(Cloudflare D1)]
  W --> R[(Cloudflare R2)]
  A --> C[Cache Storage / IndexedDB / localStorage]
  SW[Workbox Service Worker] --> P
  SW --> C
```

浏览器只通过应用的 service/repository 边界访问远端数据。控制器不应直接构造传输客户端；视图不应包含权限和持久化规则。

## 3. 前端启动与装配

开屏在本地初始化完成后立即开始 220ms 淡出，不再追加最低展示时长；同版本短时间回访和减少动态效果模式直接撤屏。

菜谱、周末、心愿和秘藏的 `bind()` 返回异步事件绑定 Promise，路由加载器等待绑定完成后再激活和显示页面，避免首次点击早于事件接线。

首次远端同步由会话控制器统一读取日记与通知；账号同步不再重复读取日记、收藏、留言预览或通知，完成资料同步后使首页渲染签名失效并重绘，更新昵称和头像。

日记列表使用当前 schema 中的置顶、精选字段，不再额外发送字段探测查询；写入操作继续通过 Worker 返回结果或错误。

首页必用的今日心情控制器通过静态依赖声明，仍由已有 `today-mood` 独立 chunk 承载。Vite 在 HTML 生成 modulepreload，与主入口并行下载，避免初始化本地会话时再串行等待该脚本。

手机首页的 gallery 路由为轻量静态模块，入口依赖同步导入原 gallery 路由样式并进入 Workbox 首屏预缓存，避免网络迟到后补布局；桌面日记“更多”菜单控制器在画廊挂载后按需加载。启动先恢复本地会话与缓存，初始 gallery 路由只激活一次且在撤开屏前完成；其他深链先撤开屏再激活懒路由，远端同步不作为首页显示前提。初始化本地会话时只更新状态和缓存，不重复触发初始路由切换。未新增全路由预载或改变 SW 的更新策略。入口 CSS 预算覆盖原入口加 gallery 的总量（256 KiB 原始、46 KiB gzip），不是新增界面样式。

入口链路：

1. `index.html` 提供首屏应用壳、日记首页和全局对话框基础结构。
2. `app.js` 只导入 `modules/app-runtime-startup.js` 并启动应用。
3. `app-runtime-*` 系列模块创建状态、服务、控制器、事件绑定和路由上下文。
4. `app-services.js` 集中创建 Cloudflare 客户端、repositories、媒体缓存、上传队列和图片服务。
5. `app-startup-controller.js` 恢复本地会话与缓存；gallery 初始路由就绪后撤开屏，深链则先撤开屏再激活路由，随后后台同步云端数据。
6. `route-loader.js` 按页面动态导入路由模块，依次执行 `mount → collect → initialize → bind → activate`。

`app.js` 不承载业务逻辑。新增功能按职责进入 `modules/`，并保持 controller、view、domain、repository/service 分离。

顶部分页由 `primary-navigation-controller.js` 在应用壳装配时接管：访客先使用默认可见入口，session 建立后按用户/设备作用域应用配置；设置路由在模板渲染完成后才绑定 Push 设置按钮和顶部分页设置。设置中心由 `settings-shell-controller.js` / `settings-shell-view.js` 负责新版搜索、五组分类目录、桌面 tab 与手机目录/详情两级布局，业务设置仍由各自懒加载 controller 负责；设置路由在 `collect` 后显式初始化缓存设置 controller，避免可选调用掩盖缺失装配。管理员 R2 统计由 `settings-route.js` 在设置 DOM 挂载后创建，只在进入“存储与数据”时读取，不再参与首页账户同步或顶部导航。Push 控制器的请求依赖由 `app-runtime-feature-assembly.js` 直接接入 `services.cloudflareBackend.request`，设置页不依赖提前加载的懒路由 DOM。

首页今日概览由 `today-mood-controller.js` / `today-mood-view.js` 维护当天两席；桌面端在同一概览中使用独立的 `listMonth` 查询展示本月心情日历缩略网格，月度读取失败不会覆盖当天心情状态。宽屏使用三列布局，把双人心情面板与本月日历面板堆叠到页面最右侧栏，上方是今日心情、下方是本月心情，标题与快捷操作保留在中央内容列；右侧栏由标题后的零高度锚点独立定位，不参与中央内容流的行高，并与中央列保留安全间隔以避免覆盖后续内容。普通桌面使用紧凑的自然高度：两张成员卡不再通过 `height: 100%` 填满月历面板，月历按 4～6 周完整显示；手机端隐藏右侧日历并保留原有紧凑两席；短横屏显式恢复两列自然高度。

首页生活小工具栏由 `tool-dock-controller.js` 负责各入口的排序与偏好桥接，入口在 `index.html` 中引用 `public/assets/tool-icons/*.svg`。桌面端与手机端默认都将「图书馆」排在第 3 位（手机首屏前三项为时间纪念册、留言、图书馆），每项按三等分卡片宽度完整显示，其余入口保留在同一横向触摸轨道中，可继续左右滑动查看。访客状态则回退到当前可用入口。手机端工具栏只允许该区域横向触摸滚动，使用 `overscroll-behavior-x: contain` 限制滚动边界，不改变页面本身的横向宽度。图标资源是自包含的 120×120 SVG，按钮仍以可见文案提供语义，图像作为装饰内容并保留固定尺寸，避免资源加载造成布局位移；构建时通过 Workbox 的 `svg` glob 一并预缓存，保证离线壳仍能显示入口图标。个人图书馆由 `library-controller.js`、`library-domain.js` 与 `library-view.js` 独立编排（点击入口后按需懒加载），支持小说/长文在左侧侧边栏自动展示章节目录并一键跳转，数据存储在 D1 `library_documents` 表（`scope: "own"` 仅自己可见），正文插图上传至 R2 并记录在 `images` 字段以纳入 R2 审计与删除清理。图书馆与留言都在应用壳中复用时间纪念册的 dialog 外框契约。

移动端页面契约由主入口和基础样式共同维护：`index.html` 只有一个固定的 viewport（`width=device-width`、`initial-scale=1.0`、`minimum-scale=1.0`、`maximum-scale=1.0`、`user-scalable=no`、`viewport-fit=cover`）；手机与短横屏上的可见文本输入、`select` 和 `textarea` 的计算字号至少为 16px，并随动态字号根设置放大。页面保留纵向滚动和系统返回手势，不使用 `html/body` 的全局横向溢出遮罩、全局 `touch-action: none` 或全局 `touchmove` 拦截；照片查看器和下拉刷新只在各自的媒体/日记区域维护局部手势边界。

通知铃铛属于应用外壳能力，由 `app-event-bindings.js` 在 shell 初始化时调用 `notification-event-bindings.js` 绑定一次，不依赖设置路由。`openNotificationsPanel()` 先同步打开 dialog，再复用共享的 `notificationsLoadPromise` 异步加载；视图区分缓存加载、空状态和错误状态，错误提供重试，加载期间关闭 dialog 不会在请求完成后重新打开，关闭事件恢复铃铛焦点。Worker 在心愿或购物车首次新增时向其他家庭成员写入 `wish` / `shopping` 通知并触发 Push；每天 18:00 Asia/Tokyo（UTC 09:00）的独立 Cron 会为尚未记录当日心情的用户写入一次 `mood_reminder`，通知和 Push 点击分别进入对应功能。日本时间 03:20 的备份任务仅负责备份/清理，不发送心情提醒；提醒日期以调度时间的东京日期为准。通知读取/标记已读失败都必须被控制器吸收为可读状态，不能产生未处理 Promise rejection。

## 4. 页面与路由

`modules/route-loader.js` 是路由模块注册表：

| 页面 | 路由模块 | 说明 |
| --- | --- | --- |
| 日记 / VLOG | `routes/gallery-route.js` | 首屏页面；列表、筛选、详情按需装配 |
| 菜谱 | `routes/recipes-route.js` | 家庭菜谱 |
| 心愿 / 购物 | `routes/wishlist-route.js` | 心愿与购物共享入口 |
| 周末 | `routes/weekend-route.js` | 周末计划和回顾 |
| 衣柜 | `routes/wardrobe-route.js` | `wardrobe-controller.js` 编排衣柜交互，`wardrobe-domain.js` 提供规范化/筛选，`wardrobe-view.js` 负责 DOM 渲染 |
| 心情 | `routes/mood-diary-route.js` | 完整月历、玻璃心情罐、最多心情、趋势、详情、编辑和历史 |
| 秘藏 | `routes/secret-route.js` | 私密相册、文件夹、筛选和解锁 |
| 设置 | `routes/settings-route.js` | 新版搜索设置中心、五组分类目录、桌面 tab、手机目录/详情和数据工具 |

除 gallery 外的主要页面模板位于 `modules/routes/templates/`。路由状态由导航控制器维护，快速切换采用 latest-wins 事务，过期加载不得重新激活页面。

感谢留言不属于页面路由：`gratitude-controller.js` 与 `gratitude-view.js` 由应用壳装配，`thanksOpen`、可选顶部分页、通知和 Push 跳转都调用同一个原生 `thanksDialog`。dialog 复用时间纪念册的 shell/header/body 样式，表单、颜色、发布、编辑、删除和列表仍由感谢留言 controller 负责；关闭按钮、遮罩、Escape 和浏览器返回式关闭都会恢复触发入口焦点。`?page=thanks` 不再是有效页面。

首页的今日心情概览属于应用壳，不是独立路由：`today-mood-controller.js` 先通过 `today-mood-cache.js` 读取按用户/自然日隔离的本地结果，再后台调用 `listDay(YYYY-MM-DD)` 读取 Asia/Tokyo 当天记录并过滤为稳定两席；云端成功响应覆盖本地结果并回写缓存，失败时保留最近结果并标记为暂未更新。应用壳同时装配唯一的 `mood-entry-overlay-controller.js`；gallery 概览与懒加载 mood 日历都向它传入日期、两席记录、参与者和触发元素，共用 Picker、编辑、详情、权限及写入流程。保存/删除后 overlay 同时通知月历内存状态与概览单日刷新；账户同步完成后若家庭席位晚到，route assembly 调用 mood controller 的 `refreshContext()` 重新建立参与者并重读当前月份。

新增心情从 Picker 直接写入心情值，已有记录从详情进入编辑器。手机和桌面日记的留言写入共用 `social-controller.js`，服务端返回的留言按原日记 ID 合并到当前详情和首页预览。首页缓存随成功写入更新，写入前已发出的预览读取不能覆盖新回复。桌面留言视图随查看器按需加载。

心愿和购物车的 controller 在上传前锁定提交并读取表单快照，保存响应按发起用户校验后合并到当前清单；失败保留输入并释放表单，修为更新和旧图片清理不会阻止已保存内容展示。心愿完成状态写入按条目防重，弹窗使用打开版本校验，迟到响应不关闭后续打开的弹窗，取消完成保留已有感想。

首次登录态 gallery 激活时，`app-navigation-controller.js` 负责一次性的首页落点。概览席位不切路由：已记录席位原地打开详情，本人空席原地打开 Picker，对方空席不可编辑；overlay 用同 URL history entry 支持 Back 关闭，并恢复打开时的 scrollY 与触发焦点。顶部不再提供心情分页按钮，`?page=mood` 深链接和概览日历 CTA 继续进入月历。

一级导航的注册表、默认顺序和可选入口由 `primary-navigation-domain.js` 维护。默认顺序为“日记、VLOG、心愿、周末、衣柜”，菜谱、留言、秘藏默认关闭；日记始终启用，最多同时启用 5 个入口。VLOG 是筛选 mode，不产生 `?page=vlog`，留言是 dialog action，不产生 `?page=thanks`，心情不占用一级导航但保留 mood 深链接和日历 CTA。`primary-navigation-view.js` 只渲染当前可见入口与设置列表，`primary-navigation-controller.js` 负责按作用域读写、启用/禁用、上下移动和 dialog action；手机端五项入口在导航行内完整分配宽度，日记筛选标签保持正常文档流并在自身容器内单行横向滚动。

## 5. 分层约定

| 层 | 命名 | 职责 |
| --- | --- | --- |
| Domain | `*-domain.js` | 纯计算、筛选、排序、状态决策；不读写 DOM 和网络 |
| View | `*-view.js` | 生成或更新 DOM；不决定权限和持久化 |
| Controller | `*-controller.js` | 编排交互、异步流程、状态和 view/domain |
| Repository | `data-repositories.js`, `*-repository.js` | D1/API 数据访问边界 |
| Service | `*-service.js` | 跨控制器基础能力，如媒体、缓存、上传和秘藏同步 |
| Assembly | `app-runtime-*-assembly.js` | 依赖注入与模块装配，不放业务规则 |

具体功能定位见 [`MODULE_MAP.md`](MODULE_MAP.md)。

通知模块保持三层边界：`notification-event-bindings.js` 只负责 DOM 事件，`social-controller.js` 编排加载、已读和跳转，`notification-view.js` 负责列表及 loading/empty/error/retry 状态；通知数据仍通过 `data-repositories.js` 的 Worker/D1 repository 访问。

## 6. 数据与后端

### 6.1 Worker

`cloudflare-worker/src/worker.js` 负责 API 路由、认证、限流、R2 上传/删除和服务端权限装配。通用表接口拆为 `table-api.js`（HTTP 行为）、`table-query.js`（筛选、作用域、冲突和 SQL 绑定）、`table-config.js`（当前表契约）与 `http-response.js`（有限状态错误）。`wrangler.toml` 声明 D1、R2 和环境绑定；外层 dispatch 等待异步 handler，所有错误响应复用精确 CORS。

前端不得绕开 Worker 执行需要权限的写操作。允许公开读取的媒体使用规范化后的 R2 公共 URL。

### 6.2 D1

`cloudflare-worker/schema.d1.sql` 是当前完整数据库结构的事实来源。通知类型直接由当前 schema 定义为 `favorite`、`comment`、`reply`、`diary`、`thanks`、`wish`、`shopping` 和 `mood_reminder`，不增加旧类型的双读写或兼容层。`user_profiles.secret_default_folder_id` 已纳入 schema；本项目不新增或自动应用 migration，目标 D1 的结构差异必须在发布前核查并按授权单独执行显式 DDL。

主要数据域：账号与家庭、日记、心情日记、媒体元数据、评论、收藏、菜谱、心愿、购物、周末计划、纪念日、通知、回收站和秘藏。

菜谱、周末计划和心愿的删除只调用 `move_family_item_to_trash`，由 Worker 按当前权限读取云端最新记录，并通过同一 D1 batch 写入回收站和删除原记录；客户端校验返回的原记录 ID 和回收站 ID 后才移除卡片。三个控制器在确认前按条目锁定删除，失败释放锁，响应按发起用户隔离。客户端不再执行这三个业务的分步删除或失败降级。

心情日记使用 `mood_diaries`：`(user_id, diary_date)` 唯一约束保证每位成员每天一条；读取按家庭范围授权，写入、编辑和删除按当前 session 的 `user_id` 限制。`diary_date` 是 Asia/Tokyo 的自然日，月份查询使用 `[diary_date >= monthStart, diary_date < nextMonthStart)`，Worker 同时校验真实日期、未来日期、八种枚举心情、5000 Unicode 字符正文和最多八个 20 字符标签。`TABLE_CONFIG` 记录 family read / own write / `tags` JSON / conflict columns，D1 导出和每日备份包含该表。

数据库结构不会由普通 Pages 发布自动变更；目标 D1 缺少本轮字段时，必须在 Worker 发布前经用户授权显式执行 DDL 并在 `CHANGELOG.md` 记录影响和结果。2026-10-27 发布前核查确认目标 D1 已存在 `user_profiles.secret_default_folder_id`，缺少 `secret_items.photo_sort_mode`；按发布授权显式添加后，复查确认其为非空 TEXT、默认 `time`，且约束为 `time` / `number` / `manual`，未重建表或改写相册图片。

### 6.3 R2 媒体

- D1 中持久化的 `r2:` path 是媒体身份的可信来源。
- `diary-media-domain.js` 将 path 规范化为公开展示 URL。
- 上传、删除和审计通过 Worker 与 `image-service.js` / `asset-controller.js` 完成。
- 列表使用 thumbnail/poster，详情使用完整图片或视频。
- 删除业务先进入 D1 回收站，再清理关联资源；不得仅凭展示 URL 推断删除权限。

## 7. 日记与视频媒体

日记列表主要由以下模块负责：

- `diary-feed-controller.js`：加载、筛选、分页和列表编排。
- `diary-domain.js`：搜索、分类和筛选纯逻辑。
- `diary-media-domain.js`：媒体 URL 规范化。
- `diary-gallery-view.js`：卡片、poster、错误恢复和徽标；桌面操作模型由 `diary-action-domain.js` 提供，菜单事件由按需加载的 `diary-gallery-menu-controller.js` 负责。
- `diary-feed-motion-domain.js`：视觉中心候选与时长策略。
- `diary-feed-motion-coordinator.js`：单实例、静音的列表动态预览生命周期。
- `photo-detail-controller.js` / `photo-viewer-controller.js`：详情与用户控制播放。

列表动态预览契约：

- 普通视频和 Live Photo 初始都先显示 poster。
- 整个 feed 同时最多一个动态预览，选择最接近视口视觉中心的候选。
- 列表预览始终静音、内联、不可抢占点击；进入日记/VLOG 详情后，普通视频自动静音播放并保留原生控件，用户可通过控件开启声音。
- 时长不超过 8 秒可循环，超过 8 秒不循环。
- reduced-motion、save-data、页面隐藏、离屏和路由离开时停止或禁用预览。
- `VIDEO` / `LIVE` 徽标必须在桌面和手机、单图和拼图中保持可见。

## 8. 本地状态、缓存与离线

- 秘藏中，文件夹分类相册，相册包含图片，“已收藏”汇总所有相册中点心的图片。照片排序由 `secret_items.photo_sort_mode`（`time` / `number` / `manual`，默认 `time`）决定，`photo_sort_descending` 只决定时间模式的方向。时间使用图片的 `uploadedAt`；缺失或无效时间按最早处理，同时间保持数组顺序。编号模式沿用纯数字标签的最大数值，按自然升序排列，无编号图片排最后；手动模式直接使用 `images` 数组顺序，前后移保存数组，筛选只影响展示范围。字段贯穿 schema、Worker 白名单、cloud model 和缓存；未添加 migration、双读写或旧排序兼容层。目标 D1 已于 2026-10-27 按发布授权显式补齐 `photo_sort_mode` 并复查字段定义。
- 秘藏搜索按当前文件夹范围分别返回名称 / 备注匹配的相册和标签匹配的图片（含数字标签）；已收藏范围仅返回已点心图片，也可匹配来源相册名称 / 备注。结果保留来源相册和图片索引，打开图片仍绑定原相册；来源入口清除搜索后打开完整相册，空结果提供清除搜索，不显示新建空相册提示。批量跨册移动先确认目标保存，再从来源移除；来源写失败时恢复目标内容，恢复失败明确提示可能存在副本，原图保留在来源。

- `preferences-store.js`：主题、字号、布局和顶部分页等设备偏好。
- `upload-queue.js`：IndexedDB 上传队列与失败重试。
- 秘藏新建与追加共用 `secret-upload-service.js` 的单任务内存队列，每册最多 500 张，逐张压缩上传、每 10 张保存一次相册快照。新建用固定相册 ID 的 upsert，追加写回同一快照，保存响应丢失后可幂等重试；单张失败继续处理后续图片。上传成功但相册保存未确认的资源保留在队列，重试先保存这些资源，再处理剩余项，不重新上传已成功文件。进度、失败文件名和原因由独立 view 展示；任务未完成时锁定新建表单与相册操作，切换账号后停止后续上传及写入。队列不落盘，离开/刷新前显示浏览器提醒，页面关闭后只能保留已经保存到云端的相册进度。
- `image-service.js` 的文件上传和链接导入遇到 429 时按 `Retry-After` 等待；响应未提供该头时等待 60 秒，以覆盖 Worker 一分钟限流窗口（`/upload` 每 IP 每分钟 60 次，原图与缩略图分别计数）。等待原因传回上传进度，随后自动继续；网络错误及其他可重试服务错误保留最多三次尝试，每次请求最长 120 秒。
- `media-cache.js` / `offline-cache-controller.js`：日记和秘藏媒体缓存；`renderCachedPhotoFeed()` 可在非 gallery 深链下先填充隐藏缓存画廊，避免断网应用壳丢失已缓存内容。缓存统计只把可读且确实为空的 CacheStorage 报告为 0；`keys/open/match` 或 CacheStorage 不可用时保留读取异常，由设置页显示失败并允许重试，不把权限/平台故障伪装成零占用。
- `offline-settings-controller.js` / `cache-management-view.js`：缓存容量、自动缓存策略、离线包和清理操作；容量、刷新、预设、分池/全部清理均由同一 controller 幂等绑定，全部清理只删除受管理缓存和离线索引，保留账号、个人设置、草稿、上传队列与容量偏好。
- `app-feedback-view.js`：全局即时反馈；原生 dialog 打开时将提示 host 跟随当前 dialog，并在关闭事件中清理，后续页面提示会自动恢复到 body。
- `offline-records.js`：离线元数据记录。
- `src/sw.js`：Workbox 预缓存和运行时缓存策略。

Service Worker 使用 `registerType: "prompt"`，新版本就绪后由用户确认更新。导航路由在 precache 路由前注册，使用带 3 秒网络超时和 `cache: "no-store"` 的 `NetworkFirst`，网络失败时回退到本次 worker 安装的 `/index.html`，因此离线深链仍能进入应用壳且新 HTML 不会被旧 precache 抢先返回。带 hash 的脚本/样式使用 `CacheFirst`，同源图片使用 `StaleWhileRevalidate`；路由 chunk、功能 chunk 和大媒体不进入核心 precache，首次需要时再由运行时缓存。

心情日记的当前月份在 `localStorage` 使用 `life-vlog-mood-month:<userId>:<YYYY-MM>` 缓存；首页今日概览由 `today-mood-cache.js` 使用 `life-vlog-mood-day:<userId>:<YYYY-MM-DD>` 缓存当天两席，并在没有日缓存时从月缓存提取当天记录。两类缓存仅作为加速层，云端成功响应会替换 canonical 内容；缓存读取失败不阻断网络读取，用户、日期/月和请求 revision 均参与隔离与 latest-wins 判断。家庭两席姓名与形状按账号缓存于 `life-vlog-mood-participants:<userId>`，家庭信息尚未同步时先恢复缓存席位；本地 session 初始化在撤开屏前加载今日 controller 并同步显示缓存，开屏不等待远端请求，每次启动强制后台读取当天 canonical 结果。当天保存先更新日缓存与概览，再关闭 overlay 并以 replace 路由回到 gallery 今日概览，历史日期继续保留详情；后台月历/概览同步失败不会撤销保存结果。首屏心情素材使用 eager 加载；Service Worker 对同源心情 SVG 继续使用 `StaleWhileRevalidate`。`monthSummary` 不单独持久化，而是由当前月 entries、稳定两席和月份键派生；`mood-month-summary-domain.js` 生成最多 62 个确定性罐体素材元数据、成员最多心情、按日三档趋势（缺口只保留真实端点并输出虚线桥）和真实日期趋势坐标。`mood-jar-physics.js` 与透明圆肚玻璃罐 WebP 共用 `360×480` 几何，以瓶口 `(180,42)`、向内缩的曲面瓶壁和椭圆底部为边界，使用固定 `1/60s` 步长、最多 4 次逐帧补算、确定性批次出生、圆形粒子碰撞、摩擦、轻微回弹和休眠，最终稳定态仍由同一求解器收束。`mood-month-summary-view.js` 观察罐体至少 55% 可见且中心进入视口 20%～80% 焦点带后，启动当前月份/数据 key 的一次播放；月历和罐体旁的月份按钮都复用 `mood-diary-controller.js` 的月份 action。月份 action 从触发按钮所属的月历或心情罐模块读取视口锚点，在同步/缓存/canonical 多次渲染后增量恢复位置，并在完成后的两帧内避开全局平滑滚动释放锚点，因此 4～6 周月历切换不会推动当前可见模块。数据渲染后会重新读取罐体布局，覆盖隐藏路由激活时的旧视口判断；单一 rAF 只把缓存粒子状态写入内层 `transform`/`opacity`，不在帧循环中查询 DOM。重播、切月、数据刷新、路由离开和 destroy 都取消旧 rAF 并重建唯一模拟，reduced-motion 直接采用求解器最终态并播报状态。物理内腔最终使用 `wallInset=8`、`floorEdgeY=420`、`floorCenterY=434`，与可见底座留出安全间距。瓶体源图位于 `assets-source/mood-jar.png`，构建时由 `scripts/optimize-assets.mjs` 输出 720×960 的 `/assets/generated/mood-jar.webp`。手机趋势使用约 `390×360` 的高画布，记录较少时按真实有记录日期等距展开，HTML 命中按钮与 SVG 绘图共用同一坐标模型。评论由 `comment-thread-domain.js` 转为同级行模型；移动日记与桌面详情共享稳定排序、回复目标和孤儿/循环保护，正文至少 16px、长 URL 任意断行，表单保持列表后的正常文档流。首页成功态折叠空状态行；普通桌面今日心情使用窄左栏上下排列、右侧显示本月心情日历，宽屏则把今日心情面板放在右侧栏上方、把本月心情日历放在同一栏下方，手机端继续隐藏右侧月度面板。保存、编辑、删除先更新月历/历史/详情/汇总的内存快照，再强制重读受影响月份；成功响应覆盖 optimistic state，重读失败保留已写入结果并显示可重试状态；没有离线写入队列。

顶部分页配置使用现有 `preferences-store.js` 的 `life-vlog-primary-navigation` key，按现有 user/device scope 隔离；只保存启用状态与顺序，不新增数据库、云端字段或依赖。关闭本机 Push 时先执行浏览器订阅的 `unsubscribe()`，再清理 Worker 记录；远端失败只反馈“本机已关闭、云端记录清理失败”，不阻断本地状态。读取 `navigator.serviceWorker.ready` 有明确超时，超时后显示可重试状态，不让设置永久停在检查中。

`cloudflare-client.js` 的 `auth.signOut()` 先隔离并清理本地 session/备份，再用捕获的 token 请求 Worker `/api/auth/logout`；请求有超时和重复点击去重，迟到的 refresh/session 响应不能重新写回当前状态。服务器撤销失败不会伪报成功，`auth-controller.js` 会分别提示本地清理和服务器撤销状态。在线登录/注册先提交 localStorage 与内存状态，IndexedDB 备份失败不会制造无事件的半登录状态，而是通过 `backup` 结果和认证提示明确告知。旧的 `cloudflareBackend.storage.from()` 已删除；媒体统一走 R2 的 `image-service.js` / `asset-controller.js` 边界。

设置页的缓存容量摘要和自动缓存策略由 shell 的显式桥接读取 feature assembly 完成装配后的 `offline-cache-controller.js`；自动缓存切换先更新按钮文本，再显示成功提示。设置子弹窗关闭后恢复原分类、触发按钮和内容滚动位置；缓存统计请求按账号单飞，迟到结果不能写回新账号。即时提示在存在原生 dialog 时跟随当前 dialog 进入 top layer，并在 dialog 关闭事件中清理，避免提示被 dialog 遮挡或在关闭后残留。诊断复制只有 Clipboard API 成功后才提示成功，拒绝或不可用均显示可理解的失败原因。

## 9. 构建与资源

开发和构建：

```powershell
pnpm install --frozen-lockfile
pnpm dev
pnpm build
pnpm preview
```

`vite.config.js` 负责：

- 输出 `dist/` 和带 hash 的资源；
- 使用仓库锁定的 Terser 压缩 JavaScript，满足入口体积预算；
- 复制 `assets/generated/`；
- 压缩最终 `index.html`；
- 生成 PWA manifest；
- 通过 Workbox `injectManifest` 生成 `dist/sw.js`。

`monster.html` 是独立的第二页面入口，由首页工具区进入，仅该页加载 `modules/monster/entry.js`、独立游戏样式、固定版 Cocos2d HTML5 引擎和 APK 原资源。HTML 菜单和主页按可视视口尺寸布局，Cocos2d 画布使用同一尺寸渲染战斗和结算。主页负责展示角色状态、分组快捷入口和操作焦点。构建保留原生 modulepreload 链接，关闭其额外 polyfill，避免多页面构建让首页新增一条共享兼容脚本请求。`public/monster/` 直接复制到构建产物，不导入首页模块图；`monster.html`、游戏 JS/CSS 和原资源全部排除出首页预缓存，工具入口图标仍按普通 UI 资源缓存。登录后开放全目录选关、单角色技能战斗、掉落及前台连续战斗；试炼支持三档难度、逐层推进、累计积分与结束领奖。尚未提供游戏完整离线缓存或 iOS 原生安装包，各迁移边界与验收见 `monster-port-status.md`。

游戏存档新增 `inventory.acquisitionSequence` 与装备实例 `acquisitionOrder`，仅记录功能上线后的获取；换装沿用原有顺序，历史装备无法追溯。`equipmentTargets` 保存徽章、特殊徽章、翅膀和不可打造高品质掉落装备的目标 ID；来源从同一结算目录查询。`achievementProgress` 保存各条件计数、已完成 ID、积分与佩戴称号；奖励随行为同次保存，前台／离线共用战斗事件，称号参与角色属性重算。原表中依赖尚未移植玩法的条件明确标记不可完成；VIP 和四个兑换称号以移植版积分门槛解锁。可识别的付费商店／兑换物品与 VIP 翅膀增加副本掉落，七种兑换宠物加入难度 3、2000 积分的试炼奖励池；新增位置与概率是移植平衡，不声称为原版数据。

角色形象保存在现有 `player.image`，两种资源共享角色等级、装备及进度；形象加成参与前台与离线共用的属性重算，其中暗影掉落率 +5% 为移植版设定。积分商店读取 `exchange.json`，使用 `taskBoard.points` 和原表条件兑换已接通商品；兑换称号记录于 `achievementProgress.purchasedTitles`，积分、消耗材料和结果同次保存。尚未实现用途的商品不开放兑换。

游戏 HTML 与 Cocos 文本统一使用 Arial 及系统中文回退；图片中原有文字仍保留原资源。触摸或鼠标操作不保留焦点框，键盘操作保留可见焦点。

游戏入口复用宿主认证键与会话备份，API 地址统一取 `APP_CONFIG.apiEndpoint`。`GET /api/monster/save` 返回当前用户的 `{userId, revision, updatedAt, state, serverTime}`，其中 `serverTime` 是服务器当前 ISO 时间，无档时为 revision 0、state null；`PUT` 提交 `{expectedRevision, state}`，响应递增后的版本。Worker 在认证后以服务器 user.id 读写 D1 `monster_saves(user_id PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, state_json CHECK(json_valid), revision CHECK(revision >= 1), updated_at)`，不接受客户端指定归属，也不授予同家庭成员访问。写入上限 1 MiB；首次 INSERT 和后续 UPDATE 使用原子 revision 条件，冲突为 409。

离线挂机是新增模拟玩法，不是服务器后台持续运行战斗。玩家先通关目标地图、副本、深渊或特殊首领，再以所选难度／波数开启；账号云档保存 `offlineRun: { copyId, hard, waves, startedAt, seed }`，开始与领取均通过已认证 GET 获取服务器时间并检查账号、会话和当前 revision。领取时以服务器时间差计算最多 20 小时，在客户端 Web Worker 中用保存的种子重放现有战斗、任务和奖励规则，结果与结束标记同次 CAS 保存；失败重试现有结果，409 须重新载入。离线战败保留已击杀收益并自动重试，不计通关；每次副本或深渊挑战扣除卷轴，卷轴不足或接近 1 MiB 存档容量时提前停止。结果显示离线时长、实际结算时长和战败次数。时间上限、动作耗时与种子属于移植规则；客户端模拟和可提交状态并非服务器端防作弊。挂机记录可跨关闭页面保留，但开始与领取需要联网，不能视为完整离线安装。

`port-drop-domain.js` 在目录装配时为恐惧地牢、狼人巢穴和魔龙血域补充 10 种原配方所需徽章，战斗与材料来源查询复用同一份运行时掉落组；原始 APK 目录不变。这些补充及其概率是移植平衡，并非原版概率。已开放的深渊层可重复挑战，故现有深渊材料并不依赖尚未接通的原版每日重置。

试炼的可选字段 `state.trial` 在首次进入时创建，保存难度、待挑战层数、累计积分、每档最高分、状态和领奖收据。`ready` 可续层，`ended` 待领奖，`claimed` 已结算；奖励和背包在同一次 revision 写入，失败重试不重抽。账号无试炼字段表示尚未参加，不导入旧设备进度。宠物奖励保存持有记录，35 级后可选择为主宠或副宠提供核心属性加成。

宠物以 `inventory.pets[].partyRole` 角色标记（0 未分配、1 主宠、2 副宠）跟随持有记录，未选择时不要求该字段；不以目录 ID 充当实例身份，重复获得的同种宠物可以分别选择。保存校验允许一只主宠及最多四只副宠，并拒绝非法等级／经验。`pet-domain.js` 使用持有记录的忠诚、等级、品质、星级和成长计算核心属性，再按原生 float32 运算与截断生成 tag 1–8；副宠另按原生顺序乘 0.3。角色重算汇总装备与已分配宠物 tag，每次从原始来源重建，不累加旧 player 值。选择、重算和云档同次提交，保存失败阻止新修改和战斗；宠物独立行动尚未接通。

宠物未培养时星级、星级经验和成长均为 0；培养后以可选 `training: { stars, starExperience, growth }` 保存在各自持有记录，Worker 与客户端共享边界校验。融合使用同种、品质不高于目标且未出战的材料宠物，按 1／2／4／6 阈值逐级升至最多 4 星；品质 4 可吞噬任意未出战且品质不高于自身的宠物增加成长，最高 100 并提升至品质 5。材料、魔石、目标属性更新同次写入云档，保存失败只重试既有结果，挂机未领取时阻止培养。视图先预览目标、材料、结果与费用，再要求显式确认永久消耗。

宠物初始忠诚为 90、击杀计数为 0；发生忠诚操作后，以每条持有记录的可选 `care: { loyalty, killCount }` 保存，账号存档校验忠诚 30–100、计数 0–1799。胜利敌人数同时计入主宠和每只副宠：主宠累计 600、副宠累计 1800 时忠诚减 1（下限 30）并清零计数，超出部分不保留。切换身份保留计数，副宠转主宠时可能暂时超过主宠阈值，在下次胜利按原生行为扣减并清零。战败延续用户要求的部分收益，但不增加忠诚击杀数。消耗 1 个宠物精魂使任意持有宠物忠诚 +1；战斗或喂养、角色属性重算和物品消费同次保存，重试不重复入账。

`pet-progression-domain.js` 顺序应用 `Player::addExp` 的每个经验事件：主宠使用 `petGrants.active`，每只副宠使用原生 30% 截断的 `petGrants.assist`；不合并角色升级递归产生的余量事件。每级阈值为 `15000 × level²`，60 级的原生经验边界保持不变；输入限定非负且不发生 ARM 有符号加法溢出。装备 tag 42 按原 float32 顺序影响每次发放。`creditBattleLoot` 是前台、离线战斗和任务共用入账边界，在同一次状态转换中应用角色／宠物经验、物品和金币；战败仅使用用户要求保留的已击杀经验，零击杀不发放。未选择的宠物不成长，探索未接通。

`pet-battle-domain.js` 在准备战斗后抽取已分配宠物的原生助战词条，先主宠再副宠，每条按星级、忠诚、身份及装备 tag 43 的原生 float32 阈值使用一次 0–100 抽样，第三条仅品质 5 开放。触发记录和临时角色属性只存在当前 `prepared`／`battle`；战斗和收益计算复用它们，前台、主动退出及离线 Worker 均走相同结算，账号存档保持常驻属性。保存失败重试既有结算，不重新抽词条。原生片段样本不代表完整 APK 与动画时序已还原。

任务板的可选字段 `state.taskBoard` 首次打开时创建，保存 `dailyRewardDay`、`points` 和含 `id / type / target / need / count / claimed` 的 `entries`。普通任务从 161 条原目录中的适龄候选随机选取至多 10 条并追加 7 条固定日常；领取材料任务时消耗指定物品。指定地图／副本任务可定位到目标关卡，未解锁关卡可查看但不能挑战。每日领取在客户端按 UTC+8 日期限制，发放魔石和卷轴并重抽、清空任务进度；并不代表原服务器时钟、活动或 VIP 规则。领取、材料消耗及重抽结果作为一次云档 revision 保存，失败重试现有状态，不再次抽取。

装备培养支持背包和当前装备组中的普通装备：强化、重铸和金币／魔石附魔由领域模块处理，附魔以 `enchantment: { type, level, value }` 保存在装备并参与属性收集。神器使用 `godLevel`、`godOffset` 和 `godUpgradeCount` 保存星级、主属性偏移和已升星次数；`attributes` 尾部 `godLevel` 项是工厂生成时追加的神器词条，洗星只替换最后一项。未记录次数的本 App 旧物品确实从未进行过此新操作，首次操作从零开始；不导入 Android 存档。`subtype == 9` 的徽章使用配方升级，冒险者／深渊／铁匠／巅峰四类徽章各有装备位。

打造和装备／材料熔炼在领域模块中验证持有物、费用及目标，再一次写入消耗和结果；失败熔炼也消耗所示材料与金币。`state.crafting.counts` 仅在新打造发生时建立，以成品目录 ID 记录成功次数，同消耗和结果一起保存；历史存档未记录的来源不作推断，界面区分当前持有与本次更新后的打造历史。成品对比使用实际装备工厂的最低／最高评分边界，不抽随机数，也不宣称结果一定更好。培养、打造和熔炼的结果均与消耗同次保存，未保存状态阻止下一次操作，重试只保存现有结果。原生对照及未覆盖范围见 `monster-port-status.md`。

普通培养视图只首次创建控件，操作完成后原位更新当前装备、费用和保存回执。连续强化复用每次强化事务，先保存再发起下一次尝试，目标最高 +30；缺料、保存失败、手动停止、面板关闭、页面隐藏或账号修订变化停止后续尝试。普通 subtype 1–8 换装时，`equipBagItem(state,index,catalog)` 将较高强化留给穿戴装备、较低强化留给退包装备，仅交换等级并按各自评分／词条重算主属性，避免复制投入；使用现有 `strength` 字段，不迁移存档。徽章升级不参与交换。+0–18 的原版数值保留，+19–30 的材料、成功阈值和主属性倍率是用户明确要求的扩展；高级材料固定按强化档位收费，换低等级装备不降低扩展档消耗。失败扣料但保级，分解高强化装备使用相应扩展档估算返还。任务／打造通过 `material-source-domain.js` 查询当前已实现的实际掉落、随机遭遇、深渊固定奖励与试炼目录，明确概率和解锁条件；来源弹层不清空底层配方，导航仅切换类别／章节、滚动和聚焦地图，不自动开战或解锁关卡。

`copy-scout-domain.js` 复用 `prepareCopyBattle`，仅使用本地确定性随机输入计算各常规怪物的品质上下界，不调用控制器 RNG、不开战、不保存。它保留当前首通、难度、波数、巅峰及试炼层数规则，排除地图随机遭遇；随机编队覆盖每种目录敌人。参考战力对核心和次要战斗属性加权，并纳入常驻战斗加成。主页、角色及选关显示该参考值；推荐值为最强常规怪物参考值乘敌人数量平方根，风险标签仅按比值分类，不能视为胜率。地图每章以三列一屏展示怪物，波数可直接加减或选择；点击可挑战怪物直接开战，详情按钮和长按可查看战力与掉落，锁定关卡仍可查看。掉落连续展示并可查看道具说明、库存和示例装备属性；离线挂机选择仍直接选择已通关关卡。结算返回保留章节与章节栏位置。无需变更云档或远程 D1 结构。

战斗左上角可直接退出并停止连续战斗。已击杀的敌人复用战败部分结算，包含金币、经验、掉落和击杀任务进度，但不发通关奖励、不增加宠物忠诚击杀计数，也不推进试炼；零击杀不新增结算。已支付的门票保留扣除。保存期间阻止新操作；失败可重试已有结果，账号变更屏蔽旧回调。已完成并开始保存的上一场沿原事务完成，不重复结算。

背包出售与分解由 `bag-item-domain.js` 先验证当前持有物、数量、锁定和穿戴状态，再同次写入移除及返还；道具按原 `useid` 决定金币或魔石，装备按普通、特殊及四类徽章分支返还。装备 `locked` 保存在原物品对象内，阻止分解与神器熔炼；打造沿用原版筛选，不排除锁定的 +5 配方装备。未保存状态阻止下一次修改，背包结果面板可直接重试现有云档，不重新结算。界面以明确确认控件代替原版高价值物品的再次点击确认。

云端是唯一游戏存档来源，各账号从新档开始；不读取或导入早期设备存档 `monster-save-7.1`。每次结算、穿戴及技能变更后保存，未保存成功阻止下一场并提供重试；409 要求重新载入。请求前后校验捕获的账号和 token，账号切换销毁当前控制器并重新载入，迟到响应不能改动新账号。浏览器和 API 测试使用隔离合成账号及内存 D1，发布验收不写真实用户存档。

今日心情的 controller、repository、共享域模块与两个 HTML 入口共用的认证/配置固定合并为单个 `app-core-*.js` 启动 chunk，和首页入口并行预载并保留在核心 precache；游戏只导入该共享 chunk，不导入首页入口，也不执行宿主 UI 初始化。overlay 仍在首次打开时才加载，桌面日记菜单和设置页管理员 R2 控制器也不进入主入口，分别在画廊/设置路由需要时加载。gallery 冷启动保持最多 28 个请求，登录首页发布验收最多 35 个请求。`vite.config.js` 通过 `globIgnores` 排除路由和非核心功能 chunk，避免安装包膨胀；这些 chunk 由脚本/样式运行时缓存策略按需缓存。

`pnpm-workspace.yaml` 明确允许 `esbuild` 与 `sharp` 的安装构建脚本，使锁定依赖安装后的 Vite 构建使用完整的本地二进制依赖。

源图片位于 `assets-source/`，`scripts/optimize-assets.mjs` 生成确定性资源到 `assets/generated/`。不要手工编辑生成文件来替代源文件和优化脚本。

顶部分页和筛选样式只修改规范源码；每次构建由 Vite 重新生成带 hash 的入口资源，不能直接编辑 `dist/` 或用旧 hash 资源掩盖源码版本漂移。本地 Vite 预览使用 `localhost` / `127.0.0.1` 的 4173、4176、5173 固定端口连接 Worker，Worker 仅对这些精确 origin 开放 CORS；正式站和固定 preview 仍使用精确 allow-list。本轮已从 `main` 提交 `8945fbbee878300123963d643c72d0cb189b5357` 发布到正式站，生产 deployment 为 `37c7589f`，Worker 版本为 `cfa822fa-f472-4d3f-9c09-b5532dfba9e5`，入口为 `index-Dj4W9B4v.js`，`sw.js` SHA-256 为 `c25960e705c46304fe5a33880c9da31c1399e4524ae3b436e146455d1d5db201`，preview 与 production 的 CORS、Axe 和确定性 release smoke 均通过。部署仍通过仓库外的 `CLOUDFLARE_API_TOKEN` 或本机 token 文件授权，凭证不进入仓库、日志或文档。

游戏 UI 在手机上以 `100dvh` 铺满可视区，桌面保持原竖屏宽度并延伸原图背景；宿主返回、云档标记和原图导航覆盖在画布内，不再占据画布外的工具条。角色、背包、技能和地图使用独立原图视图模块：HTML 控件复用 APK 面板、装备格、章节缩略图、怪物/物品/技能原图，保留焦点、原生 dialog 和无障碍名称；数字与说明仍为可读文字。Canvas 原菜单/主页/战斗/结算与这些面板共同读取同一控制器和账号云档，没有另一份游戏状态。安全区用于原图面板、底部导航和 Canvas 顶部 HUD；不依赖 iOS 不可用的浏览器全屏 API。

游戏新增 `viewport-view.js` 统一读取 CSS 安全区并把 VisualViewport 的可见高度/偏移同步给原生弹窗；Canvas 保持全屏背景，HUD 与结算内容另行避让安全区、返回按钮和底部导航。iPhone 13 主屏幕条件纳入浏览器回归。战败结算仅保留已击杀部分，沿用同一云存档接口和 revision 契约，不改变状态格式或引入 migration；获胜逻辑保持原数值路径。

## 10. 测试体系

| 命令 | 覆盖范围 |
| --- | --- |
| `pnpm test` | 语法、单元、静态契约、结构健康、资源优化、构建预算、CSS 覆盖和浏览器回归 |
| `pnpm run test:a11y` | Axe critical/serious；桌面、手机、横屏、主题、字号和 reduced-motion 矩阵 |
| `pnpm run test:build` | 构建与资源体积预算 |
| `pnpm run test:release` | 确定性线上 fixture 冒烟 |
| `pnpm run test:worker-online` | Worker CORS 与在线边界 |

心情日记专项由 `tests/mood-diary-domain.mjs`、`tests/comment-thread-domain.mjs`、`tests/mood-jar-physics.mjs`、`tests/mood-month-summary-domain.mjs`、`tests/mood-diary-controller.mjs`、`tests/today-mood-controller.mjs`、`tests/mood-diary-worker.mjs`、`tests/mood-diary-assets.mjs` 和 `tests/mood-diary-browser.mjs` 覆盖；浏览器用确定性假 session / API fixture 验证首页今日概览的四种数据状态、真实昵称/形状、本人快速添加、桌面本月缩略罐、冷启动落点、gallery 滚动恢复，以及 375/390/430/768/844×390/1440/2048/3750 视口的完整月历、月度汇总、宽屏右侧上下堆叠面板、中央标题到快捷操作的连续流、侧栏不遮挡中央列和文档宽度不溢出、360×480 透明圆肚罐体与内腔 clip、0/1/8/31/62 数量、固定步长碰撞/接触/最终稳定态、离屏/进视口/回滚动动画生命周期、单一 rAF 重播/中断/键盘/减少动态效果、月份切换和路由离开清理、稠密罐体边界、趋势 SVG `getTotalLength()`/点 bbox/计算字体/线宽/颜色、真实日期横向覆盖、44×44 点位命中区、单一键盘焦点、趋势点键盘提示、暗色/130% 字号、深层扁平留言在 320/375/390/430/844×390 的宽度/换行/表单顺序、缓存错误重试、写后 canonical 重读、Picker、编辑、删除、历史和横向溢出；新增 `tests/mobile-cold-start.mjs` 使用内存 fixture 验证 390×844 的温缓存、断网重载和断网深链仍能在撤屏后直接显示缓存卡片与完整 gallery 样式。16 个 512×512 透明心情素材位于 Vite 静态目录 `public/assets/mood-diary/`，构建后 URL 为 `/assets/mood-diary/*`；圆肚玻璃罐源图位于 `assets-source/mood-jar.png`，由优化脚本生成 `/assets/generated/mood-jar.webp`；静态与资源门禁会验证透明心情素材和瓶体资源的格式、边界与体积，避免白底、棋盘格或缺失素材进入发布包。

`pnpm test` 不包含全部发布门禁。发布必须遵循 [`release-checklist.md`](release-checklist.md)。本轮新增的 `tests/worker-table-security.mjs`、`tests/worker-error-boundary.mjs`、`tests/worker-session.mjs`、`tests/cloudflare-repository-integration.mjs`、`tests/cloudflare-client-session.mjs`、`tests/wardrobe-domain.mjs` 和 `tests/workbox-manifest.mjs` 已接入 `test:unit`；Worker 行为测试使用 `tests/fixtures/memory-d1.mjs` 的 Node 内存 SQLite，不连接远程 D1。浏览器 release smoke 使用确定性假 session/API fixture，包含退出后本地清理、服务器撤销状态和刷新仍为访客的回归。

## 11. 部署

标准入口：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\deploy-cloudflare-pages.ps1 -Environment preview
powershell -NoProfile -ExecutionPolicy Bypass -File .\deploy-cloudflare-pages.ps1 -Environment production
```

部署脚本强制要求干净、已推送的 `main`，安装锁定依赖并运行包含一次构建的完整测试；`scripts/verify-local-release.mjs` 自动管理本地预览服务，执行 Axe 和 fixture release smoke。生产发布先上传并验收固定 preview，成功后才部署 Worker/CORS，再用同一构建上传并验收 production Pages；`-Environment preview` 不执行 Worker 或 production Pages。每次副作用前复查源码与完整构建指纹，源码或产物变更即停止。具体操作集中在 [`release-checklist.md`](release-checklist.md)。本轮发布前只读核查确认远程 D1 结构，无需执行 DDL；Worker 与 Pages 发布均已按清单完成，实际版本和门禁记录在 `CHANGELOG.md`。

部署后的 Pages alias 入口探测会为每次请求附加一次性 cache-busting 参数，避免边缘缓存返回旧 HTML 而误判当前部署未就绪。

Cloudflare token 只能通过环境变量或脚本已有的本机 token 文件读取，禁止写入仓库、日志或文档。

## 12. 长期工程规则

- 不保留向后兼容层、fallback、双实现或临时迁移。
- 优先复用现有依赖和模块。
- UI 任务必须使用 `ui-ux-pro-max` 并完成响应式、触控、主题和无障碍检查。
- 不修改或清理不属于当前任务的工作树内容。
- 发生系统事实变化时，按 [`README.md`](README.md) 的同步判断更新 `CHANGELOG.md` 和受影响的技术文档；无行为的低风险修改通常无需更新长期文档。
