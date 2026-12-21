# 变更日志

本文件记录咻蛋之家所有重要修改。格式参考 Keep a Changelog；尚未发布的修改进入 `[Unreleased]`。

## [Unreleased]


### Added

- 日记卡片支持同篇多图横向预览轨道、触摸滑动保护和“查看全部 N 张”入口；媒体失败仍可单项重试并保留原索引。
- 日记发布表单改为媒体优先、文字居中、发布选项折叠的紧凑结构，增加草稿清空确认、队列状态与上传中心入口。

### Changed




- 秘藏相册页面重做为参考主流相册（iOS Photos / Google Photos）的现代视觉布局：简洁相册封面卡片配底部渐层与角标、侧栏/胶囊文件夹计数、相册内 5 列（桌面）/ 3 列（手机）满幅照片网格、浮动毛玻璃标签与圆形选择指示、单行批量操作栏，并保持明暗双主题与项目绿点缀一致。
- 心情日记专属样式拆分至路由与弹窗按需加载，入口 CSS 降至 ~240 KB（低于 256 KiB 预算），并将桌面全屏看图样式迁回 `diary-detail.css`、移动端日记顶栏样式迁回 `mobile-diary.css`。
- 手机衣柜在 820px 及以下将季节/状态筛选收进可访问的“筛选” disclosure，统一摘要、清除筛选和无匹配恢复动作；桌面继续保持展开布局。
- 菜谱保存增加提交锁、真实 busy/aria-busy 和上传失败保护；心愿同步失败保留缓存内容并提供单飞重试，日记与衣柜空态按加载、失败、缓存和搜索结果区分恢复路径。
- 日记画廊阶段二样式改为异步 chunk，入口 CSS 保持在 256 KiB 内；入口 JS gzip 预算明确调整为 123 KiB 以容纳默认画廊的状态与上传逻辑。
- 设置中心缓存操作统一由离线设置 controller 幂等接线，全部清理保留账号、个人设置、草稿、上传队列和容量偏好；手机标题/搜索、顶部分页与工具排序调整为更紧凑且可触控的布局。
- 设置搜索按管理员能力过滤 R2 统计；Service Worker 检查增加超时恢复，PWA 安装事件支持先于设置 DOM 到达，子窗口返回恢复触发项焦点和滚动位置。
- 设置可靠性回归补齐合成账号下的外观持久化、账户/家庭动作、备份/回收站、诊断和上传队列实际结果检查；真实账户、邮件、通知、设备安装和云端 destructive path 仍明确隔离。

### Removed

- 彻底移除《黑暗传说》小游戏及其独立入口（`monster.html`）、Cocos2d 引擎资源、前端游戏模块、Worker 云存档接口（`/api/monster/save`）与对应测试。

### Fixed

- 第二轮全栈深度审查修复：
  - Cloudflare Worker 安全与后端加固：禁止客户端直写 `trash_items`/`notifications` 并封堵跨用户存在性探测、外键归属校验、敏感管理员接口改为系统管理员白名单鉴权、日记/秘藏统一原子化移入回收站（含评论快照与过期清理 R2 引用审计）、缩小共享 R2 删除白名单以保护 `library/`/`avatars/`/`secrets/`、严格上传 MIME 白名单与 `/api/copy` 25 MB 限制、Unicode 用户名注册与免重复 PBKDF2 会话签发、推送订阅 SSRF 防护与异步 `waitUntil` 发送、修复 `r2-audit` 对带连字符 UUID key 的误判以及定时任务顺序执行。
  - 前端核心壳层与业务模块修复：修复日记流签名缺失导致登录/空态卡死、`renderCachedPhotoFeed` 离线未导出、`toggleDiaryImageFullscreen` 脱离秘藏懒加载依赖、账号切换全量状态与异步竞态清理、自动缓存不再误删手动下载的离线包、Service Worker CORS 避免回传 `opaque` 响应、设置页 20 处空白 SVG `<use>` 图标改为内联与 `renderListIcon`、修复嵌套 `<main>` 语义及 `#settingsCacheStatus` 状态区、补齐 `public/_headers` `! Cache-Control` 覆写、修复未定义 CSS 令牌与 z-index 层级、消除重复 manifest 与无障碍标签缺漏，以及衣柜/图书馆/回收站/周末/转盘/心愿/心情日记数据一致性与并发保护。
- 修复 Cloudflare Worker 安全与数据一致性问题：移除未鉴权 `/media/*` 路由，禁止上传/复制 SVG 并加固 SSRF 与流式大小限制，补齐恢复密钥重置限流与密码长度上限，未知来源不再返回 `Access-Control-Allow-Origin: null`，补齐管理员 R2 存储统计对象计数与时间字段、导出补齐 `secret_folders`、修复 `r2-audit` 含 `%`/空格/图书馆正文时的误判、支持多列排序与家庭邀请状态/重复加入校验。
- 修复多项前端崩溃、功能与性能缺陷：设置页“清除离线内容”接线报错、移动端左边缘返回手势冻结对象崩溃、秘藏“移动相册”点 `×` 误移入 `cancel`、秘藏搜索与新建文件夹未绑定、购物清单外部链接协议校验与无障碍 `inert`、日记画廊空态卡死、图片查看器微任务吞掉 `preventDefault()`、修仙成就统计 `done` 字段错配与 78 次重复计算、离线图片缓存接入 Service Worker 与应用外壳统计修复、本地/UTC 时区错位、衣柜先上传后校验、周末计划同步复活、心情日记翻页去重与覆盖层删除锁、今日心情自动弹窗路由守卫与移动端心情选择器按钮重叠/拖拽取消误触点击、图书馆编辑防抖与空草稿保护、IndexedDB/Blob URL 泄漏、未定义 CSS 变量及 `index.html` 闭合 `</main>` 结构。

## 2026-12-09

### Added

- 新增「个人图书馆」工具入口与宽屏阅读/编辑弹窗（仅自己可见），支持直接粘贴文本、上传 `.md`/`.txt`/`.html` 文档、桌面分栏实时预览与手机编辑/预览切换、在光标处或通过剪贴板插入图片上传至 R2、调整图注及标准宽图/适中居中排版、导出 `.md` 与点击放大查看，并新增 D1 `library_documents` 私有表与 R2 引用审计支持。
- 个人图书馆新增小说/长文左侧侧边栏章节目录（自动识别 `第一章 …` 纯文本与 `# / ##` 标题）、点击跳转与 `+ 新建章节`（桌面编辑态实时目录栏 + 手机目录展开）；首页小工具栏默认将「图书馆」排在第 3 位。

### Removed

- 删除「本周回顾」入口、弹窗、`modules/family-activity-controller.js`、`modules/family-activity-view.js` 与 `weekly-review.svg`，原工具栏位置替换为「个人图书馆」。

### Release

- 发布提交：`main` `b41e7d23d41941aa1dc53b2a7fb6f29c75ef4dd4`（含 `c654e9b` 个人图书馆与 `b41e7d2` 竞态修复）。
- 远端 D1：`life-vlog-db` 执行显式 DDL 创建 `library_documents` 表与 `library_documents_user_updated_idx` 索引成功。
- 预览与正式站：Preview `https://codex-preview.life-vlog-site.pages.dev` 与 Production `https://5dde538b.life-vlog-site.pages.dev`（`https://life-vlog-site.pages.dev`）均通过 Axe 与确定性 fixture release smoke。
- Worker：`life-vlog-r2-upload` 版本 `7cccf36a-f165-4e7a-b80f-936d29124003`，在线 CORS 门禁通过。
- 后续增量发布：`main` `a382a4bac7ce394ba92c1c7ca1fb866ab172326f`（章节目录与第 3 位排序）；Preview `https://261077ad.life-vlog-site.pages.dev` 与 Production `https://1097e4b4.life-vlog-site.pages.dev`（entry `index-Be-Wz205.js`，`fbb6b632...`，`sw.js` `8c661144...`）均通过 Axe 与确定性 fixture release smoke。
- 体验重构发布：`main` `b4d72de`（全屏 `100vw × 100dvh` 整页小说工作台、移除分类选择、防抖自动云端存档、插入/修改图片原地保留滚动位置不跳动）；Preview `https://93677b5a.life-vlog-site.pages.dev` 与 Production `https://80214b32.life-vlog-site.pages.dev`（entry `index-CS2gpffS.js`，`1c00b805...`，`sw.js` `97b70204...`）均通过 Axe 与确定性 fixture release smoke。
- 构建指纹：entry `index-Cl6fDGHM.js`（`a647699ebdfeb78bc1effd69127f2de918d28271af152748b3e3c032c26aa0c8`）、`sw.js`（`58789ae784b7ddb9c725f571ef339bd4b26d2ef73cf5adcb2f6e5bd624045ef1`）、Workbox 预缓存 42 项。







- 修复日记草稿在清空后因空表单提前返回而复活、切换账号误恢复和本地存储写失败吞掉当前输入的问题；修复菜谱重复提交和迟到账号响应污染当前编辑状态。
- 收紧日记多图横向预览的移动端高度并改用完整图像适配，避免缩略图被拉成窄高裁切框而无法辨认主体；保留横向滚动、snap 和“查看全部”入口。
- 修复设置容量入口、缓存占用刷新、全部清理和容量保存因控制器/运行时桥接缺失而点击无响应的问题；修复诊断复制在 Clipboard API 拒绝或不存在时仍提示成功的问题。
- 修复异步加载和异步重绘中的桌面日记“更多”菜单丢失方向键焦点移动的问题，并在重绘后恢复打开状态。
- 修复缓存统计在 CacheStorage 读取失败时把异常吞掉并伪装成 0 KB 成功的问题；设置页现在显示读取失败，CacheStorage 恢复后可由原刷新按钮重试，真正可读的空缓存仍报告为 0。

### Release

- 已从 `main` 提交 `73b89b663caa9bb744af59cdde1f42874b478013` 发布缓存统计错误传播与设置可靠性回归补全；固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`，正式入口为 `https://life-vlog-site.pages.dev`，production deployment 为 `1c299a81.life-vlog-site.pages.dev`（`https://1c299a81.life-vlog-site.pages.dev`）。Worker `life-vlog-r2-upload` 版本为 `c902a792-e38f-4f83-9bc1-c881b2fb2144`；入口为 `index-DSPFE7JW.js`（SHA-256 `2d8c974099ee209fc5e46ade3754f8e5bd948c9796cbbbd097cfe545b0debb520`），样式为 `index-4xRD1Tj0.css`（SHA-256 `afe5762fd9793c4d3a9212ad0ef2ebdab9b3bef4676149db98e4defae7d5257a`），`sw.js` SHA-256 为 `522683ecb72795ead58c2406c6c8c47ed5d95537922203737efdac5158055359`，Workbox 预缓存条目为 34；`pnpm install --frozen-lockfile`、完整本地回归、preview/production 的 Worker CORS、Axe critical/serious 和确定性 release smoke 均通过。
- 已从 `main` 提交 `67597a175b334bcf7bb0f38dd5afb3c53b867e2d` 发布到 Cloudflare Pages；固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`，本次 preview deployment 为 `3d7b32dd-1237-45c5-8c26-d12259ada91f`（`https://3d7b32dd.life-vlog-site.pages.dev`）；正式入口为 `https://life-vlog-site.pages.dev`，production deployment 为 `8ce57823-c826-474b-b4d2-559fe2aaa887`（`https://8ce57823.life-vlog-site.pages.dev`）。Worker `life-vlog-r2-upload` 版本为 `e5cebf84-cf84-4efb-bae5-16aecf528269`；入口为 `index-B38tWKFm.js`（SHA-256 `989a1d310484ea4992a27eee097eaed8ed1af879e856290d7403e1fdd50fc065`），样式为 `index-4xRD1Tj0.css`（SHA-256 `afe5762fd9793c4d3a9212ad0ef2ebdab9b3bef4676149db98e4defae7d5257a`），`sw.js` SHA-256 为 `c5d6ca8a36eb861dea8f78d003474b53c3363e0737353025fa3e0799082def66`，Workbox 预缓存条目为 34；`pnpm install --frozen-lockfile`、完整本地回归、preview/production 的 Worker CORS、Axe critical/serious 和确定性 release smoke 均通过。
- 已从 `main` 提交 `c54955b23e74e897fda1377c0ea802eaf9c3d944` 发布到 Cloudflare Pages；固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`，本次 preview deployment 为 `0e5b5092-ebd9-448d-8acc-794615df30e5`（`https://0e5b5092.life-vlog-site.pages.dev`）；正式入口为 `https://life-vlog-site.pages.dev`，production deployment 为 `216790bb-ed29-469b-abb8-92a89961d580`（`https://216790bb.life-vlog-site.pages.dev`）。Worker `life-vlog-r2-upload` 版本为 `81c8077e-420e-4976-8c98-7ba363bdb4f5`；入口为 `index-Bw38bf3c.js`（SHA-256 `5c39b2b326c51273313a3c3e66a0926cce4d95c3196d91a32b6441329bf3773c`），样式为 `index-4xRD1Tj0.css`（SHA-256 `afe5762fd9793c4d3a9212ad0ef2ebdab9b3bef4676149db98e4defae7d5257a`），`sw.js` SHA-256 为 `77d75accd838aeb8fd9ef763aa51920d95bbb0fc031c1165e1d7d25f18224067`，Workbox 预缓存条目为 34；`pnpm install --frozen-lockfile`、完整本地回归、preview/production 的 Worker CORS、Axe critical/serious 和确定性 release smoke 均通过。
- 已从 `main` 提交 `70ba6b526f5ef36c778bc332a359b1bff3064393` 发布缩略图可读性修复；preview deployment 为 `25dd4b30-bc51-4c86-a1a5-bb61908ecfd8`（固定 alias `https://codex-preview.life-vlog-site.pages.dev`），正式入口为 `https://life-vlog-site.pages.dev`，production deployment 为 `39ec6372-5954-4834-a850-ea928ec9301c`（`https://39ec6372.life-vlog-site.pages.dev`）。Worker `life-vlog-r2-upload` 版本为 `f489e3a9-f4f4-472a-96a5-d579cd1b945e`；入口为 `index-1zOMqktA.js`（SHA-256 `bebc563711128cfe9d165296f50e5c7d0e8fdac917ceae0c83d6b725a508bbba`），样式为 `index-4xRD1Tj0.css`（SHA-256 `afe5762fd9793c4d3a9212ad0ef2ebdab9b3bef4676149db98e4defae7d5257a`），`sw.js` SHA-256 为 `4a5fe53635c7e06d2c8a70b6bcbc377dfcbd0300d0fbc9a181a69dc912e91d83`，Workbox 预缓存条目为 34；preview/production 的 Worker CORS、Axe critical/serious 和确定性 release smoke 均通过。

### Documentation

- 新增并执行设置功能恢复与视觉整理规划：记录缓存按钮缺少绑定、安装入口懒加载时序、诊断复制误报和子窗口焦点问题，并同步逐项验收结果、Figma 只读对照和移动端密度/触控边界。
- 更新第二阶段 UI 与操作体验规划的实施记录、Figma 节点和真实验收边界；B/D 的 Figma 写入受 Starter MCP 调用额度限制，代码实现不受影响。
- 新增并执行首页 UI 优化规划：存储统计迁入设置、紧凑心情概览、桌面日记操作菜单及手机工具/搜索调整均已完成 Figma、代码和确定性验收。
- UI 工作流改为页面方案优先使用 Figma、局部修复直接改代码；`ui-ux-pro-max` 降为按需参考。新增 Figma 设计、现有代码实现、浏览器验收和首页试点规划，并接入按需文档路由；本次仅修改文档，不触发网站部署。
- 按 GPT-6 Astra 技能审计收紧 Figma、Canva、DOCX 与 OpenAI Docs 的触发和执行边界：单组件与纯设计稿走最小路径，素材可直接复用，相关写入串行，验收按影响范围执行；明确授权的 Canva 修改不重复请求保存确认。

### Changed

- 将管理员 R2 存储统计从首页账户同步和顶部导航迁入设置页“存储与数据”，在设置 DOM 挂载并进入该分区后才懒加载和请求；保留管理员权限、失败重试、账号切换隔离与迟到响应保护。
- 压缩普通桌面今日心情与月历概览，成员卡改为自然高度、月历保持完整 4～6 周缩略网格；移动端、短横屏和 1900px 以上右侧栏规则保持独立。
- 桌面日记卡片保留收藏，将编辑、精选、置顶、分类和删除集中到键盘可操作的“更多”菜单；菜单控制器按画廊挂载后动态加载，避免扩大首页主入口。
- 手机工具栏首屏前三项和搜索区域调整为完整可读、紧凑可触控布局，并保留排序、滑动、筛选与大字模式行为。

### Fixed

- 修复显式深链在断网启动时因初始路由状态提前切换而丢失隐藏缓存日记的问题；缓存画廊现在可在非 gallery 深链下先渲染并由路由控制显隐。

## [2026-11-26] — 黑暗传说界面、翅膀与关卡操作

### Added

- 黑暗传说在勇者平原通关野猪王时提供光明之翼固定奖励，未持有的老角色可重打领取。背包翅膀页可直接定位关卡。
- 黑暗传说可将未出战的宠物回收为宠物精魂。回收前显示数量并要求确认，出战宠物受保护。

### Changed

- 黑暗传说主页按冒险、养成与事务分组，角色信息独立展示。导航、弹窗、按钮、面板和装备详情统一为深色暖金样式。背包按实际持有数量展示道具，手机端允许长物品名换行。

### Fixed

- 黑暗传说选中打造配方时保留列表滚动位置，装备对比改为逐行对齐的当前值、打造范围及差值。
- 黑暗传说点击可进入的怪物直接挑战。详情按钮集中展示全部掉落，较长时可滚动查看。菜单、主页和画布统一按实际可视区域定位。

### Release

- 从 `main` 提交 `44b8544bbecf56463d1659ad248d158d20121b53` 发布至 [正式站](https://life-vlog-site.pages.dev/monster)。Pages 部署为 `https://2a3eba2b.life-vlog-site.pages.dev`，Worker 版本为 `d63653e4-471f-4a9c-b70b-dc0bcfc8d32f`。
- 入口 `index-D9iGdFag.js` SHA-256 为 `f8019d744acda81d039305d2c8493b0d3d09d3ae05d7fff3aa16de912cd87a81`，`sw.js` SHA-256 为 `a2d9ff79482e1f7e7d00ea9c3d30ed876e600a28040fb057f088b0bced8115fe`。Workbox 预缓存 40 项。
- 游戏 JS `monster-Dj8tQSSD.js` SHA-256 为 `3e15d093a649e96696eb66c915cb68f1467ea1854d342f6a8747096d87bf08e4`，CSS `monster-Dl9aPAZS.css` SHA-256 为 `e091a6b0793b7c7fc29dba6ff89a039057b8532c4c11ebf368a7126a7904afea`。预览和正式游戏页均已核对这两个资源。
- 450 项单元测试、完整 Chromium 和 iPhone WebKit 游戏回归、发布流程模拟、预览与正式站 Axe 和确定性 smoke、正式 Worker CORS 检查均通过。早期 WebKit 完整回归在 Cocos 切换场景前读取 HUD，测试改为等待战斗场景生效后按画布坐标测量，保留了安全区断言。

## [2026-11-26] — 黑暗传说参考战力与装备对比

### Changed

- 黑暗传说参考战力纳入命中、闪避、暴击、暴伤、抵抗、回复与常驻战斗加成。角色页、战斗和关卡侦察使用同一套评分。
- 黑暗传说装备详情将当前穿戴与选中装备并排展示，逐行对齐初始属性与带正负号的差值，并显示强化、附魔与换装继承后的数值。

### Release

- 从 `main` 提交 `1141a6df58d57b610afbed4ba25313bf812114ef` 发布至 [正式站](https://life-vlog-site.pages.dev/monster)。Pages deployment 为 `https://55d7c6db.life-vlog-site.pages.dev`，Worker 版本为 `cc6e2865-e8ac-41e3-8d51-529b567ddb22`。
- 入口 `index-D9iGdFag.js` SHA-256 为 `f8019d744acda81d039305d2c8493b0d3d09d3ae05d7fff3aa16de912cd87a81`，`sw.js` SHA-256 为 `a2d9ff79482e1f7e7d00ea9c3d30ed876e600a28040fb057f088b0bced8115fe`。Workbox 预缓存 40 项。
- 游戏 JS `monster-B7gndNLm.js` SHA-256 为 `8c35f5907e166d49d389a0ff7bc9621e0c3cf8a933e7efcda31b208e8a83e2ca`，CSS `monster-C7Qvr39W.css` SHA-256 为 `cf0c6c7fc02cb69280b0b99e740b3d70e361948e16dda95068d2893a77e06159`。预览和正式游戏页均已核对这两个资源。
- 448 项单元测试、Chromium 和 iPhone WebKit 完整游戏回归、发布流程模拟、本地与预览和正式站的 Axe 和确定性 smoke，以及正式 Worker CORS 检查均通过。

## [2026-11-26] — 黑暗传说人物、积分与紧凑界面

### Added

- 角色页增加人物形象选择，共享角色进度与装备；现有两种原包形象可切换，暗影的掉落率加成为移植版设定。
- 增加任务积分商店，按安装包兑换目录提供已接通的材料、徽章、宠物及称号；扣积分、材料与兑换结果同次保存。

### Changed

- 打造页改为配方和详情同屏浏览，装备对比以各装备未强化、未附魔的初始属性计算差值，并在括号显示强化、附魔和换装继承后的数值。
- 任务跳转后在地图中突出标记目标，切换波数时保留标记。
- 角色属性、装备和特殊徽章调整为手机一屏显示；点击怪物先查看紧凑详情并确认挑战，掉落分页且可打开物品介绍和库存，游戏图片长按不再触发保存菜单。

### Release

- 从 `main` 提交 `526d40ec9e2b81386fba389613bbf54b95e089ef` 发布至 [正式站](https://life-vlog-site.pages.dev/monster)；production deployment 为 `https://3670c6b3.life-vlog-site.pages.dev`，Worker 版本 `ce7b961b-6558-46ee-97c1-efb99be31b8d`。入口 `index-D9iGdFag.js` SHA-256 `f8019d744acda81d039305d2c8493b0d3d09d3ae05d7fff3aa16de912cd87a81`，`sw.js` SHA-256 `a2d9ff79482e1f7e7d00ea9c3d30ed876e600a28040fb057f088b0bced8115fe`；游戏 JS `monster-CElq19Rd.js` SHA-256 `7f7f49acb78253f16c4f2f95254b547e0b40d2b7b7d3583b67cdfacfed201536`，CSS `monster-pGX5NAe_.css` SHA-256 `4b892de7b22758d833e80feb949e0cefde093b0bd72c7eba10838c2f408548f5`，Workbox 预缓存 40 项。
- 锁定依赖、447 项单元测试、完整 Chromium／iPhone WebKit 游戏回归、发布流程模拟、预览／正式站 CORS、Axe 和确定性 smoke 均通过。首次预览 smoke 的首页省流量场景耗时 2035ms 超过 2000ms 门槛，独立复测和完整重跑均通过后才发布。正式站另通过 iPhone WebKit 的人物、角色布局、怪物预览、掉落详情、积分商店及打造布局专项；测试使用隔离内存 fixture，不写入真实账户。
- 当前仅接通 APK 中现有的勇者和暗影两种形象；暗影掉落率 +5% 为移植版设定，未声称恢复原版完整形象或数值。

## [2026-11-25] — 黑暗传说装备、掉落与成就

### Added

- 黑暗传说新增关卡掉落查询、结算物品详情和背包库存、装备双栏属性对比、徽章／特殊掉落装备目标，以及成就积分与称号佩戴。
- 背包装备新增按获取时间和原版评分排序、手选快速分解和确认后一键分解；装备掉落、打造和熔炼会保存新增获取顺序。

### Changed

- 黑暗传说铁匠铺去除下方背包栏并扩大配方窗口；原充值／黑市任务改为战斗／商店任务，已识别的付费商品、VIP 翅膀和兑换宠物补充游戏内获取途径。VIP 与指定兑换称号改用成就积分解锁；新增来源及概率为移植平衡。

### Fixed

- 黑暗传说更正装备评分的档位和数值显示，修复翅膀掉落入包与更换，并跳过原关卡掉落表的空物品条目；批量分解与称号更换支持云档失败重试。

### Release

- 从 `main` 提交 `b1362632d2445a3c3b8fd1715d80db21f7e1979a` 发布至 [正式站](https://life-vlog-site.pages.dev/monster)；production deployment 为 `https://6e38d5fa.life-vlog-site.pages.dev`，Worker 版本 `3cc9b563-b5b3-42cf-bbc8-39ffe87fe224`。游戏 JS `monster-C6CgeZ1H.js` SHA-256 `732123752cbb8c9e3f6e42e08c458ac1f161aedb959b279d0fdd968412e46354`，CSS `monster-CCtGOEko.css` SHA-256 `1a5c34c7323ec31fa5472b97be9ffb5297fe388b7e4bc1b7624a6a2830537def`，挂机 Worker `monster-offline-worker-DxmE0CL5.js` SHA-256 `4eb356ae7ff5c5ef082256b0d0eadd95db0528fc7d4d4db9563391877b9ab3c0`，`sw.js` SHA-256 `a2d9ff79482e1f7e7d00ea9c3d30ed876e600a28040fb057f088b0bced8115fe`；线上文件与本地构建一致。
- 完整本地测试（442 项单元测试、Chromium／iPhone WebKit 全流程）及预览／正式站 CORS、Axe 和确定性 smoke 通过。正式站 iPhone WebKit 另验证结算物品、批量分解、装备目标、成就称号及保存重试；测试使用内存 fixture，不写入真实账户。
- 主控人物切换在该 APK 中的入口与规则尚未确认；部分成就和称号依赖尚未移植的玩法，历史获取顺序与累计行为无法追溯。

## [2026-11-24] — 黑暗传说战斗动画

### Added

- 黑暗传说战斗中补上出手突进和原包技能逐帧特效；减少动态效果设置开启时不播放动作。

### Release

- 从 `main` 提交 `9f585d2878ceedb3d04e10c934a7d2a18ab8895f` 发布至 Cloudflare Pages，production deployment `https://5746b269.life-vlog-site.pages.dev`，Worker 版本 `f80e2e36-f57e-4534-98eb-e0e6887c911b`。427 项单元测试、完整桌面 Chromium 与 iPhone WebKit 回归、预览和正式发布门禁及正式站 iPhone 动画专项均通过；线上游戏资源与本次构建一致，测试使用确定性 fixture。

## [2026-11-24] — 黑暗传说地图与界面

### Changed

- 黑暗传说按章节一屏展示地图怪物，增加波数加减、主页与角色参考战力，以及打造徽章的实际效果说明；已完成任务隐藏关卡跳转，移除可用主页入口的锁链和点击后的焦点框，统一游戏画布与页面字体。
- 参考战力为项目计算值（攻击 + 防御 + 生命 / 10），并非原版战力；徽章中尚未接通的复活、宠物属性加成在说明中标明。

### Release

- 从 `main` 提交 `418dd0d86634705ed0f23bf447c295553c4e0348` 发布至 Cloudflare Pages，正式入口 `https://life-vlog-site.pages.dev/monster`，production deployment `https://927a9eee.life-vlog-site.pages.dev`，Worker 版本 `db3e9385-46c5-46b0-a90a-458daf872a1a`。预览与正式站的游戏 JS、CSS、离线 Worker 和 Service Worker 文件哈希与本次构建一致。
- 427 项单元测试、语法与结构检查、完整桌面 Chromium 和 iPhone WebKit 游戏回归，以及预览与正式站的 CORS、Axe、确定性 fixture smoke 和地图/徽章/任务手机专项检查均通过；未使用真实账户或实体 iPhone。

## [2026-11-24] — 黑暗传说挂机、任务与装备

### Changed

- 任务页改为紧凑卡片，击杀与副本任务可直接定位对应关卡；未解锁地点可查看，挑战仍受解锁条件限制。
- 背包的可穿戴装备直接显示“穿戴”或“更换”按钮；保存失败可在背包内重试，强化等级继承保持原有规则。

### Fixed

- 修复离线挂机一次战败后提前停止、长时间离线收益偏少的问题；战败保留已击杀收益并继续挑战，结果区显示实际结算时长和战败次数，副本和深渊每次重试消耗卷轴。

### Release

- 从 `main` 提交 `fb56847967867f14914eac0a3f6db38c98ab23b3` 通过统一脚本发布；preview 为 `https://codex-preview.life-vlog-site.pages.dev`，正式入口为 `https://life-vlog-site.pages.dev`，production deployment 为 `https://cab1796d.life-vlog-site.pages.dev`，Worker 版本 `385a57e4-e695-483c-be1d-d740721b566e`。无 D1 结构变更。
- 257 份 JavaScript 语法检查、427 项单元测试、完整 Chromium／iPhone 13 WebKit 游戏回归、本地及 preview／production Axe、CORS 与确定性 smoke 全部通过；预览及正式站另用内存 fixture 验证 16 小时挂机战败重试、任务定位、装备更换与云档重试。未测试实体 iPhone 或真实账号。
- 正式站 `monster-D8Vbg9DW.js`（SHA-256 `21aa92e4cf555285a05ec30caaf5be5617d1f28e763b016f398cc875128044d5`）、`monster-CkziiVoA.css`（`7fb1315ffb1588b3b29cbef1d004dd4db1e81078f6be6fafaa33ad2c719aaa70`）、`monster-offline-worker-B-y_l1oJ.js`（`b874720107652b8f4e1cd38aa58be588b82271b349081e6fba82fab391f3bc6f`）和 `sw.js`（`a2d9ff79482e1f7e7d00ea9c3d30ed876e600a28040fb057f088b0bced8115fe`）与构建一致。

## [2026-11-24] — 黑暗传说宠物培养

### Added

- 开放宠物融合升星与吞噬成长：预览材料、费用及结果并明确确认消耗；品质 4 的宠物成长满 100 后升至品质 5，星级及成长同步影响角色属性、助战和离线战斗。

### Fixed

- 修复宠物培养面板展开事件延迟时清空已选材料的问题，并增加确定性浏览器回归。
- 修复 CSS 覆盖率检查在系统分配浏览器禁用端口时误报失败的问题，只在测试浏览器中放行本地测试服务的端口。

### Release

- 从 `main` 提交 `607e5b36f090ee18a5af02f92d281e2f03452bdd` 通过统一脚本发布；固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`，production deployment 为 `https://b110dd7c.life-vlog-site.pages.dev`，正式入口为 `https://life-vlog-site.pages.dev`。Worker 版本 `ff86b49d-88c6-48f1-ad33-2576ae5aaa3d`；无远程 D1 结构变更。
- 80 组融合、225 组吞噬和 90 组助战概率原生合成样本对照通过；257 份 JS 语法检查、425 项单元测试、完整 Chromium／iPhone 13 WebKit 回归、本地 release 以及 preview／production CORS、Axe、确定性 smoke 均通过。预览站和正式站另用隔离内存 D1 验证培养、保存刷新及带副宠的 20 小时离线 Worker／领取重试；未访问真实账号。
- 正式站 `monster-BSM7IRFk.js`（SHA-256 `b328a0414a35fc5cbbe0c934a9f552b658f2d79b7dd7fa7fda89c46d09bccc17`）、`monster-5VGl1U4I.css`（`a69110a1f47a22381b9d6d61ca7997afa2d5845fd127a0c23df019a4db410424`）、`monster-offline-worker-K1VlafAe.js`（`35aa7cd9a8892fde4630043e7eeb59b6b3f60b53d129b6bc8d688061eea8dc7f`）及 `sw.js`（`a2d9ff79482e1f7e7d00ea9c3d30ed876e600a28040fb057f088b0bced8115fe`）与构建一致。未进行真实 iPhone 或完整原版等价验收。

## [2026-11-24] — 黑暗传说宠物助战

### Added

- 主宠与副宠在战斗开始时按原版忠诚、身份及装备触发加成逐条抽取助战词条，效果用于本场战斗和收益结算；前台与离线挂机共用规则。宠物详情展示实际触发概率和品质解锁条件，战斗中显示触发数量；临时效果不会写入永久属性。

### Release

- 从 `main` 提交 `40a3075a649c826a9fb789758a8f72accc9dd5c8` 通过统一脚本发布；固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`，production deployment 为 `https://c70ea9fe.life-vlog-site.pages.dev`，正式入口为 `https://life-vlog-site.pages.dev`。Worker 版本 `cf840f7e-dfed-4f2d-b63a-d810a5a825a9`；无远程 D1 结构变更。
- 26 种原生宠物词条、72 组触发阈值、192 组原生选择片段和 26 组属性加减样本对照通过；255 份 JS 语法检查、417 项单元测试、完整 Chromium／iPhone 13 WebKit 回归、本地 release、发布脚本 fixture 及 preview／production CORS、Axe、确定性 smoke 均通过。预览站和正式站另用隔离内存 D1 验证助战、保存刷新及 20 小时离线 Worker／领取重试；未访问真实账号。
- 正式站 `monster-C1hMmztY.js`（SHA-256 `e03eaafabfec4b6ddb8a31062d8615a720c7c849c041a4b8db15ed43d4c9cf1c`）、`monster-kZyfv3rO.css`（`60902cc270931abeaa062b8b848a8a516b0f0dbe03cdb048e113bdb772448dfc`）、`monster-offline-worker-DxgRj_FO.js`（`ded7eb7633e57e5fb762c6e56e4b8789d5bf1f305cc2b4738ce5eb19c237838c`）及 `sw.js`（`a2d9ff79482e1f7e7d00ea9c3d30ed876e600a28040fb057f088b0bced8115fe`）与构建一致。未进行真实 iPhone 或完整原版等价验收。

## [2026-11-23] — 黑暗传说副宠

### Added

- 黑暗传说开放最多四只副宠：按原版顺序计算角色属性与经验，胜利击杀累计忠诚，可喂养并在主副宠间切换；角色属性、宠物进度与账号云档同次保存，离线挂机同样生效。宠物暂不独立攻击。
- 宠物卡片将主副宠操作移至上方，展示各自属性加成及忠诚进度；切换身份保留击杀计数，保存失败可重试，重复宠物按各自持有记录区分。

### Release

- 已从 `main` 提交 `7d5689174669faef2e35079e026a5384f6d804d8` 通过统一脚本发布；preview 固定入口为 `https://codex-preview.life-vlog-site.pages.dev`，production deployment 为 `https://39c0694c.life-vlog-site.pages.dev`，正式入口为 `https://life-vlog-site.pages.dev`。Worker 版本 `51ed80a0-5b3c-46b0-8871-4ff863412b9b`；扩大账号存档校验以接受副宠，无远程 D1 结构变更。
- 82 组原生副宠属性样本及 4 组身份切换计数对照、254 份 JS 语法检查、413 项单元测试、完整桌面和 iPhone 13 WebKit 游戏回归、本地 release、发布脚本 fixture 与 preview／production CORS、Axe、确定性 smoke 均通过。预览站与正式站额外使用隔离内存 D1 验证 iPhone 副宠切换、战斗、保存重试和冲突恢复；正式站还验证了带副宠的 20 小时挂机、升级、忠诚及领取重试。不访问真实账号或业务数据。
- 正式站游戏 `monster-DdcT7RiU.js`、`monster-kZyfv3rO.css`、`monster-offline-worker-CJKK9FD4.js` 和 `sw.js` 与本次构建哈希一致；宿主入口 SHA-256 `f8019d744acda81d039305d2c8493b0d3d09d3ae05d7fff3aa16de912cd87a81`，`sw.js` SHA-256 `a2d9ff79482e1f7e7d00ea9c3d30ed876e600a28040fb057f088b0bced8115fe`，预缓存 40 项。测试不代表真实 iPhone 或完整原版等价验收。

## [2026-11-23] — 黑暗传说魔石商店

### Added

- 黑暗传说开放魔石商店：按原版商品包数量和价格购买金币、强化与打造材料、副本卷轴和宠物精魂；缺料时可从获取途径跳转。扣款和物品同次保存，失败可重试；金币达到上限时阻止浪费魔石。抽奖、藏宝图、药剂等尚未移植的商品暂不开放。

### Release

- 已从 `main` 提交 `9b311ceb7836e0535d49fbacaea77225bada7f02` 通过统一脚本发布，preview 固定入口为 `https://codex-preview.life-vlog-site.pages.dev`，production deployment 为 `https://d29f66d6.life-vlog-site.pages.dev`，正式入口为 `https://life-vlog-site.pages.dev`。Worker 版本 `491583d1-2708-4da1-8551-f36a05629882`；未更改远程 D1 结构。
- 254 份 JS 语法检查、406 项单元测试、完整桌面和 iPhone 13 WebKit 游戏回归、构建预算、本地 release、发布脚本 fixture 以及 preview／production 的 CORS、Axe 和确定性 smoke 均通过。额外使用隔离内存 D1 在预览站和正式站运行 iPhone 商店专项，验证购买、材料来源跳转、保存失败重试及 409 恢复；未访问真实账号或业务数据。
- 正式站游戏 `monster-CSzR5Xb-.js`、`monster-CkBAV7so.css`、`shop.json` 与本次构建哈希一致；宿主入口 SHA-256 `f8019d744acda81d039305d2c8493b0d3d09d3ae05d7fff3aa16de912cd87a81`，`sw.js` SHA-256 `a2d9ff79482e1f7e7d00ea9c3d30ed876e600a28040fb057f088b0bced8115fe`，预缓存 40 项。测试不代表真实 iPhone 或完整原版等价验收。

## [2026-11-21] — 离线挂机与紧凑界面

### Added

- 黑暗传说新增账号离线挂机：已通关的地图、副本、深渊或特殊首领可单独开启，累计最多 20 小时；关闭游戏后可重新进入领取，战败保留已击杀收益并停止。副本卷轴不足或云档容量接近上限时提前结束。服务器提供计时，领取时在客户端 Worker 复用战斗规则模拟并保存结果；这是新增玩法，不是原版挂机复刻。
- 为黑暗传说原配方缺少来源的 10 种徽章补充副本随机掉落，配方的获取途径同步显示；补充概率为移植平衡，不代表原版概率。

### Changed

- 黑暗传说地图关卡节点更紧凑，触摸后的焦点框不再残留；打造配方改为双列并显示等级，切换分类保留选择，装备分类默认定位适合角色等级的配方。

### Release

- 从 `main` 提交 `a05be12b187fddba97f7e12259cdd415c4ad368e` 发布，preview `396125a5-762a-47f7-9e8f-812b7b071623`，production `95935aa5-1404-41ca-9001-b7e966b92da6`（`https://95935aa5.life-vlog-site.pages.dev`）；Worker `life-vlog-r2-upload` 版本 `65628bed-7c14-4bf9-b8a8-d028a9440ee4`。游戏入口 `monster-CTbu97qV.js` SHA-256 `ae3b2208524ba004c5fbdb1c7804217292371d66543287ea7026525bd8475c1b`，样式 `monster-C1T3YBws.css` SHA-256 `f3f9261ba795d0a22a1f4b7e9ecaeb77f63300143a30afe8c48972bebf1944ed`，离线计算 Worker `monster-offline-worker-bGwHaZ6Y.js` SHA-256 `bcc41a435676457a4c6831004229d4da3ce969a594014f3a319aafa0c8b0b87c`；线上三者及 `sw.js` 与构建一致。完整发布门禁通过：252 个脚本语法检查、399 项单元测试、整站静态/结构/构建及桌面和 iPhone 13 WebKit 浏览器回归、本地及 preview/production 的 Axe 与确定性 smoke、Worker CORS；另在 preview 和 production 用内存账号及 iPhone WebKit 验证离线开启、20 小时上限、重进领取与失败重试。未使用真实账号、修改数据库结构或重置存档。

## [2026-11-19] — 选关、打造与战斗退出

### Added

- 战斗左上角增加直接退出，已击败怪物的金币、经验、掉落及击杀任务按部分结算保存，不发通关奖励、不推进试炼或增加忠诚击杀；已消耗门票保留扣除，保存失败可重试。战斗顶部同时显示角色参考战力。

### Changed

- 选关页压缩顶部控件并固定显示当前战力，自动定位当前进度、通关后显示新关卡，并记住地图位置；点按怪物直接挑战，长按或详情按钮查看战力和属性对比。移动滚动会取消长按，锁定关卡仍可查看详情。
- 手机打造配方改为单行横向浏览，材料与费用按消耗／持有更紧凑地展示；打造后保持当前配方可见。

### Release

- 已从已提交并推送的 `main` 源码 `64701ea943b4c75ea7a14106e9ff619d201426e6` 运行统一发布脚本；preview deployment `a2d3dfec-4a16-4b6d-8a45-f9484b0a8f27`，production `38d5e410-1682-4b8d-83fe-ae4ad0f7a926`，Worker 版本 `9de3ef4e-aa3c-4246-a45c-d5f1c83b2bba`；正式游戏入口 `https://life-vlog-site.pages.dev/monster`。
- 游戏脚本 `monster-Bz8uy6HE.js`，SHA-256 `22b2d30aa4c3b0c69f2f62b5b8207b6a3cd626be7d28505fd2b4746c846fcfe0`；游戏样式 `monster-DuI-JEcT.css`，SHA-256 `1943f09dcbf0db812de449c66fc36b95394d840ce63382426e55e95fe0a35064`。正式站游戏入口及资源与构建校验值一致。宿主入口 `index-D9iGdFag.js`，SHA-256 `f8019d744acda81d039305d2c8493b0d3d09d3ae05d7fff3aa16de912cd87a81`；`sw.js` SHA-256 `a2d9ff79482e1f7e7d00ea9c3d30ed876e600a28040fb057f088b0bced8115fe`，precache 40 条。
- 统一发布门禁退出 0：246 份 JavaScript 语法检查、370 项单元测试、静态／结构／构建预算、完整浏览器回归、游戏 Chromium 和 iPhone 13 条件 WebKit、本地 release、preview／production CORS、Axe critical/serious 及确定性 release smoke 均通过；发布流程模拟测试通过。正式站额外通过地图、长按、退出部分收益、保存失败重试、进度定位及打造／材料来源的 WebKit 专项。测试使用真实 Worker 代码和隔离内存 D1，不使用真实账号或业务数据；WebKit 模拟不等同真实设备验收。

## [2026-11-15] — 主宠忠诚与喂养

### Added

- 黑暗传说接入主宠战斗忠诚、宠物精魂喂养与一键补满；材料不足可查看关卡来源。胜利累计击败 600 只敌人使忠诚降低 1，最低 30；战败仍保留已击杀收益，且不增加忠诚击杀计数。忠诚、消耗和属性变化随账号存档同次保存，失败重试不重复结算。
- 对照 372 组原生 ARM 忠诚样本及原版喂养路径；每个精魂恢复 1 点忠诚，一键补满是移植版的便捷操作。相同种类的宠物按持有记录分别保存，初始忠诚为 90。

### Release

- 已从已提交并推送的 `main` 源码 `582d3a6e2dc4497eec59c6a608217f6b17721770` 运行统一发布脚本。preview deployment `2be63be3-f461-42dd-ae95-e8103bf53876`，production `83f6e646-d2ff-4577-80ef-1dd47705125a`；正式游戏入口 `https://life-vlog-site.pages.dev/monster`；Worker 版本 `3f399cad-492d-4f56-aa47-7973185d0f39`。
- 游戏脚本 `monster-ruD1MRNe.js`，SHA-256 `d77645488ee40cf3c35a7635ec1e3ec48e6a6a97d8adddfb0f62a739bb233082`；游戏样式 `monster-_yOJj6SO.css`，SHA-256 `44cf680b4876edce756f95d6b62497b786125448fe2815f4533729fc25ba7c94`。正式站入口及资源校验值与构建一致。
- 宿主入口 `index-D9iGdFag.js`，SHA-256 `f8019d744acda81d039305d2c8493b0d3d09d3ae05d7fff3aa16de912cd87a81`；宿主样式 `index-BOxzJ3xB.css`，SHA-256 `d850fc4b9a552ebcea0a6ed2bf21bb4bbc1dda1f267a232b405137c709e9226a`；`sw.js` SHA-256 `a2d9ff79482e1f7e7d00ea9c3d30ed876e600a28040fb057f088b0bced8115fe`，precache 40 条。
- 统一发布脚本退出 0：246 份 JavaScript 语法检查、358 项单元测试、静态／结构／构建预算、完整浏览器回归、游戏 Chromium 与 iPhone 13 条件 WebKit、本地 release、preview／production CORS、Axe critical/serious 和确定性 release smoke 均通过；发布流程模拟测试通过。正式站额外通过忠诚下降、战败保留、喂养、材料来源、保存重试和重载专项；使用真实 Worker 代码与隔离内存 D1，无真实测试账号或业务数据，也无远程 D1 结构变更。模拟 WebKit 不代表真实设备或完整 APK 等价验收。

## [2026-11-10] — 换装保留强化与关卡战力预览

### Added

- 选关节点显示推荐战力，点击后先查看怪物原图、九项属性区间、技能、实际难度和波数，再手动开始挑战。锁定地图可只读查看，战力参考值不额外限制挑战。属性来自真实战前准备，按首通、巅峰、试炼和随机编队规则计算，不消耗游戏随机数；地图随机遭遇不包含在区间内。
- 当前／推荐战力及风险标签使用自定义参考公式，不代表通关保证。大数值属性切换为单列，挑战按钮在长列表中保持可见；公式与随机说明可展开查看。

### Changed

- 普通装备换装时，较高强化留给穿戴装备，退包旧装保留较低等级，双方按各自评分和词条重新计算主属性；仅转移强化，不复制投入，附魔、神器词条、锁定等仍随各自装备。使用现有强化字段，保存失败重试不重复转移，换装后保留背包的装备分类。打造比较改为穿戴后继承强化的属性范围。
- 强化上限按用户选择提高至 +30；+0–18 的原生数值保留。+19–30 使用逐档增加的固定高级石消耗（每次 70–315），未加普通石时成功率约从 1.80% 降至 0.50%，失败保级；额外普通石可提高成功率。扩展档主属性倍率及分解返还随档位调整，均是本 App 的自定义规则，不声称来自原 APK。

### Release

- 已从已提交并推送的 `main` 源码 `e8a5dd2b167dc70b272c0b3b773ee87eb4c20893` 运行统一发布脚本。preview deployment `fcbf2ec2-b62d-4be7-856e-db67da5daca1`（固定 alias `https://codex-preview.life-vlog-site.pages.dev`），production `87ebb520-a165-4fd0-9566-cf8b7c0ce648`（`https://87ebb520.life-vlog-site.pages.dev`），正式游戏入口 `https://life-vlog-site.pages.dev/monster`；Worker `life-vlog-r2-upload` 版本 `b087693c-b051-403a-b566-ed8f71038da4`。
- 游戏脚本 `monster-P1GPeFBl.js`，SHA-256 `c93fb4820f4e51c060c9e0c1242cd54abc76266855e33d3bcc11cca5cb588228`；游戏样式 `monster-BpUEOkZA.css`，SHA-256 `6ed4825f01dd929c739850b18efb0f2f33a7920b387fead321fd674ab2df215a`。正式游戏 HTML 引用及两份资源校验值与本次构建一致。
- 宿主入口 `index-D9iGdFag.js`，SHA-256 `f8019d744acda81d039305d2c8493b0d3d09d3ae05d7fff3aa16de912cd87a81`；宿主样式 `index-BOxzJ3xB.css`，SHA-256 `d850fc4b9a552ebcea0a6ed2bf21bb4bbc1dda1f267a232b405137c709e9226a`；`sw.js` SHA-256 `a2d9ff79482e1f7e7d00ea9c3d30ed876e600a28040fb057f088b0bced8115fe`，precache 40 条，游戏仍排除在宿主预缓存外。
- 统一脚本退出 0：245 份 JavaScript 语法检查、348 项单元测试、静态／结构／构建预算、宿主完整浏览器回归、游戏 Chromium 与 iPhone 13 条件 WebKit、本地 release、preview／production CORS、Axe critical/serious 与确定性 release smoke 全部通过。正式站额外通过换装保留、+30 封顶、保存重试、刷新、锁定关卡查看、深渊大属性显示和确认开战专项；使用真实 Worker 代码与隔离内存 D1，不使用真实测试账号或业务数据，无远程 D1 结构变更。模拟 WebKit 不代表真实设备或完整 APK 等价验收。

## [2026-11-09] — 主宠经验与升级

### Added

- 主宠接入战斗与任务经验、原版逐级余量和 60 级上限；宠物玩具等装备的经验加成随角色属性汇总生效。经验、升级后的角色加成与奖励同次保存，失败重试不重发；战败按已保留的角色经验发放主宠经验。
- 宠物卡片增加经验进度条、当前经验和满级状态；相同种类的重复宠物分别保存进度，只有当前主宠获得经验。角色升级递归产生的每次主宠经验事件均按原顺序应用，未改为单次合并奖励。

### Release

- 已从已提交并推送的 `main` 源码 `f47794c07cf0ee0c6701477e22c26192fdfac3e4` 运行统一发布脚本。preview deployment `f8895360-4de5-43fe-8d82-8c2c007d734a`（固定 alias `https://codex-preview.life-vlog-site.pages.dev`），production `608c28dd-85d7-4f09-b1f1-1e7090e62642`（`https://608c28dd.life-vlog-site.pages.dev`），正式游戏入口 `https://life-vlog-site.pages.dev/monster`。Worker `life-vlog-r2-upload` 版本 `f31d3dc1-b4ff-4bb4-9542-90264c6c6c45`。
- 游戏脚本 `monster-D7tNQaQt.js`，SHA-256 `f79d7588bf2cf82366e5b230afc754e4333d592f336ce82fac98d878b1f93a21`；游戏样式 `monster-CRgnkdAt.css`，SHA-256 `5e00a6f3ca1ac49866d29edd4167bbd46fb1bbc0cfa790fef93cfde134c1ce90`。正式游戏 HTML 引用及资源校验值与本次构建一致。
- 宿主入口 `index-D9iGdFag.js`，SHA-256 `f8019d744acda81d039305d2c8493b0d3d09d3ae05d7fff3aa16de912cd87a81`；宿主样式 `index-BOxzJ3xB.css`，SHA-256 `d850fc4b9a552ebcea0a6ed2bf21bb4bbc1dda1f267a232b405137c709e9226a`；`sw.js` SHA-256 `a2d9ff79482e1f7e7d00ea9c3d30ed876e600a28040fb057f088b0bced8115fe`，Workbox precache 40 条，游戏仍排除在宿主预缓存外。
- 统一发布脚本退出 0：242 份 JavaScript 语法检查、333 项单元测试、静态／结构／资源预算、宿主完整浏览器回归、游戏 Chromium 与 iPhone 13 条件 WebKit、本地 release、preview／production Worker CORS、Axe critical/serious 和确定性 release smoke 全部通过。正式站额外通过主宠经验、升级加成、任务发放、重试、重载和满级 UI 的 WebKit 专项；真实 Worker 代码加隔离内存 D1，不使用真实账号或业务数据。
- 新增 68 条真实 ARM `Pet::addExp` 样本，对照逐级阈值、跨级余量及 60 级边界，并组合既有 128 条角色经验事件验证入账。当前边界不包括有符号溢出、副宠、宠物独立行动、喂养、忠诚消耗或真实 iPhone／完整 APK 等价验收。本次使用已有宠物等级／经验 JSON 字段，无远程 D1 结构变更。

## [2026-11-09] — 快速强化、打造对比与材料定位

### Added

- 黑暗传说增加按目标等级连续强化，每次尝试独立保存；缺料、保存失败、手动停止、关闭面板或切到后台后停止后续尝试。任务与打造缺少材料时可查看真实掉落地点、解锁条件，并定位到相应地图，预选必要难度，等待手动挑战。
- 打造配方显示从本次更新开始累计的账号打造次数和当前持有数量，展示当前同部位装备与随机成品合计属性范围；次数、消耗和成品同次写入云档。旧装备无来源记录，仅标记当前持有，不追溯为已打造。

### Fixed

- 普通装备培养改为原位更新，保留当前装备和操作控件；两列紧凑布局减少 iPhone 13 上的下拉。打造后保留配方分类、选择和滚动位置；保存失败重试不重新打造或抽取结果。

### Release

- 已从已提交并推送的 `main` 源码 `a4f889fe5102d819a54ed9733d48d61f3f3f1d8e` 运行统一发布脚本。preview deployment `cd661112-ad44-4dbb-a30a-164c131c6e83`（固定 alias `https://codex-preview.life-vlog-site.pages.dev`），production `813fdcfd-4912-4dcb-9bfc-004a9395220e`（`https://813fdcfd.life-vlog-site.pages.dev`），正式入口 `https://life-vlog-site.pages.dev/monster`。Worker `life-vlog-r2-upload` 版本 `37d2e5a2-0726-4b5a-b577-79fe7ca738fd`。
- 游戏脚本 `monster-B62bXX-T.js`，SHA-256 `de385142124957fead6751046df54ea17327b8da1a71e9113e9c1c9d084e49e3`；游戏样式 `monster-C_rg6vCG.css`，SHA-256 `ff4d8a71f7fd3b092deff50500e95d09a61488682df37b8b944a31d997b79b8f`。正式游戏 HTML 引用及两份资源校验值均与本次构建一致。
- 宿主入口 `index-D9iGdFag.js`，SHA-256 `f8019d744acda81d039305d2c8493b0d3d09d3ae05d7fff3aa16de912cd87a81`；样式 `index-BOxzJ3xB.css`，SHA-256 `d850fc4b9a552ebcea0a6ed2bf21bb4bbc1dda1f267a232b405137c709e9226a`；`sw.js` SHA-256 `a2d9ff79482e1f7e7d00ea9c3d30ed876e600a28040fb057f088b0bced8115fe`，Workbox precache 40 条。游戏仍不进入宿主预缓存。
- 统一脚本退出 0：241 份 JavaScript 语法检查、326 项单元测试、静态／结构／资源预算、宿主完整浏览器回归、游戏 Chromium 与 iPhone 13 条件 WebKit、本地 release、preview／production Worker CORS、Axe critical/serious 与确定性 release smoke 通过。正式站另通过强化／打造／缺料定位 iPhone 专项，使用真实 Worker 代码及隔离内存 D1；未使用真实测试账号或业务数据，无远程 D1 结构变更。模拟 WebKit 不代表真实设备或完整 APK 等价验收。

## [2026-11-09] — 主宠属性与分配

### Added

- 黑暗传说在 35 级开放主宠属性加成，支持查看原图和属性、设置、替换与卸下；同种宠物按持有记录分别选择。选择与角色重算同次保存账号云档，刷新续档、失败重试不重复叠加。已对照 26 种原生初始属性及 353 组主宠贡献；宠物技能、独立行动、副宠和成长尚未开放。

### Fixed

- 游戏云档重试成功后清除过期的失败提示；重试期间转为登录过期或版本冲突时，结果面板切换到对应恢复入口。

### Release

- 已从 `main` 提交 `bef596edc4b58dc321654c3cd014558c7296a228` 通过统一脚本发布。preview deployment 为 `9185dd81-05bf-4b28-9203-c8f7ba82f130`（固定 alias `https://codex-preview.life-vlog-site.pages.dev`），production deployment 为 `af68a667-e36e-4ca8-b378-4ade7f954160`（`https://af68a667.life-vlog-site.pages.dev`），正式入口为 `https://life-vlog-site.pages.dev`。Worker `life-vlog-r2-upload` 版本为 `a7938edd-6220-43f8-bd6e-a971f4aea93f`；未变更远程 D1 结构或重置角色、宠物。
- 宿主入口 `index-D9iGdFag.js` SHA-256 为 `f8019d744acda81d039305d2c8493b0d3d09d3ae05d7fff3aa16de912cd87a81`，宿主样式 `index-BOxzJ3xB.css` SHA-256 为 `d850fc4b9a552ebcea0a6ed2bf21bb4bbc1dda1f267a232b405137c709e9226a`；`sw.js` SHA-256 为 `a2d9ff79482e1f7e7d00ea9c3d30ed876e600a28040fb057f088b0bced8115fe`，Workbox 预缓存 40 项。独立游戏入口 `monster-KSBkqyfE.js` SHA-256 为 `8329078e282d419b6ef0ddee648b29b92ad64dec174262509a5d967f847a4ce4`，游戏样式 `monster-DIyu9R6r.css` SHA-256 为 `a45573ea7487149dac5fdd06a0ac7b1ff1131b1dd5d0f304dbac8e8b45bdda8a`；正式站游戏页面及两份资源校验值已独立核对。
- 26 种宠物初始属性及 353 组原生贡献对照、完整 `pnpm test`（310 项单元、239 份 JS 语法）、Chromium 和 iPhone 13 条件 WebKit 完整游戏回归、本地 release gate、preview/production CORS、Axe critical/serious 与确定性 release smoke 均通过。主宠战斗画面测试通过显式 fixture 时序门闩检查布局后再推进战斗，避免将正常快速结算误判为控件状态错误。
- 正式站额外运行 iPhone 13 条件的主宠专项 `artifacts/monster/pet-probe.mjs`，覆盖同种宠物区分、选择／替换／卸下、属性与战斗、失败重试、重载、空态、冲突恢复、六档宽度及无障碍；日志 `artifacts/monster/pet-hosted-iphone.log`，退出码 0。测试仅使用隔离内存 Worker/D1 fixture，不访问真实账号或业务数据；WebKit 模拟不代表真机或完整原 APK 等价证明。

## [2026-11-09] — 背包整理与云档恢复

### Added

- 黑暗传说背包接入道具出售、数量选择、装备分解和锁定，预览金币、魔石及返还材料；锁定阻止分解和神器熔炼，装备分解需确认。出售和锁定同次保存账号云档，失败可在背包内重试，已有结果不重复结算。打造仍按原版使用符合配方的 +5 装备，不因锁定而排除。

### Fixed

- 修复背包出售后主页金币／魔石余额未即时刷新；保存遇到登录过期或版本冲突时，背包结果面板分别提供返回登录或重载云档。

### Release

- 已从 `main` 提交 `80ccb4c0299f47746f99bdc229e913c52ac41cd7` 通过统一脚本发布，功能提交为 `a843db10466517c1e8d03d8fec7dd38543170e70`。preview deployment 为 `625e9ea1-144a-4e4d-98af-6bcae05a30dc`（固定 alias `https://codex-preview.life-vlog-site.pages.dev`），production deployment 为 `f0d9870a-8687-4425-848f-013c71f482ad`（`https://f0d9870a.life-vlog-site.pages.dev`），正式入口为 `https://life-vlog-site.pages.dev`。Worker `life-vlog-r2-upload` 版本为 `997c9865-779f-4405-ba99-186d8a5c12f3`；未变更远程 D1 结构或重置角色。
- 宿主入口 `index-D9iGdFag.js` SHA-256 为 `f8019d744acda81d039305d2c8493b0d3d09d3ae05d7fff3aa16de912cd87a81`，宿主样式 `index-BOxzJ3xB.css` SHA-256 为 `d850fc4b9a552ebcea0a6ed2bf21bb4bbc1dda1f267a232b405137c709e9226a`；`sw.js` SHA-256 为 `a2d9ff79482e1f7e7d00ea9c3d30ed876e600a28040fb057f088b0bced8115fe`，Workbox 预缓存 40 项。独立游戏入口 `monster-B7HPL0bz.js` SHA-256 为 `d1ae9111e868977b1b63275bbbac4ac7793bf00b94faf95497399d4ad9b3377b`，游戏样式 `monster-EA2-ky8l.css` SHA-256 为 `b06f69850cd0939f230e6d74df286d700cd93c59da7957a036e3e14e79d55a69`；正式站游戏页面及两份资源校验值已单独核对。
- 原生卖价及强化返还 5115 组对照、完整 `pnpm test`（304 项单元）、本地 release gate、preview/production CORS、Axe critical/serious 和确定性 release smoke 均通过。完整游戏 Chromium 与 iPhone 13 条件 WebKit 回归覆盖背包交易、数量校验、锁定与重载、分解产物、失败重试、主页余额及 401／409 恢复入口；使用隔离内存 fixture，不访问真实账号或业务数据。WebKit 为模拟验收，非真机或完整 APK 等价证明。
- 另以正式站资源运行 iPhone 13 条件的背包专项隔离 fixture，验证出售、魔石兑换、余额刷新、失败保存重试、锁定与刷新续档、神器分解和 401／409 恢复；由已提交的浏览器测试块生成 `artifacts/monster/bag-hosted-probe.mjs`，使用单件初始一星神器，日志 `artifacts/monster/bag-hosted-iphone.log`，执行退出码为 0。

## [2026-11-09] — 日常任务、铁匠铺与试炼续层

### Added

- 黑暗传说接入任务板：按角色等级抽取普通任务并提供固定日常，记录击杀、副本、遭遇和材料进度；每日奖励为魔石 10、卷轴 5，领取后重抽任务并清空进度。寻宝、黑市和充值条件尚不可领取；日期按客户端 UTC+8 计算，不代表原服务器日切。
- 黑暗传说普通装备可从背包或已穿戴详情进入强化、重铸和金币／魔石附魔；强化上限 +18，失败消耗材料但不降级。培养结果和消耗一同保存账号云档，保存失败先重试现有结果。
- 黑暗传说铁匠铺接入打造、神器及材料熔炼、徽章升级和神器升星／洗星；消耗与产物同次保存账号云档。神器最多升星两次，仅最后一次升星的属性可洗；第二次升星前需确认。
- 黑暗传说角色增加冒险者、深渊、铁匠和巅峰四类徽章装备位；同类替换，按装备等级检查穿戴条件。
- 黑暗传说试炼支持三档难度、逐层推进、累计积分、各档最高分与结束领奖；使用原 28 条奖励目录、90 组积分和 330 组抽奖原生对照。每层及领奖保存当前账号云档，刷新可续层，保存失败重试不重新抽奖。战败保留已得积分和击杀收益；宠物奖励仅收藏，出战及原服务器入场限制未接通。

### Changed

- 黑暗传说战斗结算画面的返回操作回到刚才选择的关卡，并保留地图类别、章节和滚动位置；明确的主页按钮仍返回主页。

### Fixed

- 固定消灭怪物日常按原生规则覆盖各类战斗；击杀及副本日常的相近等级条件为角色等级减关卡等级不超过 5，补齐 840 组原生计数对照。战败只记录已击杀敌人，不算副本通关。

### Release

- 已从 `main` 提交 `db6d24406c1a70602ad2e94ec8705c95979a551b` 通过统一脚本发布。preview deployment 为 `de3693d6-26a3-4671-b47b-f6ec1d320cff`（固定 alias `https://codex-preview.life-vlog-site.pages.dev`），production deployment 为 `eb84c7e6-34b0-450d-8888-4de3370faaea`（`https://eb84c7e6.life-vlog-site.pages.dev`），正式入口为 `https://life-vlog-site.pages.dev`。Worker `life-vlog-r2-upload` 版本为 `69b12d41-ed67-4028-ad61-219272863510`。本次未变更远程 D1 结构，继续使用账号隔离的 JSON 云档。
- 宿主入口 `index-D9iGdFag.js` SHA-256 为 `f8019d744acda81d039305d2c8493b0d3d09d3ae05d7fff3aa16de912cd87a81`，宿主样式 `index-BOxzJ3xB.css` SHA-256 为 `d850fc4b9a552ebcea0a6ed2bf21bb4bbc1dda1f267a232b405137c709e9226a`；`sw.js` SHA-256 为 `a2d9ff79482e1f7e7d00ea9c3d30ed876e600a28040fb057f088b0bced8115fe`，Workbox 预缓存 40 项。独立游戏入口 `monster-CrVP-VFd.js` SHA-256 为 `46a56bbe1bb767748558ca63315d1dff85c364ac28ec3258349403999a38ff2a`，游戏样式 `monster-NbkO0K6U.css` SHA-256 为 `724b46562e5f457fae95f746a75d34dfe0c73c242c39456bf1c0c1aa0aed7c32`；已独立核对正式站游戏页面及两份资源的校验值，未仅依赖宿主入口身份。
- 锁定依赖安装、完整 `pnpm test`（298 项单元）、本地 release gate、preview/production CORS、Axe critical/serious 与确定性 release smoke 均通过。游戏 Chromium 和 iPhone 13 条件 WebKit 本地回归均通过；另以 `MONSTER_BASE_URL=https://life-vlog-site.pages.dev` 完成正式站 iPhone 13 条件 WebKit 回归，覆盖任务领取、培养、打造、熔炼、徽章、神器培养、试炼续层、地图返回、保存失败重试及账号隔离。使用合成内存 fixture，不访问真实测试账号或业务数据。WebKit 模拟不等同于真机验收，也不代表原游戏 100% 复刻。

## [2026-11-08] — iPhone 13 主屏幕适配与战败收益保留

### Fixed

- 修复黑暗传说 iPhone 13 主屏幕模式下 HUD 与返回按钮重叠、战斗标题进入刘海区域及结算画面裁切；统一安全区，原生弹窗随键盘可视区调整，并补齐独立 App 状态栏配置。

### Changed

- 黑暗传说战败现在保留已击杀怪物的金币、经验和常规掉落，连续战斗停止但不清空收益；未击杀部分不发奖，也不计通关、章节或深渊里程碑。保存失败可重试且不会重复入账；获胜的原版数值和随机消耗保持不变。

### Release

- 已从 main 提交 `1ac185d0709d20947c267f8bbcb239a3bf6497e1` 发布；preview deployment 为 `cece210f-94b4-4f4f-a764-92d49f52ae65`（`https://cece210f.life-vlog-site.pages.dev`），production deployment 为 `7670e0bf-b20a-4132-9677-16fac392b08c`（`https://7670e0bf.life-vlog-site.pages.dev`），Worker 版本为 `cf9615ca-83a7-44cd-866e-95b56367435d`。正式游戏入口仍为 `https://life-vlog-site.pages.dev/monster`。
- 本次游戏脚本为 `monster-BHXircOb.js`（SHA-256 `bb8aa8acdc4351116c2fe8ae99c564ea87315a581d4d036436f718f69840f858`），游戏样式为 `monster-BboOR145.css`（SHA-256 `3ff85e6b62862c810175eca94c3b72f247462f58ae6ebf80aea83a6dc1047b59`）。首页入口 `index-D9iGdFag.js`（SHA-256 `f8019d744acda81d039305d2c8493b0d3d09d3ae05d7fff3aa16de912cd87a81`）及 `sw.js` SHA-256 `a2d9ff79482e1f7e7d00ea9c3d30ed876e600a28040fb057f088b0bced8115fe` 未变，预缓存仍为 40 条。
- 冻结依赖、完整 pnpm test（264 项单元测试，含 47 项游戏测试）、220 个 JS 语法、静态/结构/CSS、资源/构建预算、Chromium 游戏回归、新增 iPhone 13 WebKit 回归、本地发布门禁及 preview/production 的 CORS、Axe、release smoke 全部通过。
- 正式站已另验证当前游戏脚本指纹，并以 `MONSTER_BASE_URL` 运行 WebKit `--iphone13` 全套：390×844、DPR 3、触摸、主屏幕标识、47/34px 安全区和 460px 键盘可见区的确定性模拟均通过；验证顶部 HUD 与返回按钮避让、底部导航、战斗与结算、弹窗、战败收益保留、不计通关、刷新云档及账号隔离。测试使用合成账号、内存 D1 和隔离目录 fixture，不写真实用户存档；不等同于连接真实 iPhone 或运行真实软键盘。
- 本次不改变云存档格式、接口或数据库结构，已有账号进度保留；战败结算为用户明确指定的新规则，获胜仍按原版数值路径执行。

## [2026-11-08] — 黑暗传说全屏原图界面与账号云存档

### Added

- 黑暗传说当前可玩页面改为原图图形界面：手机画布铺满可视区，复用原背景、金色标题、按钮、勇者、装备/背包格、技能图标、章节地图及怪物图；装备详情、技能装配和掉落奖励均保留图形展示及账号云存档。
- 黑暗传说试玩增加全 331 条关卡目录、章节/等级/巅峰解锁、地图难度/波数选择及前台连续战斗；接入技能/Buff、随机遭遇、装备/宝石/神器/巅峰词条、穿戴和原奖励/掉率算式。试炼仅首层，宠物、复活、离线挂机和完整原版表现仍未完成。

### Security

- 黑暗传说改为登录账号独立云存档，各账号从新角色开始，不导入旧设备进度；结算后保存，失败可重试，版本冲突要求重载，账号切换隔离迟到响应。

### Fixed

- 将多页面共用的认证/配置与首页启动依赖合并为 `app-core` 预载资源，避免游戏接入云存档后让登录首页额外增加一次请求；保留原请求数与体积预算。
- 修复手机快捷入口点击误加载日记返回手势模块，导致 WebKit 切页时取消模块下载并报错的问题；鼠标和交互控件不启动返回手势，未开始的手势后续事件不触发懒加载。
- 全屏游戏弹窗内显示保存失败和操作失败提示，主界面保留保存重试，避免错误反馈被顶层对话框遮住。

### Release

- 2026-11-08 发布前核查远程 D1：已有 `user_profiles.secret_default_folder_id` 与 `secret_items.photo_sort_mode`；`monster_saves` 原不存在，已依用户发布/云存档授权显式创建带 user 外键、JSON 检查和 revision 检查的新表，未修改既有业务数据或创建 migration。
- 账号云档与扩展玩法先从 main 提交 `d9c0b611fd3dc8d8d712d1d2ced422e990d3b2ca` 发布；preview deployment 为 `232d1d46-ae85-4796-9794-f8cfbae0f69a`，production deployment 为 `88fef228-a8e2-4b57-a352-4f5c2a7bf5d6`，Worker 版本为 `eab734f4-a020-4e36-899f-4bb04ff08eba`。本次完整统一发布门禁通过。
- 全屏图形版随后从 main 提交 `ebc6a816f3ed5ee5791d1f5b9656deec6c6c41b5` 发布；preview deployment 为 `a61961b8-16f2-4b16-b83c-a56ae9e603e5`（`https://a61961b8.life-vlog-site.pages.dev`），production deployment 为 `e0f4686c-15ca-468d-b631-abfa6851b898`（`https://e0f4686c.life-vlog-site.pages.dev`），Worker 版本为 `6b96b8ca-a3c6-443d-9c1b-bea010073f56`。正式入口 `https://life-vlog-site.pages.dev/monster`，也可从首页快捷滑动条末尾进入。
- 最终入口为 `index-D9iGdFag.js`（SHA-256 `f8019d744acda81d039305d2c8493b0d3d09d3ae05d7fff3aa16de912cd87a81`），样式为 `index-BOxzJ3xB.css`（SHA-256 `d850fc4b9a552ebcea0a6ed2bf21bb4bbc1dda1f267a232b405137c709e9226a`），`sw.js` SHA-256 为 `a2d9ff79482e1f7e7d00ea9c3d30ed876e600a28040fb057f088b0bced8115fe`；Workbox 预缓存 40 条，游戏资源继续按需加载。
- 冻结依赖、完整 pnpm test（260 项单元测试，包含 43 项游戏领域/云档测试）、语法/静态/结构/CSS、资源与构建预算、本地发布门禁及 preview/production 的 CORS、Axe 和确定性 release smoke 全部通过。发布流程模拟测试也通过。
- 预览站另以 Chromium、正式站另以 WebKit 验证实际发布产物：手机全屏与 HUD 位置、图形选关、装备详情、技能装配、弹窗内保存失败提示与重试、连续战斗停止、刷新续玩、切换账号新角色、六个宽度及宿主资源隔离均通过。全部使用隔离合成账号与内存 D1，未写真实用户存档。自动化 WebKit 不代替 iPhone 真机验收；尚非全游戏或原版 100% 一致交付。

## [2026-11-07] — 黑暗传说首关试玩

### Added

- 增加黑暗传说 7.1 的首关迁移试玩，从首页工具区进入独立页面，复用原菜单、主页、战斗和结算资源，可新建角色、自动战斗、获得材料、升级、查看属性及保存重读；6039 个确定性 ARM 规则样本、15 次完整普通战斗和两组基础状态核验已恢复规则。游戏资源按需加载，不进入首页预缓存；地图、技能/Buff/宠物、完整离线和 Android 原存档仍待恢复，尚非完整游戏交付。

### Fixed

- 修复 WebKit 测试环境中日期输入赋值异常导致宿主停在启动屏的问题，改为复用已有日期格式化函数写入标准日期字符串。

### Release

- 已从 `main` 提交 `9e0a740f515b6def0fff46c1adff3a96f2595679` 发布首关试玩到首页快捷滑动条末尾；正式入口为 `https://life-vlog-site.pages.dev`，游戏页为 `/monster`。本次 preview deployment 为 `57f01961-7bc9-4aea-a51c-28f0274bfd5f`（`https://57f01961.life-vlog-site.pages.dev`），production deployment 为 `4151983e-23ef-4a12-9927-8ff4c0362d37`（`https://4151983e.life-vlog-site.pages.dev`），Worker 版本为 `7e98c121-ba49-483d-8c63-bcc3e746ac05`。
- 发布入口为 `index-Db-Cb0iP.js`（SHA-256 `69849068bb12991d5d8a631bafbc2babbc6e8e3fa3649b23cab902078e4764d3`）；`sw.js` SHA-256 为 `d4fa421939a45d010f710988829703839f4e76274b637f1e6a0426f2fac29e19`，Workbox 预缓存为 40 条。冻结依赖、完整 `pnpm test`、本地发布门禁、preview/production 的 CORS、Axe 与确定性 smoke 全部通过。
- 在两个线上 alias 中另以隔离合成账号验证 8 个快捷入口、滑至末尾进入游戏、首胜金币 1117/经验 15/HP 230 和刷新续玩，无脚本错误或游戏资源缺失。仍仅开放首关，完整玩法和 iPhone 真机未验收。

## [2026-11-05] — 启动加载、首次点击与回收站操作

### Fixed

- 今日心情脚本在独立 chunk 中预加载，减少本地初始化前的串行网络等待；启动页在本地界面准备完成后立即淡出，移除首次启动的强制最低等待。
- 启动时由会话同步统一读取日记、收藏、留言和通知，账号同步完成后仅重绘首页，移除重复网络读取。
- 菜谱、周末、心愿和秘藏路由等待异步表单事件绑定完成后再显示，修复慢网络下首次点击添加按钮无响应的问题。
- 菜谱、周末计划和心愿删除统一使用服务端回收站操作，按云端最新记录保存快照并在同一事务中移除原记录。增加确认与请求期间的重复点击保护，失败保留卡片并恢复重试，账号切换后的迟到响应不再改动当前清单。

### Removed

- 删除首页启动时的旧置顶、精选字段探测请求及其接口。
- 删除菜谱和周末计划的客户端分步删除、心愿删除的旧降级路径，以及这三个控制器中不再使用的回收站接线。

### Release

- 从已推送的 `main` 提交 `a43383ad5e5cf6ccc52ecdd72db7cf87f622e2c7` 完成发布。预览部署 `e6309cd8-67c2-44bc-88f5-89d86548b314`（https://e6309cd8.life-vlog-site.pages.dev），正式部署 `f4bb55ad-c348-4b61-b005-ce6e5d6ca380`（https://f4bb55ad.life-vlog-site.pages.dev），Worker 版本 `ea6f09d1-8763-49b4-9f04-1faec49e0ebd`。
- 入口 `index-Dr5OTlm8.js` 的 SHA-256 为 `bf785ac8485afe318d93a71eb12bc2a660d1eb3fa3a4eed039181652ed149fe1`，样式 `index-BbAYK_h-.css` 的 SHA-256 为 `0c3d60fb1709221d4a1df820e4d58daeacc6c3f4685b98a4ea4787abefdd83c3`。`sw.js` 的 SHA-256 为 `cf1a45b3fed85c4e74e921a55cc6f9a5033e1feebd46b7c4d286b2b2c218fb87`，Workbox 预缓存 39 条。
- 发布前预览门禁发现的启动等待、异步表单绑定和首页重复读取问题均已修复；通知回归先等待启动同步完成，再独立验证重复点击。217 项单元测试、完整本地回归、部署流程模拟、本地发布验收及预览和正式站的无障碍与核心流程验收全部通过，沿用原有 2 秒启动和 35 次首页初始请求门槛。Worker CORS 检查通过。

## [2026-11-05] — 清单保存恢复与心愿感想保留

### Fixed

- 心愿和商品保存增加提交锁与表单等待状态，失败保留输入并恢复重试；成功结果合并到当前清单，账号切换后的旧响应不再覆盖新账号状态。
- 心愿改回待实现时保留完成感想；完成保存失败恢复按钮和原文，迟到的保存结果不会关闭后来重新打开的弹窗。修为更新独立于心愿保存结果。
- 菜谱图片链接在保存失败后继续保留，重试仍携带原封面。

### Release

- 从已推送的 `main` 提交 `4b6d40408a5bd96cf3eddf0863efccc7cb760f62` 完成发布。预览部署 `d9736779-d36c-455f-8508-38f1768c1d3a`（https://d9736779.life-vlog-site.pages.dev），正式部署 `3331d1dc-6a75-490c-ae39-ac2a39a14011`（https://3331d1dc.life-vlog-site.pages.dev），Worker 版本 `c035be2d-4f5e-4019-a8a7-45aa7b2c2073`。
- 入口 `index-DueVwdzM.js` 的 SHA-256 为 `efa3890950b98c446b23e30f65f926a35c922453643a540d918145d3416a343f`，样式 `index-BbAYK_h-.css` 的 SHA-256 为 `0c3d60fb1709221d4a1df820e4d58daeacc6c3f4685b98a4ea4787abefdd83c3`。`sw.js` 的 SHA-256 为 `99e206b112c363dea6e96e81f0e7c77df95b51649d9f8131ec6fd817f6096aa0`，Workbox 预缓存 39 条。
- 212 项单元测试、完整本地回归、部署流程模拟、本地发布验收及预览和正式站的无障碍与核心流程验收全部通过。Worker CORS 检查通过。

## [2026-11-05] — 心情快速记录与首页留言同步

### Changed

- 新增心情改为拖到中间松手即保存，点击和键盘选择也直接保存。新增流程移除正文、标签和确认步骤，已有记录仍可从详情编辑。
- 桌面日记留言详情随查看器按需加载，避免增加首页入口体积。

### Fixed

- 手机和桌面回复日记留言后，使用服务器确认的记录立即更新首页卡片和缓存。首页预览按最新在前排列，手机双列优先显示最新回复，发送途中返回首页也能在写入完成后看到回复。

### Removed

- 删除已经脱离自动化验收的旧衣柜静态预览夹具，衣柜继续使用实际页面的浏览器回归。

### Release

- 从已推送的 `main` 提交 `5116274fe040087028041f57665fb049db1a17e1` 完成发布。预览部署 `6ecd9255-f101-4219-b4f9-d21983a04866`（https://6ecd9255.life-vlog-site.pages.dev），正式部署 `26c90c26-2477-4e42-9ba6-8181249091fe`（https://26c90c26.life-vlog-site.pages.dev），Worker 版本 `8dfd31a1-e059-41b5-a848-83835c363644`。
- 入口 `index-DT02xSF-.js` 的 SHA-256 为 `4cd62e99c9440585ce8c5cb8ea01a1b23ec4b3799fcae56a9a96f34169f65def`，样式 `index-BbAYK_h-.css` 的 SHA-256 为 `0c3d60fb1709221d4a1df820e4d58daeacc6c3f4685b98a4ea4787abefdd83c3`。`sw.js` 的 SHA-256 为 `ebd7a71ab812d4c77b292f36a0cc147692055abb13a3c2048fe7a3c6ff01503f`，Workbox 预缓存 39 条。
- 202 项单元测试、完整本地回归、部署流程模拟、本地发布验收及预览和正式站的无障碍与核心流程验收全部通过。Worker CORS 检查通过。

## [2026-11-05] — 页面切换、日记搜索与心情保存

### Fixed

- 心情记录保存时显示明确的等待状态，失败保留原文和未提交标签，可直接重试。仅选心情即可返回重选，焦点回到刚才的选项。
- 日记在精选或收藏范围内搜索无匹配时，提供清空搜索并保留当前筛选。页面快速切换或取消离开时，清理过期的加载状态，避免旧导航卸载仍在使用的心情页面。

### Release

- 从已推送的 `main` 提交 `d2009c1f8110ce22f8b3fd49b247a9c459e44885` 完成发布。预览部署 `145b66f9-45c1-4493-ad91-0ca28f33e2e7`（https://145b66f9.life-vlog-site.pages.dev），正式部署 `84ab2a59-bae1-40de-846e-ff4fec67c5ae`（https://84ab2a59.life-vlog-site.pages.dev），Worker 版本 `ddcb1fdc-4803-4c06-b85d-b45a8ab249d0`。
- 入口 `index-B2kPCl3d.js` 的 SHA-256 为 `0cf2f40ea876cd84eef91796a2636e3a189b56269a30e14c1a6ad25e8d845865`，样式 `index-fB14gOiP.css` 的 SHA-256 为 `0fe297e79b90970231d8c70c9c1fb71169765048e57be5db741aaa3660736cd9`。`sw.js` 的 SHA-256 为 `3b328acc93bdba42248d5c1492f57e0e7197cbc800f3cfc5fd7268a69a2fe8f2`，Workbox 预缓存 37 条。
- 202 项单元测试、完整本地回归、部署流程模拟、本地发布验收及预览和正式站的无障碍与核心流程验收全部通过。Worker CORS 检查通过。

## [2026-11-01] — 心情中央拖动选择与弹层连续操作

### Changed

- 心情选择器支持将图片拖到中央圆形接收区、松手进入记录；进入接收区时显示绿色反馈和清晰的“松开选择”提示，松在外面、手势取消、Escape 或关闭弹层均恢复原位，不会误点或自动保存。保留点击 / 键盘选择，修复全局按钮按压样式导致心情图片跳位的问题，支持浅深色和减少动态效果。

### Fixed

- 修复心情弹层关闭后立即重开时，上一轮异步返回和延迟焦点 / 滚动恢复误关新弹层或抢走焦点的问题；拖动取消后立即恢复原位，连续再次拖动保持图片与指针对齐，普通动效和减少动态效果下行为一致。

### Release

- 从已提交并推送的 `main`（`164b7e579a3c9b82ad544dc14d61b0cc5f7b9a56`）通过统一脚本完成发布。预览 deployment 为 `31e1fd9e-9cb7-4ab3-a7c8-52d466dcae7e`（https://31e1fd9e.life-vlog-site.pages.dev），固定入口 https://codex-preview.life-vlog-site.pages.dev；正式 deployment 为 `cebc8eeb-2258-4608-b9ca-ea06f9a75fc0`（https://cebc8eeb.life-vlog-site.pages.dev），正式入口 https://life-vlog-site.pages.dev；Worker `life-vlog-r2-upload` 版本为 `2213bde7-4867-4cd6-b977-505596f906ae`。本次无数据库结构或业务数据变更。
- 构建入口 `index-D92eLzT3.js`，SHA-256 `d9d3af23d8fcf5ed0012656dc7757958d744a4337b9d50aac4d15c571f31b394`；样式 `index-fB14gOiP.css`，SHA-256 `0fe297e79b90970231d8c70c9c1fb71169765048e57be5db741aaa3660736cd9`；`sw.js` SHA-256 `f0e23aa674eb4e096aa0b50fa0560baeb3d5e6e46dc81cadd13282e6cd650795`；Workbox 预缓存 37 条。
- 锁定依赖安装、完整 `pnpm test`（201 项单元测试、构建预算、桌面 / 手机回归及原生触屏拖动）、本地发布验收和发布流程 fixture 均通过；固定 preview / production 的 Axe critical/serious、确定性 release smoke，以及 Worker 精确 CORS 门禁全部通过。发布记录仅补记文档，不重部署。

## [2026-10-27] — 秘藏排序、搜索、相册管理与批量上传

### Changed

- 秘藏统一“文件夹 → 相册 → 图片”层级，跨相册点心汇总入口改为“已收藏”；卡片与详情共用可见的“更多”菜单，集中移动、置顶、重命名和删除，保留长按 / 右键，支持键盘导航、Escape 和焦点恢复。详情标题精简为返回、名称、添加和更多，标签 / 排序位于图片上方，批量工具仅在选图后出现，桌面使用右侧栏，手机保留双列封面和浅深色。
- 秘藏搜索分别展示命中相册与标签图片，图片标注来源并可直接打开；提供来源相册入口、当前范围摘要、无结果和清除状态，文件夹与已收藏筛选继续约束结果。
- 秘藏上传面板增加旋转指示与活动光带，压缩、传输和限流等待期间持续反馈；百分比只计算已保存图片，单张失败不再造成保存进度虚满。状态更新保留进度节点、展开的错误详情和键盘焦点，减少动态效果模式停用持续动画。
- 2026-10-27 发布前核查目标 D1：`user_profiles.secret_default_folder_id` 等相关字段已存在，`secret_items.photo_sort_mode` 缺失；按发布授权执行单次显式 `ALTER TABLE ... ADD COLUMN`，复查确认非空 TEXT、默认 `time`，并限制为 `time` / `number` / `manual`。未重建表、删除图片或执行数据迁移。

### Fixed

- 修复秘藏数字标签覆盖所有排序、时间排序只反转数组的问题：添加时间、数字编号、手动三种模式独立生效，手动顺序保存后重开保持；新增 `secret_items.photo_sort_mode` schema / Worker / model 契约，无 migration 或兼容层。未记录时间的旧图片明确提示并稳定排序。跨册移动改为先保存目标再移除来源，来源保存失败恢复目标，避免目标失败时原图片丢失。
- 修复秘藏大批量上传缺少进度、触发每分钟 60 次上传限流后短时重试仍失败、单张失败中断整批和追加失败清理已上传照片的问题：限流时按 Retry-After 或一分钟窗口等待后自动继续，并显示等待原因；新建/追加共用每 10 张自动保存的队列，显示处理进度、已保存数量、失败文件及原因，支持只重试未完成项；保留每册 500 张上限，超限明确提示，预览仅创建并释放前 9 张资源。

### Release

- 从已提交并推送的 `main`（`2f1955194cfd8145afb5e83608c8a2ac648fc2fa`）通过统一发布脚本完成预览站、Worker、正式站发布。预览 deployment 为 `3fe055e0-2983-4729-ac03-92f0302a91ca`（https://3fe055e0.life-vlog-site.pages.dev），固定入口为 https://codex-preview.life-vlog-site.pages.dev；正式 deployment 为 `5d4c1d1e-a5c5-42d2-8587-546103220e37`（https://5d4c1d1e.life-vlog-site.pages.dev），正式入口为 https://life-vlog-site.pages.dev。Worker `life-vlog-r2-upload` 版本为 `0d06e17d-abdb-425f-9f02-690aeb5c542a`。
- 构建入口 `index-DObwMMNE.js`，SHA-256 `9db3b1f826c28fa48cedbfcb2adfd42e9b053b9a0ef1e3c123de961c508f3d3a`；样式 `index-cEliT-wQ.css`，SHA-256 `6a207cc70d78af527b2671434faf130c3e67c808f4c65d18daa1235ebc65c922`；`sw.js` SHA-256 `2340394de743c03e15537fac2c5ef9dfbe7420720095f1b6cdc3ed3ccb4f4003`；Workbox 预缓存 37 条。
- `pnpm install --frozen-lockfile`、完整 `pnpm test`（含 200 项单元测试、秘藏与上传浏览器回归、构建预算）、`test:release-local`、发布流程 fixture 均通过；固定 preview 与 production 的 Axe critical/serious、确定性 release smoke，以及 Worker 精确 CORS 门禁全部通过。发布后只补记文档，不重部署。

## [2026-10-01] — 手机日记发布与今日心情缓存

### Changed


- 手机日记添加入口保持在标题行，展开后显示“返回日记”，使用加粗的应用字体；上传表单合并图片与视频选择、隐藏图片链接、将“文字记录”改为“内容”，发布按钮使用绿色实底。
- 保存当天心情后自动关闭编辑器并回到首页今日概览，先写入本地结果再后台同步；应用开屏前恢复缓存的家庭两席与当天心情，随后读取云端更新。

### Fixed

- 去掉手机双列日记封面的按钮边框、内边距与白色留边，使用 cover 适配缩略图；混选媒体时仅同名照片和视频配对为 Live Photo，避免普通图片和视频被误合并。
- 月底趋势浏览器 fixture 改为当月最后四个有效日期，避免 30 天或二月因固定 31 日而丢失记录；画廊滚动验收等待插入测试高度后的布局稳定。

正式站另使用确定性内存 fixture 在 375/390/430/1440px 验证添加入口原位置返回、混选图片与视频预览、手机隐藏链接与独立视频入口、正文文案、字体、发布颜色和双列封面无边框；明暗主题截图复核通过。

### Release

- 从已提交推送的 `main` 提交 `7c75f7df0e12b28383791e069aa172076f691d75` 运行统一发布脚本。preview deployment 为 `2f0eabd6-7522-41aa-bc07-7fcdd79c1242`（`https://2f0eabd6.life-vlog-site.pages.dev`），固定预览为 `https://codex-preview.life-vlog-site.pages.dev`；production deployment 为 `7b093cee-00f1-407c-b89d-da9f4aad366b`（`https://7b093cee.life-vlog-site.pages.dev`），正式入口为 `https://life-vlog-site.pages.dev`。Worker 版本为 `0c6beab2-0940-43ad-8e4e-c86822c477b7`。入口为 `index-B7P-eRuO.js`（SHA-256 `0d5b15e4be28cc88bf556c1eb1fc2cc24207def589a387d07bc2811aac8e95f1`），样式为 `index-CPA89Fqz.css`（SHA-256 `a5404bc7da5b253fb9cb455bec16d7b376b431ffd451a444dcae921dc7c0ca5a`），`sw.js` SHA-256 为 `f11f030ead258bf6d9fa640480e8523e1ddc1d3d185adf3a934881ebf2f5832d`，Workbox 预缓存条目为 37；完整 `pnpm test`、本地 release 验收、发布流程 fixture，以及 preview/production 的 CORS、Axe critical/serious 和确定性 release smoke 均通过。

## [2026-10-01] — 日记分类排版与阅读位置修复

### Fixed

- 修复日记分类弹窗的单选按钮被通用输入框样式拉伸、分类名称竖排和桌面弹窗过宽的问题；保存分类后保留列表筛选、已加载范围和阅读位置，手机日记详情也保留原滚动位置。

### Release

- 从已提交推送的 `main` 提交 `31a8e1f60a3b9b90565f6e176542cf31c63646e6` 运行统一发布脚本。preview deployment 为 `3bc36216-714a-4852-8d89-8f4518c88ac4`（`https://3bc36216.life-vlog-site.pages.dev`），固定预览为 `https://codex-preview.life-vlog-site.pages.dev`；production deployment 为 `fdce245a-a4c6-4446-ac80-92b3c6a54816`（`https://fdce245a.life-vlog-site.pages.dev`），正式入口为 `https://life-vlog-site.pages.dev`。Worker 版本为 `a71fd3d8-32aa-4514-a02e-4d91d4e1e67c`。入口为 `index-Cmy5nKpP.js`（SHA-256 `f27e6ee9e12eec47f69b3cc4b3eb2b2b1ffc73331ef0c8a78bd0530073852e9d`），样式为 `index-CPA89Fqz.css`（SHA-256 `a5404bc7da5b253fb9cb455bec16d7b376b431ffd451a444dcae921dc7c0ca5a`），`sw.js` SHA-256 为 `2dd1880dfb9e71723d9e685ea9dc0efe9a3455934fc9fd4aee532cfcd1e86a7c`，Workbox 预缓存条目为 37；锁定依赖安装、完整本地回归、本地 release 验收、发布流程 fixture，以及 preview/production 的 CORS、Axe critical/serious 和确定性 release smoke 均通过。正式站另用确定性内存 fixture 验证分类排版、连续保存、筛选保留、手机阅读位置、取消与失败重试，全部通过。

## [2026-09-29] — 时计流搜索折叠与添加入口

### Changed


- 时计流搜索改为标题旁图标展开下方输入框，支持自动聚焦、Escape 收起、保留搜索条件及焦点返回；手机添加日记按钮增加主题绿色底色，便于快速定位。搜索展开控制器按首次点击加载，标签筛选保持可见。

### Release

- 从已提交推送的 `main` 提交 `690a9a6fd14b8e17c8202ffeef7061b1c27e7a3e` 使用统一发布脚本上线。preview deployment 为 `fbffc5e8-a503-47f5-9b1c-9cf3b2abcb35`（`https://fbffc5e8.life-vlog-site.pages.dev`），固定预览为 `https://codex-preview.life-vlog-site.pages.dev`；production deployment 为 `94f5523a-79ea-40c0-82ba-5f000fcccd99`（`https://94f5523a.life-vlog-site.pages.dev`），正式入口为 `https://life-vlog-site.pages.dev`。Worker 版本为 `effe2c70-af2f-4a1d-b24c-c972a6527b3e`。
- 入口 `index-BUqIT8Th.js` SHA-256 为 `d6fc6cff222cc76c14e807ab585c233dd85d0808ca84e2137cb45a0de10259e8`；样式 `index-BorI3mHT.css` SHA-256 为 `4d6210b18dd7c019e788d3aec28d648d89b8b036fb50949a2a12f2ce77be00c1`；`sw.js` SHA-256 为 `7b6ab543dcaea0f7f0df0e211bdb5aaf1f1dd54611cf9a97df1761c0c9f34ff9`，Workbox 预缓存条目为 37。入口 JS gzip 125,805 字节、CSS 262,116 字节，既有预算通过。
- 完整 `pnpm test`、本地发布验收、部署流程模拟，以及 preview/production 的 Axe、确定性 release smoke 和 Worker CORS 均通过。375/390/430px 深浅主题与标准／125% 文字下检查默认收起、输入聚焦、键盘展开／Escape、条件保留、无结果清除恢复、添加按钮背景和 44px 命中区；768/1024/1440px 回归及代表性截图复核通过。搜索与分类组合过滤、媒体预览和桌面四列继续通过。

## [2026-09-29] — 纪念册双列与心情滚动修复

### Fixed


- 手机时间纪念册改为双列紧凑卡片；时计流去掉标题下常驻同步小字，缩短标题、搜索与标签间距，操作反馈改用浮动提示。
- 心情日记弹层锁住背景滚动，保留长内容面板滚动和关闭后阅读位置，底部在编辑／删除操作及安全区后结束。

### Release

- 从已提交推送的 `main` 提交 `e3d426bc7afd4133618633f9b4ee521070d54970` 使用统一脚本上线。preview deployment 为 `95e0427c-032a-48f8-ae33-2b6346630347`（`https://95e0427c.life-vlog-site.pages.dev`），固定预览为 `https://codex-preview.life-vlog-site.pages.dev`；production deployment 为 `23806d06-5ab6-4ce7-9264-a8b65887fd5b`（`https://23806d06.life-vlog-site.pages.dev`），正式入口为 `https://life-vlog-site.pages.dev`。Worker 版本为 `aaca425f-3ca0-4649-be65-af2b6881ef03`。
- 入口 `index-B9xBixNm.js` SHA-256 为 `297bb8edf8de4af018c1730816e609471a2352faa2f40201f49a1088cc47cf90`；样式 `index-DIxZbYGN.css` SHA-256 为 `1c1d0635d542cae39c8c4db932e98137ceef684f5ec4de074df6cf7cba18afe0`；`sw.js` SHA-256 为 `8b1fe0a0f3a3a1eaf79123a1a948dfb0ea11a25dbe03149dea95e1e60863232b`，Workbox 预缓存条目为 36。
- 完整 `pnpm test`、本地发布验收、部署流程模拟，以及 preview/production 的 Axe、确定性 release smoke 和 Worker CORS 均通过。375/390/430px 下验收双列纪念册、长名称、深浅主题与 125% 文字；心情长日记可滚动到底，底部操作可编辑保存，继续滚动不带动背景，关闭后恢复原位置。时计流搜索／标签操作、桌面布局回归和代表性截图复核通过。周回顾回归继续校验共享表面样式，允许纪念册采用双列所需的紧凑内边距。

## [2026-09-29] — 手机日记与心愿比例优化

### Changed

- 手机日记首页与心愿页统一收紧视觉比例：页面标题 28px、分区标题 18–20px，辅助文字与操作减轻字重及底色；心愿隐藏装饰序号，保留日期语义色与 44px 操作区。首页今日心情改为紧凑摘要，保留添加心情、详情与心情日历入口，桌面四列和心情侧栏保持原布局。心愿完成弹窗样式归入现有按需加载的心愿样式，保持首页 CSS 预算。

### Release

- 从已提交推送的 `main` 提交 `fc47fdaacabee2c5f9daf158a0f3b1040a29a069` 使用统一发布脚本上线。preview deployment 为 `2c0a080a-2a3b-474f-9a35-c3afcfc8914b`（`https://2c0a080a.life-vlog-site.pages.dev`），固定预览入口为 `https://codex-preview.life-vlog-site.pages.dev`；production deployment 为 `346c1622-efbf-448d-b832-25f7814da26a`（`https://346c1622.life-vlog-site.pages.dev`），正式入口为 `https://life-vlog-site.pages.dev`。Worker 版本为 `0990db67-a5d7-4c26-8d50-b954d5049c8e`。
- 入口 `index-BX-wIzaD.js` SHA-256 为 `663e043ce9f3a9f8142eaf789778f2eeddc8cec1837800f3aff15c1462efaf7b`；样式 `index-G_V-HuZQ.css` SHA-256 为 `a45a4b6831b766f4270a0d9597fc96a6c623dc64295b2c816d73baab9d4124a9`；`sw.js` SHA-256 为 `fcc70b5c4cf7ce6972d39d919ae0ce31e282ca144ccab8e672f3e9f283a20499`，Workbox 预缓存条目为 36。首页 CSS 为 261,534 字节，gzip 45,777 字节，既有预算通过。
- `pnpm test`、本地 Axe 与确定性 release smoke、发布流程模拟、固定 preview/production Axe 与确定性 smoke、Worker/production CORS 均通过。实际应用以内存 API fixture 验收 375/390/430px 两种主题、标准／125% 文字，以及 768/1024/1440px 回归；心情添加与日历、筛选、添加、完成弹窗、键盘菜单与焦点恢复、44px 命中区、输入字号和横向溢出检查通过。代表性截图复核通过，桌面四列及心情侧栏未改版。
- Figma 现有文件读取成功，创建本轮设计节点时因 Starter MCP 额度限制未完成；代码实现和运行验收不依赖未生成的稿件，设计规范与该限制已同步。

## [2026-09-29] — 清单主题与心愿布局修复

### Fixed

- 心愿与周末页面遵循当前浅色/深色设置，修复登录卡片标题对比度；手机心愿将添加与状态筛选并排，桌面清单恢复 960px 阅读宽度。浅色日期使用较深的蓝色、暖橙色与绿色，保留日期语义区分。
- 心愿卡片用蓝色、暖橙色和绿色分别区分加入、计划和完成日期；修复缺失日期显示为 1970 年及计划日期在负时区偏移一天的问题。

### Release

- 从已提交推送的 `main` 提交 `864fd0a82c0683a09e08bc6e7125e43a57ba2e27` 使用统一发布脚本上线。preview deployment 为 `a508e449-3ea5-4dc3-a186-4dfd82de389e`（`https://a508e449.life-vlog-site.pages.dev`），固定预览入口为 `https://codex-preview.life-vlog-site.pages.dev`；production deployment 为 `a10c4943-d987-4378-afc6-e89341dc4267`（`https://a10c4943.life-vlog-site.pages.dev`），正式入口为 `https://life-vlog-site.pages.dev`。Worker 版本为 `a83214e9-f82c-49cd-b8cf-83cb52497a8c`。
- 入口 `index-DhcaQzAd.js` SHA-256 为 `5ce53dbcae21f06426578247aeddeae924eb1fdf714eeb3a77f1ba9bd5f63775`；样式 `index-D2ZE7zJE.css` SHA-256 为 `325ad540062b888b3e34b7cf72c40b99a52a3c8ad6695f557f166dcfe1042835`；`sw.js` SHA-256 为 `2170827032824802e7ce565e9ad3d5d1c4bb79e673b911a3ed2e6633ddf219c2`，Workbox 预缓存条目为 36。
- `pnpm install --frozen-lockfile`、`pnpm test`、`pnpm run test:release-local`、`pnpm run test:deployment`、固定 preview 与 production 的 Axe 和确定性 release smoke、Worker/production CORS 均通过；实际应用使用内存 API fixture 在 390×844 与 1440×900 检查浅色/深色、登录/未登录、标题和日期对比度、44px 触控、表单展开、状态筛选及横向溢出，截图复核通过。原有日期缺失及负时区回归一并保留。

## [2026-09-27] — 手机日记宫格与布局选择

### Added

- 手机日记可选单列宫格或双列封面：单列最多预览六张并以“+N”进入完整相册，双列只挂载封面并显示总张数；图片查看保留原始索引，桌面继续使用原有横向轨道。偏好按账号保存在当前设备，不跨设备同步。

### Documentation

- 完成手机日记宫格与单／双列选择实施规划，并记录实际布局规则、账号偏好范围、设计规范和浏览器验收方式。

### Release

- 从已推送的 `main` 提交 `95cdc355d825a688b6159e8a11cc46dca06ef259` 发布。固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`，preview deployment 为 `319622c6-10dc-4e1e-a8d0-c359555edd5b`（`https://319622c6.life-vlog-site.pages.dev`）；正式入口为 `https://life-vlog-site.pages.dev`，production deployment 为 `ecd619ce-61dd-4fa7-b48e-1ce700ca66a2`（`https://ecd619ce.life-vlog-site.pages.dev`）。Worker `life-vlog-r2-upload` 版本为 `96aa3dbd-042f-487b-9d09-6099dae1b86a`；入口 `index-DSU_joiV.js` SHA-256 为 `259dcae6b34821a1e1cddf7c73ba74bfae3d4e6caeec9be612b5021adba63261`，样式 `index-D2ZE7zJE.css` SHA-256 为 `325ad540062b888b3e34b7cf72c40b99a52a3c8ad6695f557f166dcfe1042835`，`sw.js` SHA-256 为 `8e029ad25daeb6a310a67499aca0121ec6797349bd78fee25c2784a33b7e936c`，Workbox 预缓存 36 项。`pnpm install --frozen-lockfile`、`pnpm test`、`test:release-local`、`test:deployment`、preview/production Worker CORS、Axe critical/serious 和确定性 release smoke 均通过。

## [2026-09-25] — 手机端修复与生产发布

### Fixed

- 修复从顶部修为入口直接打开成长等级时缺少导航样式的问题；日记回复改为固定单层缩进和细连接线，避免与主留言同宽的大面积填色卡片。
- 修复手机端成长等级弹窗内容被裁切、导航入口隐藏及触控区域偏小；日记发布区分图片与视频入口，把清空草稿移至文字框右上角；心情编辑可直接更换心情图片并保留草稿；心愿日期与备注分行展示；日记回复增加明确的回复标识与背景层次。

### Release

- 从已推送的 `main` 提交 `330b35d163d21f8060d1437a111ec7a41d46c616` 发布修为弹窗与日记回复修复。固定预览入口为 `https://codex-preview.life-vlog-site.pages.dev`，预览 deployment 为 `92625638-8cb9-4004-ab35-9617c27ad9ad`（`https://92625638.life-vlog-site.pages.dev`）；正式入口为 `https://life-vlog-site.pages.dev`，生产 deployment 为 `d04c568f-0551-44e2-9128-a31340a3e89c`（`https://d04c568f.life-vlog-site.pages.dev`）。Worker `life-vlog-r2-upload` 版本为 `8afad61e-5b33-4960-91d1-e49782dacc0e`；入口 `index-BM_vfIyt.js` SHA-256 为 `89e23eb4ce2485a0e153c9d8e233f417ccb693277507823ea8a38ee4db917bfb`，样式 `index-DAmryeRS.css` SHA-256 为 `264744711f98f610d8e35cfc3c33bcaeb3e441c035684a293b4f7ce88335ba09`，`sw.js` SHA-256 为 `61c93948bcd67f26dfbee017bd3b62314bc4ce3b19b9fb4e0dc15954f4c3c483`，Workbox 预缓存 36 项。完整本地测试、部署模拟、预览与正式站的 Worker CORS、Axe critical/serious 和确定性 release smoke 均通过。
- 从已推送的 `main` 提交 `c567aa078dabab3612ee0f4dd5678a41626c7b3e` 发布。固定预览入口为 `https://codex-preview.life-vlog-site.pages.dev`，预览 deployment 为 `6682f487-1cec-4866-8b9e-d6eed5f00ab9`（`https://6682f487.life-vlog-site.pages.dev`）；正式入口为 `https://life-vlog-site.pages.dev`，生产 deployment 为 `8c2ae706-d9d1-4557-a869-4c0ae08765d0`（`https://8c2ae706.life-vlog-site.pages.dev`）。Worker `life-vlog-r2-upload` 版本为 `c3026bf1-12c7-4937-b614-eafd0f4cf94d`；入口 `index-V4CShluQ.js` SHA-256 为 `60c40b1ae5ad208875d5147bf445a31dda4d4a00a3e297447f0ca918494dc797`，样式 `index-BaSSJW5D.css` SHA-256 为 `a7a4443e06c8ce2dabe2b2d96cfaa986d073cc837e4a012f761de7b00ce2636d`，`sw.js` SHA-256 为 `7f8790d72cd28b1a21201363e980a97c2657cdd1eed8ec573c744b681bf6bce1`，Workbox 预缓存 35 项。锁定依赖安装、完整本地测试、本地 release、部署模拟、预览和正式站的 Worker CORS、Axe critical/serious 与确定性 release smoke 均通过。

## [2026-09-18] — 生产发布

### Release

- 已从 `main` 提交 `160ea320a1669dfbb7420549b89c8b794c30eb74` 发布到 Cloudflare Pages；固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`，本次 preview deployment 为 `d5a06eb2-32df-4ccb-bd7a-eb5d60628b21`（`https://d5a06eb2.life-vlog-site.pages.dev`）；正式入口为 `https://life-vlog-site.pages.dev`，production deployment 为 `327a788c-abf4-43c9-ab94-4aabbcdfd218`（`https://327a788c.life-vlog-site.pages.dev`）。Worker `life-vlog-r2-upload` 版本为 `2065860a-019d-49a8-ad73-e4e8de4bac11`；入口为 `index-BdvawWrV.js`（SHA-256 `134c429b9f02718d50248ffbba25c5a8da55b45f6b3d1244b709666083066c97`），样式为 `index-BcZ0og1g.css`（SHA-256 `03839790b60618377736ac3588ab355e46c9abdef0052474fda212b0544de45e`），`sw.js` SHA-256 为 `ae5e9e27e4d6447dcaa1e22fd9c3e6b5bb7c6e6e8cb875927de6eaeba2864cd7`，Workbox 预缓存条目为 33；`pnpm install --frozen-lockfile`、`pnpm test`、`pnpm run test:release-local`、`pnpm run test:deployment`，以及 preview/production 的 Worker CORS、Axe critical/serious 和确定性 release smoke 均通过，固定 alias 与两个不可变 deployment 的线上入口资源哈希均与本地构建一致。

## [2026-09-12] — 项目加固与生产发布

### Release

- 已从 `main` 提交 `8945fbbee878300123963d643c72d0cb189b5357` 发布到 Cloudflare Pages 正式站；正式入口为 `https://life-vlog-site.pages.dev`，生产 deployment 为 `37c7589f`（`https://37c7589f.life-vlog-site.pages.dev`），固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`。Worker `life-vlog-r2-upload` 版本为 `cfa822fa-f472-4d3f-9c09-b5532dfba9e5`；入口为 `index-Dj4W9B4v.js`（SHA-256 `656c78d6acf5265cee9482e7445f9fbbb05d0b2a58b217e8e088b05b8edc526f`），样式为 `index-lkdtTyVd.css`（SHA-256 `0b8a252395adab07b41c46ea5d6d252d16f231dd3b9c42579af00c08c101c2da`），`sw.js` SHA-256 为 `c25960e705c46304fe5a33880c9da31c1399e4524ae3b436e146455d1d5db201`，Workbox 预缓存条目为 32；本地完整测试、preview 与 production 的 Worker CORS、Axe critical/serious 和确定性 release smoke 均通过。
- 发布前只读核查确认目标 D1 已存在 `user_profiles.secret_default_folder_id`，未执行远程 DDL；本次发布未创建额外云资源。

### Security

- 通用表写入现在严格区分 `insert` / `upsert`，固定冲突目标并保持归属不可变；最终 conflict update 也受写作用域守卫保护，canonical reread 不会回传竞态中出现的私有记录；未知筛选字段、空 `in` 和跨家庭/私有记录写入不会再误改或误删数据。Worker 异步异常统一返回安全的 500 JSON 与精确 CORS。

### Fixed

- 在线退出登录会撤销当前服务器 session，并在本地清理完成后准确反馈服务器撤销、网络失败和本地清理失败；重复点击及迟到请求不会恢复旧账号。
- 重复收藏现在经由 Worker 幂等 upsert，真实 repository/client/SQLite 链路只保留一条收藏和一条通知；登录或注册时 IndexedDB 备份失败不会再返回无事件的假失败，而会保持在线 session 一致并明确提示备份状态。
- 手机首页冷启动将原本每次都会加载的日记样式纳入首屏入口和预缓存，初始化本地会话时不再重复触发初始路由；gallery 首页路由先就绪再撤屏，其他深链继续保持非阻塞开屏，远端同步不阻塞首页。Service Worker 导航改为带 `no-store` 的网络优先并回退到安装时的应用壳，断网重载和断网深链仍可直接显示缓存首页。
- 家庭成员信息晚到时保留同账号仍有效的今日心情缓存，过滤离开的成员；切换账号或日期仍清空旧数据并重验。
- 修复心情日记页面和首页今日心情重复等待云端、同一日期并发重复请求的问题；新鲜缓存现在可直接进入页面，过期缓存后台同步，账号切换时旧请求不会污染当前状态。
- 心情提醒改为日本时间每天 18:00，仅提醒当天尚未记录的用户；按 cron 分流提醒和凌晨 03:20 备份，修复备份同时触发提醒的问题。
- 手机日记页下拉刷新扩展到主内容区，增加随手势旋转、松开刷新、成功/失败反馈及 reduced-motion 支持；修复取消/横滑/多指后指示器残留和重复刷新。

### Changed

- 客户端移除旧的 `onConflict` 请求字段，心情日记与收藏由 Worker 固定冲突契约处理；已打开的旧页面在更新后需要刷新。
- 发布流程改为 preview 上传、alias/Axe/release smoke 全部通过后才部署 Worker/CORS，再复用同一构建发布 production Pages；Wrangler 固定为 `4.131.0`。
- 衣柜按 domain/view/controller 拆分，保持原有 CSS、字段、筛选和图片流程；Worker 通用表逻辑也拆到独立配置、查询和 API 模块。
- 心情罐下方的成员统计改为每位成员独立占一行；精简发布日记表单，移除上传说明文字。
- 简化发布规则和入口：脚本强制检查干净且已推送的 `main`，复用完整测试的一次构建，自动运行本地预览验收并关闭服务，固定先预览后正式发布；上传前检查源码与完整构建未变，移除自定义预览分支及 dirty 上传标记。

### Removed

- 删除 `modules/cloudflare-client.js` 中无调用的旧 `storage.from().upload/remove` API，以及旧的 `modules/wardrobe.js` 兼容入口。

### Documentation

- 精简 `AGENTS.md` 的重复文档流程，统一由 `docs/README.md` 和 `docs/CHANGE_WORKFLOW.md` 负责路由与记录；发布历史和已完成移动端专项已归档至 `docs/history/`。
- `user_profiles.secret_default_folder_id` 已纳入当前 schema；发布前只读核查确认目标 D1 已有该列，未执行远程 DDL；结构差异仍需在发布前核查后按授权显式处理。
- 固定 `main` 为默认开发及正式发布来源，明确干净源码与远程同步检查、同一构建先预览验收再正式发布，以及临时分支/工作树收尾规则；纯文档更新不触发网站重部署。

## [2026-09-07] — 现有 UI 基准同步

### Documentation

- 明确取消蓝月 / P3R 改版方向，建立 `DESIGN.md` 作为现有 UI 的开发入口；保留当前浅色/深色绿色系风格、布局和黑猫原图及 Logo，按改动风险验收，不改变页面实现。

- 已推送并将 `4337cb8` 发布到正式站，生产 deployment 为 `bf7ae9ea`，Worker 版本为 `2bda3a30-a74c-4681-bb9b-662adf65e006`。发布前确认入口 JS、CSS、SW 与原正式站哈希一致；完整本地回归、本地及 preview/production 的 Axe 和确定性 fixture release smoke、线上 CORS 均通过，发布后 44 个构建文件与正式站逐一核对一致。

## [2026-09-07]

### Changed

- 发布桌面端日记流四列瀑布流到 Cloudflare Pages 正式站：桌面端改为四列瀑布流，保留 920px 以下和移动端现有两列/单列设置、卡片操作与无横向溢出约束；正式入口为 `https://life-vlog-site.pages.dev`，固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`，生产 deployment 为 `b6b217c8`，preview 与 production 均通过线上 CORS、Axe critical/serious 和确定性 fixture release smoke。
- 发布脚本的 Pages alias 就绪探测改用根入口的一次性 cache-busting 查询参数，随本次 preview/production 发布生效，避免边缘缓存旧入口导致误判发布失败。

## [2026-09-06]

### Changed

- 发布超宽桌面今日概览右侧心情栏调整与本地 Vite 预览登录 CORS 修复到 Cloudflare Pages 正式站：今日心情面板位于本月心情日历上方，两个面板共享右侧栏且不撑高中央内容流；正式站和固定 preview 均允许精确的本地开发端口 origin。正式入口为 `https://life-vlog-site.pages.dev`，固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`，本次 deployment 为 `67b58c3a`，Worker 版本为 `f8bf0660-c73a-4f41-93a1-1ca0c7b2ccf2`，入口为 `index-CWMxKTEB.js`（SHA-256 `9143ca7e133b2638c6c17603c33d640b349ded0cf82c92208eeb570fac7d9bbb`），样式为 `index-yUlLRiav.css`（SHA-256 `138b0780362b4c1a26b37dcea8156465c882ce26c69edc4728b2734d90c2da5b`），`sw.js` SHA-256 为 `0b8b0926f1d3f63dc0563ff1c8aff634eeb8f13eca6d08dcf427d657cf8a2d83`，Workbox 预缓存条目为 44；preview 与 production 均通过 CORS、Axe 和确定性 release smoke，线上 HTML/CSS 已核对包含右侧栏规则。

### Fixed

- 发布超宽屏今日概览中央空白修复到 Cloudflare Pages 正式站：左右心情面板继续占用页面两侧栏，但改由标题后的零高度锚点独立定位，不再撑高中央内容流；快捷操作和后续日记内容现在紧接标题自然上移，并新增 2048px/3750px 防回归断言。正式入口为 `https://life-vlog-site.pages.dev`，固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`，生产 deployment 为 `0e97fd9f`，Worker 版本为 `e2b8bd35-4e02-449e-9338-e0e9bb8ca0fd`，入口为 `index-BHYBSckO.js`（SHA-256 `a05cdb923264ebc3056065257e5729a699aa2393f03f43694f2640b9cdf724b0`），样式为 `index-v6wSNZnO.css`（SHA-256 `9b5f93649654dc0e4304542f9b9230a1b2382ff92788cffefb102f8c8eb0f8c5`），`sw.js` SHA-256 为 `e495a075899564ebc81f57e33fc9204d9c8c64d16459da9a6d50aa855920a735`，Workbox 预缓存条目为 44；preview 与 production 均通过 CORS、Axe 和确定性 release smoke，线上样式已核对包含超宽侧栏脱离中央流规则。

## [2026-09-05]

### Added

- 为家庭通知增加心愿、购物车商品和晚间心情提醒：成员首次新增心愿或购物车商品时通知其他家庭成员；每天东京时间 20:00 为尚未记录当日心情的成员创建一次站内提醒，并向已订阅设备发送 Push，通知点击可进入对应功能。

### Changed

- 发布宽屏今日概览三列侧栏布局修复到 Cloudflare Pages 正式站：今日双人心情框进入页面最左侧空白栏，本月心情日历进入页面最右侧空白栏，标题与快捷操作保持在中央内容列；普通桌面、手机端和短横屏布局保持不变。正式入口为 `https://life-vlog-site.pages.dev`，固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`，生产 deployment 为 `14c27dea`，Worker 版本为 `2d0d2d96-731f-46d5-acf4-2e61e38306cf`，入口为 `index-DeirAxi3.js`（SHA-256 `0cd682f78dcefc0520ea27544a824e48b3cf4b0a10bd3670aca4fa31d3481065`），样式为 `index-Bc2Elofg.css`（SHA-256 `142b4b3135a3661c1dc0d27afc0dd5ccc562fb784caf6ece437a3d3edd367367`），`sw.js` SHA-256 为 `7635cd00bb98643840f97666cafbc57dbe64cb621b766cefda93adb7899d1889`，Workbox 预缓存条目为 44；preview 与 production 均通过 CORS、Axe 和确定性 release smoke，线上样式已核对包含宽屏侧栏规则。

- 发布桌面今日概览双面板左右锚定修复到 Cloudflare Pages 正式站；左侧双人心情面板与右侧本月心情日历已贴齐页面内容左右边缘，手机端和短横屏布局保持不变。正式入口为 `https://life-vlog-site.pages.dev`，固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`，生产 deployment 为 `20907bce`，Worker 版本为 `553804f0-1258-4372-8c13-9e07d58a0a35`，入口为 `index-DuUqADBh.js`（SHA-256 `7b8facfc1ac69873f1fb7791abf2973f322b1d3af5d1092b1473d7755b72e5ad`），样式为 `index-BvYdj0PR.css`（SHA-256 `ddcc64f4e33ace675865d8c2a2f676d5d8d7f33f80fb05807b2fd79aa443f08e`），`sw.js` SHA-256 为 `9b65a00a5c2adc129fb3c6f59f24f46c9eae8a7af3d6869161279dec9d30f568`，Workbox 预缓存条目为 44；preview 与 production 均通过 CORS、Axe 和确定性 release smoke。

- 发布桌面今日概览紧凑双人心情面板与本月心情日历缩略网格修复到 Cloudflare Pages 正式站；正式入口为 `https://life-vlog-site.pages.dev`，固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`，生产 deployment 为 `3d738108`，Worker 版本为 `ff9e6c3d-92b6-44b7-a773-f890b0e7030f`，入口为 `index-N8PJp_d0.js`（SHA-256 `9d6a6488e5609ebe11757ea6a62ffe39111eec3e5ca2e1c058b53c2951a02096`），样式为 `index-DUrkK025.css`（SHA-256 `d95a60e673390159153528e13aa46b43223cf954d119a3a1bd87ceefd28496b9`），`sw.js` SHA-256 为 `19565d43836fa3047a78d67123fbd16cdf72f081cc82ee277ae44f33b276114c`，Workbox 预缓存条目为 44；preview 与 production 均通过 CORS、Axe 和确定性 release smoke。

- 发布桌面今日概览窄左栏上下排列双人心情卡、加宽右侧本月心情日历，以及今日心情按用户/自然日缓存优先与后台同步修复到 Cloudflare Pages 正式站；正式入口为 `https://life-vlog-site.pages.dev`，固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`，生产 deployment 为 `a09f2f6b`，Worker 版本为 `977cac93-2e32-4b38-951d-103b48da1ccd`，入口为 `index-DFqa2MKZ.js`（SHA-256 `1dcca6845dd8ee0796529a4fd8a2e3639d0fd8bfa19045c4124d66467fb3dc12`），样式为 `index-zpoFI0-H.css`（SHA-256 `84a2e26f3ee472600c3f673b24a6fd52d6537c35bbc9e7e059ba57954adfd1b6`），`sw.js` SHA-256 为 `f8d15466305809fbb5886be75be972d67e3e7e1e651d4a9180f4428d79c0333c`，Workbox 预缓存条目为 44；preview 与 production 均通过 CORS、Axe 和确定性 release smoke，线上资源已核对更新。

- 发布桌面今日概览左右外框等高对齐修复到 Cloudflare Pages 正式站；正式入口为 `https://life-vlog-site.pages.dev`，固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`，生产 deployment 为 `cac2cf7c`，Worker 版本为 `27584fe0-bafd-4b0c-b05c-3aa963bce1d7`，入口为 `index-BXSX6g5z.js`（SHA-256 `89cd5a512d31ad394d82c8791468ddc4aaeb1884fe82bf9834c2b7acf58220be`），样式为 `index-BpteYBCl.css`（SHA-256 `61ab124251db0c08b5bfdca469d5a125345e0e9749b845f1a62a97ed9aae0361`），`sw.js` SHA-256 为 `c686829874ec4f19d644fa5d7988662a308522ff79c6b67cceabe12da01ae682`，Workbox 预缓存条目为 44；preview 与 production 均通过 CORS、Axe 和确定性 release smoke，正式资源已核对包含等高对齐规则。

- 发布桌面心情卡填充左右对齐面板修复到 Cloudflare Pages 正式站；正式入口为 `https://life-vlog-site.pages.dev`，固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`，生产 deployment 为 `47ce8ab0`，Worker 版本为 `60f4ebcd-bcfc-4022-8f30-ae626ccb12ec`，入口为 `index-Cws5J7YD.js`（SHA-256 `5b8a87ac6a8c2ec15171367a73767e5679035b574195d73be5cd72e0b8a4d07b`），样式为 `index-BqnbwVQF.css`（SHA-256 `2d2a5965a651b412a9c27818d4b169f15038cfc84ec6be8684a407dcb97c053e`），`sw.js` SHA-256 为 `6f81dbe113a37e380506ad9e07615bd336ed5ff0d8fd0367fb52c4a365f9123d`，Workbox 预缓存条目为 44；preview 与 production 均通过 CORS、Axe 和确定性 release smoke，线上资源已核对包含桌面填充与短横屏回退规则。

- 发布新版设置中心恢复与缓存设置装配修复到 Cloudflare Pages 正式站；正式入口为 `https://life-vlog-site.pages.dev`，固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`，生产 deployment 为 `f123ddd7`，Worker 版本为 `e0bd6723-e5cd-4aaf-b9de-a0055d12feb9`，入口为 `index-vvlJN4L3.js`（SHA-256 `6338930fd1b98730e0c8e312191090cd140840804e08657d747eb4cebbbbef2b`），样式为 `index-B5TqmHVV.css`（SHA-256 `3c9d620479979496f335808019b52da2a70fa25c61ea0a97c4cef051a0b23bcf`），`sw.js` SHA-256 为 `fcda7a434716379a039f9a4d669572bab4cdfab56823366195c03d46eaf6010f`，Workbox 预缓存条目为 44；preview 与 production 均通过 CORS、Axe 和确定性 release smoke。
- 发布家庭新增通知、20:00 心情提醒和桌面今日概览双面板到 Cloudflare Pages 正式站；正式入口为 `https://life-vlog-site.pages.dev`，固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`，生产 deployment 为 `7bb8cafd`，Worker 版本为 `439082fc-aa0f-4104-987e-dfee58c4f2b7`，入口为 `index-knLnUjJl.js`（SHA-256 `d5a75a7ecc198b8d8b08ed14ab43170f9bc01359ec206a8f249c5b7c1430370e`），样式为 `index-aaA-yE7I.css`（SHA-256 `8c445aa971cfeb7fea782aa6839b4b48afae8d31ca6cea8c41b87713e1227ecb`），`sw.js` SHA-256 为 `c8cd1f1799e7fb512bac6cd3cda32c101d38fb3b8a643ddbc65d24daf5dc6d19`，Workbox 预缓存条目为 45；preview 与 production 均通过 CORS、Axe 和确定性 release smoke。
- 电脑端今日概览改为左侧双成员心情面板、右侧本月心情罐缩略图；保留手机端紧凑双席布局并隐藏额外缩略面板。

### Fixed

- 修复新增心愿/购物车商品没有通知其他家庭成员的问题，并增加晚间提醒的东京时区计算和按天幂等去重。
- 修复桌面今日概览左侧面板被右侧月度内容撑出大块空白、心情素材过大的问题，并将右侧月度预览改为日历式心情缩略展示。

- 修复首页每次打开都等待今日心情云端请求、对方心情素材使用懒加载导致首屏延迟的问题；现在优先展示按用户/自然日隔离的最近缓存，月度缓存可作为回退，并在后台同步云端 canonical 数据，暂时同步失败时保留可用的缓存结果。

- 修复新版设置中心恢复后缓存设置依赖未完整装配的问题，恢复设置弹窗打开、缓存容量摘要和自动缓存即时状态更新；同时清除重复的移动端日记 CSS 规则。

## [2026-09-04]

### Changed

- 发布设置页 Push 请求注入修复到 Cloudflare Pages 正式站；正式入口为 `https://life-vlog-site.pages.dev`，固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`，生产 deployment 为 `f309acad`，Worker 版本为 `3acff541-92a2-435f-9443-023731e9b659`，入口为 `index-CM8v_eRU.js`（SHA-256 `7f71b211b469e05b9d6b4f65c98a4cfcd84d8c6e288a0d10b42c60524798387f`），样式为 `index-B5TqmHVV.css`（SHA-256 `3c9d620479979496f335808019b52da2a70fa25c61ea0a97c4cef051a0b23bcf`），`sw.js` SHA-256 为 `5dff96f978e533f47db4416383f859e0878653844991326a8523e9878d2fe370`，Workbox 预缓存条目为 45；preview 与 production 均通过 CORS、Axe 和确定性 release smoke。

### Fixed

- 修复设置页“开启通知”未从 Cloudflare backend 注入请求函数的问题，避免点击后显示 `t is not a function`，并恢复推送公钥读取与设备订阅注册。

## [Unreleased]

### Added

- 新增 `comment-thread-domain.js` 扁平留言线程模型，移动日记详情与桌面照片详情共用同一套稳定排序、回复目标和孤儿/循环保护规则。
- 新增 `mood-jar-physics.js` 确定性心情瓶粒子求解器，覆盖瓶口出生、曲面瓶壁、椭圆瓶底、表情碰撞、摩擦、轻微回弹和休眠。
- 纳入用户提供的圆肚玻璃罐透明参考图：源文件保存在 `assets-source/mood-jar.png`，构建时生成 720×960 的 `mood-jar.webp`。
- 为心情罐增加贴近罐体的月份前后翻页控件，并与月历月份状态保持同步。
- 纳入 `files.zip` 提供的统一 120×120 青绿色/金色 SVG 图标集，替换生活小工具栏现有的内联 SVG 与旧位图图标；现有七个入口保持原有排序、文案和交互，图标资源随 Workbox 预缓存。

### Changed

- 发布移除家庭足迹功能到 Cloudflare Pages 正式站；正式入口为 `https://life-vlog-site.pages.dev`，固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`，本次部署入口为 `index-DY_ZGYel.js`，样式为 `index-D7uLlt8v.css`，`sw.js` SHA-256 为 `abf82d336fab0fb623add63e0a3d61ed681788ec1f2aabdc04a81360144a8e38`，Workbox 预缓存条目为 45，Worker 版本为 `be0fcbae-8d50-4018-8792-9849fd3fd8a9`；preview 与 production 均通过 CORS、Axe 和确定性 release smoke。
- 发布本次圆肚玻璃罐替换到 Cloudflare Pages 正式站；源提交为 `e1bd56a`，正式入口为 `https://life-vlog-site.pages.dev`，固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`，Worker 版本为 `ef7250bf-2c8f-423e-b9e2-2c8348e57a60`，入口为 `index-B3GpTHDP.js`，`sw.js` SHA-256 为 `32f0bdb2a986d90584fffc0c51239cfbdceef28d5585f89ac122a96c6c06e2d9`；preview 与 production 均通过 CORS、Axe 和确定性 release smoke。
- 发布生活小工具统一 SVG 图标替换到 Cloudflare Pages 正式站；正式入口为 `https://life-vlog-site.pages.dev`，固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`，Worker 版本为 `84315072-813a-41fd-bc15-d07db64945fa`，入口为 `index-4DuDc_aD.js`，`sw.js` SHA-256 为 `54c620c733199e665d2c2b765f81eb847a460c0d8b3df871b6ca6cf19d1e6839`，Workbox 预缓存条目为 46；preview 与 production 均通过 CORS、Axe 和确定性 release smoke。
- 将心情瓶替换为用户提供的 `360×480`（3:4）圆肚玻璃罐构图；表情按确定性物理模拟慢速分批进入，整只瓶子改为可点击/键盘重播的原生按钮，单一 `requestAnimationFrame` 生命周期负责播放、取消、月份切换和离开路由清理。
- 将桌面照片详情与移动日记详情改为同级评论行；回复关系保留在共享模型和回复目标文案中，不再通过嵌套 DOM 或累计缩进挤压正文。
- 将移动日记详情专属布局覆盖到 `920px` 以内，兼容 `844×390` 短横屏；评论正文保持 `16px` 起步、长 URL 使用 `overflow-wrap:anywhere`，操作按钮保持至少 `44×44px`。
- 将趋势图改为手机/桌面动态坐标；少量月底记录按真实有记录日期等距展开，保留真实点、缺口说明和单一键盘命中路径。
- 收紧桌面与手机端今日概览到双席心情卡片的间距；成功态折叠空状态行，避免手机端保留无内容的垂直空白。
- 心情罐在数据完成渲染后重新读取当前布局，进入视口焦点带即可自动播放，不再要求额外点击；月份切换会保持当前月历/心情罐模块的视口位置，手动点击和 reduced-motion 行为保持不变。
- 顶部分页最多启用 5 个入口；手机端五项在导航行内完整显示，日记筛选标签改为单行横向触摸滚动，并收紧今日概览与时计流之间的间距。
- 将入口 JS gzip 预算从 120 KiB 调整为 121 KiB，以容纳设置弹窗顶层反馈逻辑；其余构建和资源门禁保持不变。
- 认证首页请求预算调整为 36 次，以覆盖工具栏统一 SVG 图标的静态资源请求；八个图标同时纳入构建产物和 Workbox 预缓存合同。
- 手机端生活小工具栏首屏改为三张完整等宽卡片，默认顺序为时间纪念册、本周回顾、留言；其余入口继续保留在横向触摸轨道中，桌面端仍保留七个入口，首屏不露出半张卡片。
- 本周回顾弹窗复用时间纪念册的外框、标题栏、关闭按钮、分区间距和卡片视觉；摘要与统计卡统一使用语义边框、8px 圆角和 surface 背景，移除破坏层级的反色大块。
- 将留言从独立 `thanks` 路由收回应用壳，工具栏、可选顶部分页、通知和 Push 跳转统一打开复用时间纪念册外框的留言 dialog；发布、颜色、编辑、删除和列表能力保持不变，关闭后恢复触发入口焦点。
- 发布留言统一 dialog 与心情罐等待态修复到 Cloudflare Pages 正式站；正式入口为 `https://life-vlog-site.pages.dev`，固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`，生产 deployment 为 `86245caf`，Worker 版本为 `546766a2-7ea6-4971-968d-0625b507ed9a`，入口为 `index-CtGR0UKi.js`（SHA-256 `7d9c02d85fc89d8eaad6a5e084ef0c53268959564d96f8365ab4f1ba71a93b0a`），样式为 `index-B5TqmHVV.css`（SHA-256 `3c9d620479979496f335808019b52da2a70fa25c61ea0a97c4cef051a0b23bcf`），`sw.js` SHA-256 为 `9a4050ef88ed158fbe5b708c461077d63111122fe0ff431f60e904129c8cdcd0`，Workbox 预缓存条目为 45；preview 与 production 均通过 CORS、Axe 和确定性 release smoke。
- 发布手机端生活小工具栏调整到 Cloudflare Pages 正式站；正式入口为 `https://life-vlog-site.pages.dev`，固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`，Worker 版本为 `87834079-d7d6-4593-91e1-103824e8b990`，入口为 `index-wITx31VG.js`（SHA-256 `63fe1da45dc0ec8238a3a440a37a3f0f102535c85571e229477b6899a0bca6df`），样式为 `index-D7uLlt8v.css`（SHA-256 `f383d0bd9aebf535c22cfcb5511fcd28cb2eb8fe15d65d7f3b902c16e9395ee9`），`sw.js` SHA-256 为 `42eee9d0d9e69478ea2dffb0be1fb29a01bceba21c8ceb5666c13c4001838a58`，Workbox 预缓存条目为 45；preview 与 production 均通过 CORS、Axe 和确定性 release smoke。
- 发布手机工具栏横向滚动修复及本周回顾/时间纪念册 UI 统一到 Cloudflare Pages 正式站；生产 deployment 为 `7ca3eee5`，正式入口为 `https://life-vlog-site.pages.dev`，固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`，Worker 版本为 `0c4019e6-733b-48fa-8140-3a59805ddd31`，入口为 `index-DAAsSNbl.js`（SHA-256 `05b6b8b5858eba6aba618df9b2afa9cd45ee37dd8f4d1c718b229df6762e7524`），样式为 `index-D5XO_Jr_.css`（SHA-256 `d9bb7f1e1aae658c1089697c7b0bfb58fc3c3c464e87813740864c7ef78674c7`），`sw.js` SHA-256 为 `9d7df36b35d2638aacb8d9d2106e58ecddc910c86030c0e803acd2a1acce9506`，Workbox 预缓存条目为 45；preview 与 production 均通过 CORS、Axe 和确定性 release smoke。
- 发布修正后的手机工具栏横向触摸轨道及周回顾/时间纪念册统一 UI 到 Cloudflare Pages 正式站；生产 deployment 为 `f174cd2a`，正式入口为 `https://life-vlog-site.pages.dev`，固定 preview 为 `https://codex-preview.life-vlog-site.pages.dev`，Worker 版本为 `b722b1ea-0e7c-4537-974a-ba501ce00281`，入口为 `index-CJmEqXrH.js`（SHA-256 `c69b288aa847e86db205c2f86612cc7012a7a6b0d7a41c6bf4a6412da010273d`），样式为 `index-CgtpDiib.css`（SHA-256 `ed1c8cf5ade43361564606d65ee7449f62d2a682277128e29ae3564e9663eec6`），`sw.js` SHA-256 为 `f2d7734c5718d3282acede9dd5c92467b42d90cbc93eaa861aed9f2e501c9d99`，Workbox 预缓存条目为 45；preview 与 production 均通过 CORS、Axe 和确定性 release smoke。

### Fixed

- 修复心情瓶口沿、圆肩、鼓腹、双线底座、高光层和内腔安全区与旧 `320×360` 工程化轮廓不一致的问题；补齐 0/1/8/31/62 条记录、慢动画、replay、reduced-motion、焦点和路由生命周期回归。
- 修复深层回复累计嵌套造成的正文一字一行、横向溢出和表单远离评论列表问题；新增 320/375/390/430/844×390 长文本、触控尺寸和表单顺序回归。
- 修复心情瓶预设槽位与逐元素 WAAPI 轨迹不产生真实接触的问题；现在后落表情会通过粒子碰撞改变既有粒子的运动，最终布局由同一求解器稳定收束，减少动态效果时直接采用该最终态。
- 修复心情日记路由隐藏激活期间缓存“罐体不可见”状态，导致页面显示后首次动画不自动启动的问题。
- 移除旧 SVG 瓶体图层，改用带透明通道的用户参考 WebP；同步将物理内腔、裁切区和响应式舞台调整到圆肚瓶的实际轮廓，避免表情穿过瓶口或底座。
- 修复移动端趋势 SVG 被压缩后文字、点、线难以辨认以及月底数据挤在最右侧的问题；补充 375/390/430、844×390、768 和 1440 视口的真实 bbox、字体、覆盖范围和溢出断言。
- 修复心情罐月份翻页因月历 4～6 周高度变化造成页面上下跳动、缓存月份跳过重播以及罐体刚露出视口就提前落完的问题；现在切月保留可见模块锚点，缓存/云端月份切换都会重新进入待播放状态，至少半瓶进入视口且罐体中心处于焦点带后才启动动画。
- 修复存储设置的缓存容量读取桥接缺失导致上限显示为 `undefined`，并让自动缓存切换即时更新开关状态与 `aria-pressed`。
- 修复设置弹窗内的自动缓存、离线下载等提示被原生 dialog 顶层遮挡的问题；提示现在挂载到当前最上层 dialog，dialog 关闭时同步清理，不会在退出后滞留在背后。
- 简化心情罐重播提示为“点击瓶子，重新下落本月心情”，保留原生按钮的重播与键盘操作语义。
- 修复手机工具栏误隐藏其余入口且错误禁止横向滑动的问题；现在首屏显示三张完整卡片，仍可左右滑动查看全部工具，并限制滚动只发生在工具栏内部。
- 修复本周回顾与时间纪念册 dialog 外框、标题栏、摘要/统计卡的边框、圆角、背景和间距不一致的问题。
- 修复留言入口需要切换独立页面、留言页面视觉与应用壳不一致以及关闭后焦点不稳定的问题。
- 修复心情罐在进入视口焦点区前的等待态提前保留动画渲染提示；现在只有真正开始 rAF 播放时才启用 `will-change`。

### Removed

- 移除家庭足迹动态/往年回顾入口、弹窗、专属样式、运行时装配和图标资源；工具栏恢复为七个实际工具入口。
- 移除留言独立路由模板、路由注册和页面显隐逻辑；留言不再通过 `?page=thanks` 渲染页面。

### Documentation

- 完成移动端留言线程与心情瓶物理下落 V3 规划及实现记录：取消深层回复累计横移，落地全宽扁平行模型、留言表单布局、确定性粒子碰撞、单一 rAF 生命周期和 reduced-motion 最终态。
- 增加心情瓶与趋势图 V2 规划：以参考图重建纵向手绘瓶体，规定约 2 秒缓慢分批落入、整瓶点击/键盘重播、reduced-motion 降级，以及手机高画布和稀疏日期展开趋势布局。

## [2026-09-01]

### Added

- 新增 `comment-thread-domain.js` 扁平留言线程模型，移动日记详情与桌面照片详情共用同一套稳定排序、回复目标和孤儿/循环保护规则。
- 新增 `mood-jar-physics.js` 确定性心情瓶粒子求解器，覆盖瓶口出生、曲面瓶壁、椭圆瓶底、表情碰撞、摩擦、轻微回弹和休眠。
- 为心情日记增加当前月份汇总：完整紧凑月历、最多心情、最多 62 条素材的玻璃心情罐、双成员三档趋势图、点选/键盘提示和按日明细。
- 新增路由无关的心情条目 overlay view/controller，首页概览与心情日历共用同一套 Picker、编辑、详情、权限、保存、删除、焦点和浏览器返回逻辑。
- 新增顶部分页 Domain/View/Controller：默认显示日记、VLOG、心愿、周末、衣柜，并允许在“外观与使用”中启用菜谱、留言、秘藏及调整顺序。

### Changed

- 发布扁平留言线程、物理心情瓶、点击重播和大趋势图到 Cloudflare Pages 正式站；发布源提交为 `1111843`，部署为 `65a3031e`，正式入口为 `index-C-vliAPx.js`、样式为 `index-6mKDF3Q3.css`，`sw.js` SHA-256 为 `da6f307d16d32e938a687b36bb8341755ade28bdd75db19a70a421e8717589b6`，Worker 版本为 `b80353dd-3f69-4537-9aae-0f7a21988b25`；固定预览与生产均通过 CORS、Axe 和确定性 release smoke。
- 将心情瓶升级为 `360×440` 纵向暖色玻璃构图；表情按确定性物理模拟慢速分批进入，整只瓶子改为可点击/键盘重播的原生按钮，单一 `requestAnimationFrame` 生命周期负责播放、取消、月份切换和离开路由清理。
- 将桌面照片详情与移动日记详情改为同级评论行；回复关系保留在共享模型和回复目标文案中，不再通过嵌套 DOM 或累计缩进挤压正文。
- 将移动日记详情专属布局覆盖到 `920px` 以内，兼容 `844×390` 短横屏；评论正文保持 `16px` 起步、长 URL 使用 `overflow-wrap:anywhere`，操作按钮保持至少 `44×44px`。
- 将趋势图改为手机/桌面动态坐标；少量月底记录按真实有记录日期等距展开，保留真实点、缺口说明和单一键盘命中路径。
- 发布心情罐与趋势图可视化修复到 Cloudflare Pages 正式站；发布源提交为 `b86d514`，部署为 `6d0f907e`，正式入口为 `index-CYFeHqJC.js`、样式为 `index-oC3oxzWP.css`，`sw.js` SHA-256 为 `0227da8e2f997a9229885354efce42212401403a6e99bb94e30197ba3e0752a3`，Worker 版本为 `c972f1cc-43dc-42b1-8e13-24970e80b619`；固定预览与生产均通过 CORS、Axe 和确定性 release smoke。
- 发布心情月度汇总到 Cloudflare Pages 正式站；发布源提交为 `2fba96d`，部署为 `be4b9723`，正式入口为 `index-BP_J7OYU.js`、样式为 `index-Cp1L515_.css`，`sw.js` SHA-256 为 `94e63d027cfcc3fa5521863b26c4517c0b52c1b275e84940bd2c13ce172a9cb1`，Worker 版本为 `227d7193-15df-41b8-8409-4434dd5ad4d7`；固定预览与生产均通过 CORS、Axe 和确定性 release smoke。
- 将“全部日记”移到月度汇总底部；月历页面移除可见标题块，保留语义标题，并补齐 4～6 周、未来日期禁用、深浅色、130% 字号和 reduced-motion 适配。
- 心情保存、编辑和删除改为即时更新后强制重读当前月份；账户家庭上下文晚到时重新建立双席位，首页概览与月度日历刷新保持独立。
- 发布通知本机关闭、日记筛选正常滚动、可配置自适应顶部分页及今日心情紧凑交互到 Cloudflare Pages 正式站；发布源提交为 `4e6b5a2`，正式入口为 `index-Drc65K6j.js`，`sw.js` SHA-256 为 `20f057f279a7d4a7f4f52e3c9e728aba5a4e8145b6f95d0b24c71857e12a73cd`，Worker 版本为 `f4d74f33-3190-4256-b589-b80ee68cea72`，固定预览与生产均通过 CORS、Axe 和确定性 release smoke。
- 手机与短横屏的今日心情两席改为单行紧凑横向卡片，心情素材限制为 56px、席位保持至少 44px 触控面积，并在 130% 字号下继续省略次要文字而不横向溢出。
- 顶部主导航移除“心情”按钮；`?page=mood` 深链接继续有效，只有今日概览的“查看心情日历”会切换到心情路由。
- 顶部主导航改为按启用项渲染的自适应 flex；手机端只有导航容器局部横向滚动，保持 44px 触控高度和 8px 间距，分页偏好按用户/设备作用域保存。
- 日记搜索与分类 tag 回到普通文档流，不再通过 sticky/fixed 或 top 偏移持续占用阅读视口；VLOG 继续作为 gallery mode，不创建独立路由。
- 共享心情 overlay 改为首次打开时才加载，保持 gallery 冷启动请求预算，不为未使用的入口预取条目模块。
- 今日心情的 controller、仓储与共享域模块合并为单个懒加载 chunk，避免共享模块额外增加 gallery 首屏请求。

### Fixed

- 精简 V3 留言线程入口实现，修复合并后生产入口 gzip 超出 120 KiB 构建预算的问题，不改变留言排序和回复关系。
- 修复心情瓶口沿、圆肩、鼓腹、双线底座、高光层和内腔安全区与旧 `320×360` 工程化轮廓不一致的问题；补齐 0/1/8/31/62 条记录、慢动画、replay、reduced-motion、焦点和路由生命周期回归。
- 修复深层回复累计嵌套造成的正文一字一行、横向溢出和表单远离评论列表问题；新增 320/375/390/430/844×390 长文本、触控尺寸和表单顺序回归。
- 修复心情瓶预设槽位与逐元素 WAAPI 轨迹不产生真实接触的问题；现在后落表情会通过粒子碰撞改变既有粒子的运动，最终布局由同一求解器稳定收束，减少动态效果时直接采用该最终态。
- 修复移动端趋势 SVG 被压缩后文字、点、线难以辨认以及月底数据挤在最右侧的问题；补充 375/390/430、844×390、768 和 1440 视口的真实 bbox、字体、覆盖范围和溢出断言。
- 修复心情月度汇总的玻璃罐 SVG 几何与内腔裁切，将表情定位到真实最终槽位；动画改为数据就绪与 35% 视口进入双条件触发，路由离开会清理观察器和动画，新增/编辑/删除只处理受影响素材。
- 修复趋势 SVG 在移动端被 `hidden` 属性和无尺寸布局隐藏的问题；补齐固定宽高、SVG 属性颜色 fallback、真实缺口虚线桥、44×44 点位命中区及 reduced-motion 最终态。
- 修复缓存月份首次进入时被误判为编辑动画的问题；当月素材按稳定顺序错峰落入，重新进入路由可重新建立一次性动画状态，趋势缺口桥使用独立弱化线型。
- 修复直接深链进入心情日记时家庭成员请求晚于月度请求造成的成员记录丢失；同步失败时保留已写入结果并显示可重试状态，不误报写入失败。
- 修复家庭席位形状或昵称变化但月度记录未变化时趋势图缓存未失效、图例和点形状可能仍显示旧成员信息的问题。
- 今日概览的已记录席位和本人空席改为在 gallery 原地打开共享 overlay；关闭后恢复原 URL、滚动位置与触发席位焦点，对方空席保持只读信息卡。
- 修复设置页懒加载后“关闭这台设备”没有事件的问题；关闭流程先取消本机 Push subscription，再清除 badge 和清理 Worker 记录，远端失败时仍明确显示本机已关闭。
- 修复 Push 操作结束后“关闭这台设备”按钮可能保留禁用状态的问题，并补充忙碌态复位回归断言。

### Documentation

- 完成移动端留言线程与心情瓶物理下落 V3 规划及实现记录：取消深层回复累计横移，落地全宽扁平行模型、留言表单布局、确定性粒子碰撞、单一 rAF 生命周期和 reduced-motion 最终态。
- 增加心情瓶与趋势图 V2 规划：以参考图重建纵向手绘瓶体，规定约 2 秒缓慢分批落入、整瓶点击/键盘重播、reduced-motion 降级，以及手机高画布和稀疏日期展开趋势布局。
- 增加心情月度可视化修复规划：明确罐体 SVG 错位、表情坐标未落地、动画在屏幕外提前播放和趋势图仅有 DOM 无可视输出的问题，并规定视口触发状态机、真实几何测试、移动 WebKit 验收及发布门禁。
- 完成心情月度汇总的模块图、技术总览、设计特例、发布清单和专项方案记录，并补记正式发布门禁结果。
- 完成消息通知本机关闭、日记搜索/tag 取消固定及可配置自适应顶部分页规划；同步模块图、技术总览、设计系统和发布清单。
- 完成今日心情手机单行概览与原地详情规划，并同步模块图、技术总览、设计系统和发布验收清单。
- 固定 Axe 确定性 fixture 的深色主题偏好在应用启动前写入，避免异步账户同步在扫描中途切换主题而产生颜色误报。

## [2026-08-31]

### Added

- 增加 P0“心情日记”模块：原生月历、八种固定心情、家庭两席稳定排序、选择/详情/编辑/删除/历史流程、用户隔离的当月缓存，以及独立 Domain、Repository、View、Controller 和懒加载 Route。
- 增加首页“今日心情”双席概览：按东京自然日读取当天记录，展示真实昵称、动态心情素材、本人快捷添加、错误重试和进入月历/详情的操作。
- 增加今日心情 View/Controller、单日 Repository 查询以及确定性空态、错误态、竞态、快速添加和冷启动浏览器 fixture 覆盖。
- 增加 `mood_diaries` D1 schema、家庭读取/本人写入权限、自然日与输入长度校验、月份半开区间查询、D1 导出/备份登记和确定性 Domain/Controller/Worker/Playwright fixture 测试。
- 增加八种心情的圆形/方形两套 512×512 透明 PNG 正式素材，并增加文件集合、尺寸、Alpha、安全区和体积的自动发布门禁。

### Changed

- 发布今日心情概览、成员昵称/形状规则、冷启动定位、手机页面缩放锁定和全局通知窗口修复到 Cloudflare Pages 正式站；正式入口为 `index-R17uygvh.js`，Worker 版本为 `529ed395-c4d8-412f-b23f-6943e75e935b`，固定预览与生产均通过 CORS、Axe 和确定性 release smoke。
- 发布今日心情单行概览与原地共享 overlay 收敛版到 Cloudflare Pages 正式站；入口为 `index-DUEnIUYJ.js`（SHA-256 `cf6e3a101352268a41fcd542699c8f3b5b6cab8beb1adfc0059a57b7106752c1`），`sw.js` SHA-256 为 `dedb8ea76d1956f395c2ed94d3961626ab5feb20889428bdc33d9326e5470b75`，Worker 版本为 `bc4ab33c-85e2-4831-bd26-895ba5ea4359`；固定预览与生产均通过 CORS、Axe 和确定性 release smoke。
- 将主工作树、5c0d worktree 和稳定分支的有效改动整合到同一套模块化 Vite/Workbox 架构；保留确定性 fixture 发布门和不使用真实测试账户的规则。
- 结构门只检查版本库中的旧发布目录；保留本机被 `.gitignore` 排除的历史构建产物，不将其当作源码或发布输入。
- 通过 `pnpm-workspace.yaml` 固化 `esbuild` 与 `sharp` 的受信任安装构建脚本，避免锁定安装后生成构建不完整；发布 smoke 同时覆盖等级面板全局事件。
- 顶部导航加入“心情”路由，移动端 viewport 固定页面比例并保留动态字号与媒体查看器内部缩放；`cloudflare-client.js` 增加 `gte`/`lt`/offset 查询能力，统一页面模块的月份与历史读取边界。
- Vite 构建改用已锁定的 Terser 压缩 JavaScript，保持新增今日概览后入口仍满足 120 KiB gzip 预算。
- 构建预算门禁兼容 Terser 压缩后的 Workbox 预缓存调用形态，继续校验最终清单内容和路由 chunk 排除规则。
- 心情日记弹层补充首焦点、焦点循环、关闭后焦点回收和离开编辑确认；标签移除控件满足触控尺寸，保存/删除失败保留输入并提供错误反馈。
- 心情日历改用原生日期按钮与完整可读标签，移除不完整的 `gridcell` 角色层级，修复新增页面的 Axe ARIA 阻塞项。
- 首页首屏改为今日心情双席概览；家庭席位统一为 owner 方形、最早加入的另一位成员圆形，月历图例改用真实昵称，并将首屏落点、滚动恢复和心情路由交接收归导航/心情控制器。
- 心情保存、删除和昵称更新后会刷新首页今日概览；首页不再注入旧的照片、菜谱、心愿和等级统计卡。
- CSS 覆盖率巡检加入心情日记懒加载路由，确保模块样式在真实页面采样中可见。
- 心情日记浏览器 fixture 增加横屏尺寸回归，覆盖小屏、横屏和桌面三种布局边界。
- 今日概览滚动恢复 fixture 使用显式确定性占位高度，避免短内容页面让目标滚动位置被浏览器截断。
- C 性能与 release smoke 回归在媒体重试前等待确定性 fixture 的远端同步和首屏分页完成，避免 IntersectionObserver 与重试交互竞态；视频边界回归显式滚动目标卡片进入视口，并计入今日心情单日读取请求。

### Fixed

- 审计修正今日心情概览中对方未记录席位的无障碍名称，避免错误提示可代替对方添加；异步装配今日概览控制器时若会话已就绪会立即读取当天数据，消除首次同步竞态。
- 修复手机端页面级缩放契约缺失、部分文本控件聚焦放大和全局横向溢出遮罩问题；固定唯一 viewport，移动端/短横屏文本控件计算字号至少 16px，并将下拉刷新触摸拦截收窄到日记列表区域，保留页面滚动、系统返回和媒体查看器局部手势。
- 修复通知铃铛仅在设置路由加载后才绑定、等待网络完成才打开 dialog、慢网关闭后竞态重开和读取失败无重试的问题；现在由应用外壳一次绑定，先开窗显示 loading/cache，区分 empty/error/retry，复用并发请求并恢复关闭焦点。
- 修复周末计划完成回顾添加照片或图片链接时懒加载路由未注入文件名 slug 化函数，导致回顾保存失败；现在会生成安全上传文件名并正常保存。
- 将全局等级面板的关闭、遮罩和 VIP 徽章事件统一绑定到应用外壳，避免设置路由未加载时入口失效或加载设置后重复绑定。
- 进入日记或 VLOG 详情后，普通视频改为静音自动播放并保留原生控件；自动播放受阻或媒体失败时仍显示可理解的恢复状态。
- 强制 `mood_diaries` upsert 只能按 `(user_id, diary_date)` 冲突，避免客户端传入其他冲突键改变每天一条的约束。
- 心情日记 API 在省略可选正文/标签时显式使用空默认值，保持 D1 `NOT NULL DEFAULT` 约束下的空正文能力。
- 心情标签输入在保存或粘贴后按中英文逗号拆分，保持 Enter/逗号完成标签的交互契约一致。
- 提升心情弹层层级，避免横屏短视口下固定顶部栏遮挡关闭控件。
- 未登录时隐藏心情历史入口，避免进入无数据列表状态并保持访客页面不发起请求。
- 浏览器返回键取消脏编辑时恢复心情弹层历史状态，避免弹层被意外关闭或历史栈失去返回点。

### Documentation

- 建立长期技术文档体系：文档索引、技术总览、强制变更记录流程和根目录变更日志。
- 修正 README 的本地开发方式，并把文档维护纳入项目代理规则。
- 保存本次 Git 恢复的保存点、分支拓扑、差异范围和验收证据，见 `docs/history/recovery-audit-2026-08-30.md`。
- 更新模块图、技术总览、发布验收和设计系统页面覆盖；记录心情日记 P0 资源门禁。经用户明确授权，以其提供的唯一参考图提取并加工 16 个 `public/assets/mood-diary/*-{circle,square}.png` 独立透明素材，发布 URL 保持 `/assets/mood-diary/*`，未保留棋盘格背景，也未使用系统 Emoji 替代。
- 新增今日心情概览与启动定位改造规划，明确成员 1 方形、成员 2 圆形、真实昵称图例、本人空状态快捷添加、旧统计卡删除和冷启动滚动边界。
- 新增手机端页面缩放锁定修复规划，明确固定 viewport、iOS 输入聚焦、横向溢出与照片查看器内部缩放的边界及真机验收。
- 新增顶部通知铃铛无响应修复规划，记录 settings-only 事件绑定和先等待网络再开窗的双重根因，以及全局绑定、即时反馈和慢网回归要求。
- 记录手机 viewport、通知 loading/empty/error/retry、焦点恢复和确定性 fixture 回归契约，更新模块图、技术总览、设计系统与发布验收清单。
- 同步今日心情概览的模块边界、单日数据流、发布验收清单和心情日记页面特例；专项规划状态更新为生产发布完成，线上 CORS、Axe 与确定性 release smoke 均通过。

## [2026-08-30]

### Added

- 统一日记普通视频与 Live Photo 的列表动态预览：只播放最接近视口中心的一个静音实例，短视频可循环，8 秒以上视频不循环（`afd75bc`）。
- 为日记筛选增加“宠物”分类，并补充相关数据与浏览器回归。

### Fixed

- 修复桌面和手机端日记/VLOG 缩略图的 `VIDEO` / `LIVE` 徽标加载与定位。
- 修复部分日记详情媒体工具栏元素缺失时的空引用问题。

## [2026-08-29]

### Changed

- 重构日记媒体 URL、分类筛选、手机操作区、管理员分类面板和设置页五组信息架构（`5a0eb33`）。
- 手机设置改为分类首页进入子页面，并完善工具页导航（`7eda21b`, `907dec5`）。
- 手机日记操作改为收藏、主操作和更多菜单，危险操作独立展示（`a77ef33`）。

### Fixed

- 修复媒体失败后重复重试、分类筛选双实现和设置横竖屏语义同步（`830ef17`）。
- 允许管理员按权限删除家庭成员日记，同时保持回收站和媒体清理边界（`161ec06`）。

## [2026-08-28]

### Fixed

- 修复视频日记、秘藏同步误报和快速页面切换竞态（`b07a1e7`）。
- 修复懒加载详情查看器未准备完成时打开媒体的问题（`2b9d084`）。
- 修复周末页面在导航过程中读取非规范状态的问题（`178d251`）。

## [2026-08-27]

### Added

- 增加应用启动开屏动画（`a2c2fe9`）。

### Changed

- 周末完成交互经过多轮调整，最终使用右上角文字操作并保持现有完成状态视觉。

## 更早历史

2026-08-27 以前的详细修改可通过 `git log --date=short --oneline` 查询；从本文件建立后，后续每次仓库修改都必须同步记录。
