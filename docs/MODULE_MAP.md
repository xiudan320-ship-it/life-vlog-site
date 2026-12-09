# 功能模组索引

这份索引用来回答“某个功能坏了，应先看哪个模组”。`app.js` 只装配控制器、桥接共享状态并启动应用；业务修复和新功能不得写回 `app.js`。

## 快速定位

首页启动：`app-startup-controller.js` 编排本地准备和撤屏顺序，`app-runtime-startup.js` 区分首页与深链；`route-loader.js` 静态装配 gallery，其他路由仍懒加载，gallery 样式由根 `app.js` 导入，桌面日记“更多”菜单控制器在画廊挂载后按需加载。

日记下拉刷新：`modules/pull-refresh-controller.js` 管理手势、请求互斥和取消；`modules/pull-refresh-view.js` 管理提示与动画状态，由 `diary-feed-controller.js` 装配。手机日记页主内容区顶部可触发，媒体、按钮、输入和弹窗保留自己的交互。

发布工具：`deploy-cloudflare-pages.ps1` 负责 Git 来源检查和预览/正式发布装配；`scripts/verify-local-release.mjs` 管理本地预览服务及 Axe/fixture 验收；`tests/deployment-flow.ps1` 用模拟命令验证发布门禁和失败停止行为。操作步骤见 `release-checklist.md`。

| 现象或功能 | 首要模组 | 相关视图 / 领域模组 |
| --- | --- | --- |
| 黑暗传说全屏试玩、原资源画面与控制器 | `monster.html`, `modules/monster/entry.js`, `modules/monster/game-controller.js`, `modules/monster/game-view.js`, `modules/monster/typography.js`, `modules/monster/focus-modality.js` | `styles/monster.css`, `public/monster/`, `tests/monster-browser.mjs`；页面使用系统字体，画布统一字体，触摸不留焦点框、键盘保留可见焦点；首页工具区进入，登录后独立加载引擎 |
| 黑暗传说主页与快捷入口 | `modules/monster/home-view.js`, `modules/monster/home.css` | 角色状态、货币、经验和参考战力，冒险与养成入口；键盘可进入和退出弹窗 |
| 黑暗传说战斗动作与技能特效 | `modules/monster/battle-animation-view.js` | 按参与战斗角色的技能加载原包 atlas，出手时播放突进和对应技能帧；减少动态效果时关闭，不参与伤害或存档计算；`tests/monster-browser.mjs --animation-only` |
| 黑暗传说图形角色/背包/技能及物品详情 | `modules/monster/character-view.js`, `modules/monster/character-layout.css`, `modules/monster/visual-ui.js`, `modules/monster/bag-equipment.css` | 角色属性、装备和特殊徽章在手机一屏显示；背包可直接穿戴或更换装备；复用原图和可访问的 HTML 控件 |
| 黑暗传说人物形象 | `modules/monster/character-model-domain.js`, `modules/monster/character-model-view.js`, `modules/monster/player-refresh-domain.js` | 角色页切换现有两种原包形象，共享进度并计入移植版形象加成；战斗和离线使用同一属性计算；`tests/monster-points-models.mjs` |
| 黑暗传说装备评分、获取顺序和批量分解 | `modules/monster/bag-sort-domain.js`, `modules/monster/bag-batch-domain.js`, `modules/monster/bag-batch-view.js` | 原始背包索引、上线后的物品获取序号、评分档位／数值排序；确认后分解，锁定装备除外，失败重试仅保存；`tests/monster-item-comparison.mjs` |
| 黑暗传说掉落、物品详情与装备对比 | `modules/monster/copy-drops-domain.js`, `modules/monster/item-detail-view.js`, `modules/monster/item-comparison-domain.js`, `modules/monster/result-loot-view.js` | 地图共享掉落池、结算全部物品和当前库存；按未强化未附魔的初始属性比较，并展示强化、附魔与继承后的数值；`tests/monster-item-comparison.mjs` |
| 黑暗传说装备目标 | `modules/monster/equipment-target-domain.js`, `modules/monster/equipment-target-view.js` | 全部徽章、特殊徽章、翅膀和不可打造的高品质掉落装备；目标保存、配方、地点与地图定位 |
| 黑暗传说成就与称号 | `modules/monster/achievement-domain.js`, `modules/monster/achievement-view.js`, `public/monster/data/achievement.json` | 原表阈值／奖励、已接通玩法计数、称号属性重算；部分 VIP／兑换称号改为积分解锁；未接通条件保留提示；`tests/monster-achievements.mjs` |
| 黑暗传说背包出售、分解、宠物回收和装备锁定 | `modules/monster/bag-item-domain.js`, `modules/monster/bag-item-view.js`, `modules/monster/bag-item.css` | 原生卖价与强化返还、按物品类型发金币／魔石／材料；锁定阻止分解和神器熔炼，打造保持原规则；未出战宠物回收为精魂，背包内云档重试；`tests/monster-bag-items.mjs` |
| 黑暗传说魔石商店 | `modules/monster/shop-domain.js`, `modules/monster/shop-view.js`, `modules/monster/shop.css` | 原版商店目录中当前可用的 22 个商品包、金币直接入账、购买与扣款同次保存；材料来源可跳转；`tests/monster-shop.mjs` |
| 黑暗传说任务积分商店 | `modules/monster/point-shop-domain.js`, `modules/monster/point-shop-view.js`, `public/monster/data/exchange.json` | 使用任务积分兑换已接通的原目录材料、徽章、宠物和称号，限制条件与兑换结果同次保存；`tests/monster-points-models.mjs` |
| 黑暗传说主副宠选择与角色属性贡献 | `modules/monster/pet-domain.js`, `modules/monster/pet-view.js`, `modules/monster/pet.css` | 35 级开放一只主宠及最多四只副宠；按持有记录分别选择，选择与属性同次保存；353 组主宠及 82 组副宠原生贡献对照；`tests/monster-pets.mjs`、`monster-side-pets.mjs` |
| 黑暗传说宠物融合与吞噬培养 | `modules/monster/pet-training-domain.js`, `modules/monster/pet-training-view.js` | 同种宠融合升星、品质 4 吞噬提升成长，预览并确认消耗；已出战宠物不能作为材料，培养、扣款和角色重算同次保存；`tests/monster-pet-training.mjs` |
| 黑暗传说宠物战斗助战词条 | `modules/monster/pet-battle-domain.js`, `modules/monster/pet-view.js`, `modules/monster/adventure-domain.js` | 前台／离线战斗开始按原生概率逐条抽取，本场战斗和收益结算生效，结束后不写入永久属性；原生工厂、概率、选择和加减属性样本见 `tests/monster-side-pets.mjs` |
| 黑暗传说宠物经验与等级 | `modules/monster/pet-progression-domain.js`, `modules/monster/progression-domain.js`, `modules/monster/settlement-domain.js` | 战斗／任务经验事件逐次入账，副宠每次获得 30% 截断值；tag 42 装备加成、60 级边界及账号保存 |
| 黑暗传说宠物忠诚与喂养 | `modules/monster/pet-care-domain.js`, `modules/monster/pet-domain.js`, `modules/monster/pet-view.js` | 主副宠分别按 600／1800 胜利击杀计忠诚；切换保留计数；宠物精魂喂养和账号保存；372 组原生忠诚样本 |
| 黑暗传说背包与主宠操作保存反馈 | `modules/monster/save-feedback-view.js` | 失败重试只保存当前结果；401 返回登录、409 重载云档，重试时错误类型变化也更新恢复入口 |
| 黑暗传说 iPhone 安全区、HUD 避让与键盘可视区 | `modules/monster/viewport-view.js`, `modules/monster/game-view.js`, `styles/monster.css` | CSS 安全区统一供 Canvas 与 HTML 使用；原生弹窗随 VisualViewport 调整；`tests/monster-browser.mjs --webkit --iphone13` |
| 黑暗传说攻击、属性、装备、角色生命/技能、成长、全敌人目录及调整（迁移中） | `modules/monster/combat-domain.js`, `modules/monster/attribute-domain.js`, `modules/monster/player-refresh-domain.js`, `modules/monster/equipment-domain.js`, `modules/monster/role-domain.js`, `modules/monster/progression-domain.js`, `modules/monster/enemy-domain.js` | 前台与离线战斗共用角色属性重算；`tests/monster-domain.mjs`, `tests/fixtures/monster/`；恢复边界见 `docs/monster-port-status.md` |
| 黑暗传说出手、技能/Buff、回血/吸血和单角色自动战斗 | `modules/monster/battle-turn-domain.js`, `modules/monster/battle-domain.js`, `modules/monster/skill-domain.js` | 技能与完整战斗合成原生对照；宠物独立行动、复活及原动画时序未接入 |
| 黑暗传说选关、战前准备、随机遭遇、连续战斗及结算进度 | `modules/monster/copy-selection-view.js`, `modules/monster/copy-domain.js`, `modules/monster/encounter-domain.js`, `modules/monster/adventure-domain.js`, `modules/monster/copy-progress-domain.js` | 331 条目录、章节/等级/巅峰锁定；紧凑地图节点、当前位置自动定位与滚动记忆；主动退出按已击杀部分结算，连续战斗需要前台页面；`tests/monster-battle-exit.mjs` |
| 黑暗传说账号离线挂机 | `modules/monster/offline-domain.js`, `modules/monster/offline-runner.js`, `modules/monster/monster-offline-worker.js`, `modules/monster/offline-view.js` | 已通关地图／副本等的独立模拟玩法，上限 20 小时；服务器时间、客户端 Worker 重用战斗与结算规则、账号版本保存；战败结算后重试，卷轴和存档容量可提前终止；`tests/monster-offline-domain.mjs`、`tests/monster-offline-controller.mjs`、`tests/monster-server-time.mjs` |
| 黑暗传说关卡战力参考与怪物侦察 | `modules/monster/copy-scout-domain.js`, `modules/monster/copy-scout-view.js`, `modules/monster/copy-scout.css`, `modules/monster/image-interaction.js` | 点击可挑战怪物直接开战，详情按钮打开战力、掉落列表和物品介绍；图片与画布阻止系统保存菜单；不消耗游戏 RNG，锁定关卡仍可查看；`tests/monster-copy-scout.mjs` |
| 黑暗传说试炼续层、积分、难度纪录与单次领奖 | `modules/monster/trial-domain.js`, `modules/monster/trial-view.js` | 原 28 条奖励表及移植新增特殊宠物池、90 组积分与 330 组抽奖原生对照；每层/领奖保存，失败重试不重抽；宠物奖励可配置为主宠或副宠；`tests/monster-trial.mjs` |
| 黑暗传说任务与每日奖励 | `modules/monster/task-domain.js`, `modules/monster/task-view.js`, `modules/monster/task.css` | `public/monster/data/task.json`、`tests/monster-tasks.mjs`；任务板状态与领取写入账号云档，指定关卡任务可定位地图或副本，未接通条件见 `docs/monster-port-status.md` |
| 黑暗传说普通装备强化、重铸和附魔 | `modules/monster/upgrade-domain.js`, `modules/monster/smith-view.js`, `modules/monster/upgrade.css` | 原位更新、紧凑双列及目标等级连续强化；每次尝试先保存再继续，关闭或后台停止；`tests/monster-upgrades.mjs`、`tests/monster-strengthening.mjs` |
| 黑暗传说换装强化继承与 +30 扩展 | `modules/monster/loadout-domain.js`, `modules/monster/equipment-domain.js`, `modules/monster/strength-balance-domain.js` | 同部位换装交换强化等级以保留较高值，不复制强化；+19–30 固定材料／概率规则、主属性倍率与分解返还，打造对比预览继承后的属性；`tests/monster-strength-retention.mjs` |
| 黑暗传说缺料获取地点与地图定位 | `modules/monster/material-source-domain.js`, `modules/monster/material-source-view.js`, `modules/monster/material-source.css` | 任务／打造入口，实际掉落、遭遇、深渊及试炼条件，保留地图锁定；定位不自动挑战；`tests/monster-material-sources.mjs` |
| 黑暗传说打造和材料／神器熔炼 | `modules/monster/craft-domain.js`, `modules/monster/craft-view.js`, `modules/monster/attribute-labels.js`, `modules/monster/smelt-domain.js`, `modules/monster/smelt-view.js` | `public/monster/data/make.json`；配方列表与详情同屏，展示徽章效果、初始属性范围及强化继承预览；装备配方材料需恰好 +5；消耗和产物一次云档保存；`tests/monster-craft.mjs`、`tests/monster-smelt.mjs` |
| 黑暗传说徽章升级与神器升星、洗星 | `modules/monster/special-upgrade-domain.js`, `modules/monster/special-upgrade-view.js`, `modules/monster/god-upgrade-domain.js`, `modules/monster/god-upgrade-view.js` | 徽章 +5 上限；神器最多升星两次，洗星只替换最后一次升星词条；`tests/monster-special-upgrade.mjs`、`tests/monster-god-upgrade.mjs` |
| 黑暗传说初始角色、掉落、奖励和数值入账 | `modules/monster/new-game-domain.js`, `modules/monster/loot-domain.js`, `modules/monster/port-drop-domain.js`, `modules/monster/reward-domain.js`, `modules/monster/inventory-domain.js`, `modules/monster/settlement-domain.js` | 普通/副本/遭遇奖励、深渊里程碑、角色／主宠经验；移植补充掉落与来源查询共用目录，概率非原版；`tests/monster-port-drops.mjs`；成就计数由战斗结算和相应操作接入 |
| 黑暗传说随机装备、宝石、神器/巅峰词条及穿戴/技能装配 | `modules/monster/item-domain.js`, `modules/monster/gem-domain.js`, `modules/monster/paragon-equipment-domain.js`, `modules/monster/loadout-domain.js` | `public/monster/data/drop-groups.json`, `public/monster/data/equipment-templates.json`, `tests/monster-item-domain.mjs` |
| 黑暗传说账号云存档 | `modules/monster/save-store.js`, `modules/monster/save-state.js`, `cloudflare-worker/src/monster-save-api.js` | `/api/monster/save` 仅当前 user_id，GET 返回服务器时间；D1 `monster_saves` 原子 revision 防覆盖；各账号新档，无设备旧档导入 |
| 应用启动、首屏加载态 | `modules/app-splash-controller.js` | `styles/app-splash.css`, `index.html` |
| 页面切换、返回行为 | `modules/app-navigation-controller.js` | `modules/app-event-bindings.js`, `modules/app-route-domain.js` |
| 顶部分页启用、排序、最多 5 个入口、VLOG mode 与用户/设备偏好 | `modules/primary-navigation-controller.js`, `modules/primary-navigation-domain.js` | `modules/primary-navigation-view.js`, `modules/preferences-store.js`, `modules/app-navigation-controller.js` |
| 首页生活小工具入口、排序与统一图标 | `modules/tool-dock-controller.js` | `index.html`, `styles/redesign-foundation.css`, `public/assets/tool-icons/*.svg` |
| 个人图书馆（文档上传、在线编辑与段落插图） | `modules/library-controller.js` | `modules/library-domain.js`, `modules/library-view.js`, `styles/library.css`, `modules/data-repositories.js`；个人私有权限（D1 `library_documents`），支持直接粘贴文本、上传 `.md`/`.txt`/`.html`、光标处或剪贴板插图及标准宽图/适中居中排版 |
| 感谢留言板、颜色/发布/编辑/删除和统一 dialog | `modules/gratitude-controller.js` | `modules/gratitude-view.js`, `modules/app-event-bindings.js`, `modules/social-controller.js`, `modules/push-controller.js` |
| 登录、注册、邮箱与密码 | `modules/auth-controller.js`, `modules/auth-view.js` | `modules/app-session-controller.js`, `modules/settings-event-bindings.js` |
| 顶部等级 / 经验面板点击无响应 | `modules/gamification-controller.js` | `modules/app-event-bindings.js` |
| 账户资料、头像、家庭设置、缓存设置 | `modules/profile-preferences-controller.js`, `modules/family-settings-controller.js` | `modules/settings-event-bindings.js`, `modules/account-view.js`, `modules/primary-navigation-view.js` |
| 新版设置中心、分类导航、搜索与移动端目录/详情 | `modules/settings-shell-controller.js`, `modules/settings-shell-view.js`, `modules/settings-search-domain.js`, `modules/settings-section-registry.js` | `modules/routes/settings-route.js`, `modules/settings-view.js`, `styles/settings.css`, `modules/settings-event-bindings.js` |
| 管理员 R2 存储统计 | `modules/admin-storage.js` | `modules/routes/settings-route.js`, `modules/settings-view.js`, `modules/settings-section-registry.js`, `styles/settings.css`；只在设置 DOM 挂载且进入“存储与数据”后请求，账号切换和迟到响应由 controller 隔离 |
| 日记列表、搜索、筛选、瀑布流与桌面卡片操作 | `modules/diary-feed-controller.js`, `modules/diary-action-domain.js` | `modules/diary-gallery-view.js`, `modules/diary-gallery-menu-controller.js`, `modules/diary-domain.js`, `styles.css`；桌面菜单控制按需加载，移动端继续使用原有按钮路径 |
| 手机日记单/双列偏好、单列宫格与双列封面 | `modules/layout-settings-controller.js`, `modules/diary-feed-controller.js`, `modules/diary-gallery-view.js` | `modules/settings-view.js`, `modules/settings-event-bindings.js`, `modules/media-event-bindings.js`, `styles/diary-phase-two.css`, `styles/redesign-components.css`；沿用账号偏好、当前阅读锚点和桌面四列轨道 |
| 首页今日心情概览、两席状态、原地快捷添加/详情、桌面本月心情日历和月历 CTA | `modules/today-mood-controller.js`, `modules/today-mood-cache.js` | `modules/today-mood-view.js`, `modules/mood-diary-domain.js`, `modules/mood-entry-overlay-controller.js`, `modules/mood-diary-repository.js` |
| 心情日记月历、月度汇总与历史 | `modules/mood-diary-controller.js`, `modules/mood-month-summary-domain.js`, `modules/mood-jar-physics.js` | `modules/mood-diary-domain.js`, `modules/mood-diary-view.js`, `modules/mood-month-summary-view.js`, `modules/mood-entry-overlay-controller.js`, `styles/mood-diary.css`；月度汇总包含 360×480 可重播圆肚玻璃瓶、罐体旁月份前后导航、确定性粒子物理和动态/稀疏趋势坐标，月份切换保留触发模块的视口锚点 |
| 发布 / 编辑日记、上传队列 | `modules/diary-composer-controller.js`, `modules/photo-detail-controller.js` | `modules/diary-upload-domain.js`, `modules/content-form-event-bindings.js` |
| VLOG 模式、视频声音、列表视觉中心自动播放、控件 | `modules/vlog-mode.js`, `modules/primary-navigation-controller.js`, `modules/photo-viewer-controller.js`, `modules/diary-feed-motion-coordinator.js` | `modules/app-runtime-vlog-mode.js`, `modules/diary-feed-motion-domain.js`, `modules/diary-video-layout.js`, `modules/media-event-bindings.js` |
| 图片 / 视频详情、缩放、前后切换、手势 | `modules/photo-viewer-controller.js`, `modules/photo-detail-controller.js` | `modules/media-event-bindings.js`, `modules/media-gesture-domain.js`, `modules/photo-dialog-view.js` |
| 周末计划、完成相册 | `modules/weekend-controller.js` | `modules/weekend-gallery.js`, `modules/weekend-plans-view.js`, `modules/content-form-event-bindings.js` |
| 心愿单 | `modules/wishlist-controller.js` | `modules/wishlist-view.js`, `modules/list-icons.js`, `modules/wishlist-hub-controller.js`, `modules/content-form-event-bindings.js` |
| 购物车 / 想买清单 | `modules/shopping-controller.js` | `modules/shopping-view.js`, `modules/list-icons.js`, `modules/shopping-domain.js`, `modules/shopping-interactions.js`, `modules/wishlist-hub-controller.js` |
| 秘藏相册加载、列表与详情编排 | `modules/secret-controller.js` | `modules/secret-gallery-view.js`, `modules/secret-domain.js` |
| 秘藏新建表单与预览 | `modules/secret-composer-controller.js` | `modules/secret-controller.js` |
| 秘藏批量上传、分批保存与失败重试 | `modules/secret-upload-service.js`, `modules/secret-upload-controller.js` | `modules/secret-upload-view.js`, `modules/secret-composer-controller.js`, `modules/secret-album-actions-controller.js` |
| 秘藏相册编辑、图片批量操作与删除 | `modules/secret-album-actions-controller.js` | `modules/secret-controller.js`, `modules/photo-viewer-controller.js`, `modules/photo-dialog-view.js` |
| 日记、心愿和周末媒体详情编排 | `modules/photo-detail-controller.js` | `modules/photo-viewer-controller.js` |
| 日记编辑、图片替换和删除 | `modules/photo-editor-controller.js` | `modules/photo-detail-controller.js` |
| 手机日记详情、留言与返回手势 | `modules/mobile-diary-controller.js`, `modules/comment-thread-domain.js` | `modules/mobile-diary-view.js`, `styles/diary-comments.css`；留言以同级行渲染，回复关系只保留为语义元数据和目标文案 |
| 秘藏筛选、标签计数、照片排序与搜索匹配 | `modules/secret-filter-domain.js` | `modules/secret-domain.js`；按添加时间、数字编号或持久化数组顺序显示 |
| 秘藏搜索结果与来源相册导航 | `modules/secret-search-view.js` | `modules/secret-controller.js`, `modules/secret-filter-domain.js`；分别展示相册和命中图片，沿用当前文件夹 / 已收藏范围 |
| 秘藏文件夹、默认入口、相册更多菜单 | `modules/secret-folder-controller.js` | `modules/secret-gallery-view.js`；卡片按钮、长按和右键共用菜单，支持键盘和焦点恢复 |
| 秘藏密码与解锁 | `modules/secret-pin-controller.js` | `modules/secret-entry-preference-controller.js` |
| 评论、回复、家庭心愿/购物车通知 | `modules/social-controller.js`, `modules/comment-thread-domain.js`, `modules/notification-event-bindings.js` | `modules/photo-dialog-view.js`, `modules/mobile-diary-view.js`, `modules/diary-feed-controller.js`；两端共用回复写入，服务端确认结果同步到详情和首页预览 |
| 推送通知、晚间心情提醒与点击跳转 | `modules/push-controller.js` | `modules/media-event-bindings.js`, `cloudflare-worker/src/worker.js`；18:00 Asia/Tokyo 未记录当日心情时生成一次提醒 |
| 菜谱、纪念日、吃什么 | 对应的 `*-controller.js` | 对应的 `*-view.js`, `modules/content-form-event-bindings.js` |
| 衣柜记录、筛选、图片和穿着记录 | `modules/wardrobe-controller.js` | `modules/wardrobe-domain.js`, `modules/wardrobe-view.js`, `modules/data-repositories.js`, `wardrobe.css` |
| 离线缓存与容量、自动缓存设置反馈 | `modules/offline-cache-controller.js`, `modules/offline-settings-controller.js` | `modules/cache-policy.js`, `modules/cache-management-view.js`, `modules/app-feedback-view.js` |
| 云端数据访问、会话与服务器注销 | `modules/data-repositories.js`, `modules/household-repository.js`, `modules/cloudflare-client.js` | `modules/cloud-models.js`, `cloudflare-worker/src/http-response.js` |

## 跨路由数据边界

- `modules/secret-data-service.js` 是秘藏账户同步的数据边界：它只读取/映射 `secret_items`、`secret_folders`，合并并发读取，并更新共享 canonical state；它不依赖秘藏页面 controller，也不负责 DOM 渲染。
- `modules/secret-controller.js` 只在 `secret` route 激活后消费共享秘藏 state、读取本地缓存并渲染页面。未访问秘藏时，账户同步不会预加载秘藏 UI chunk。
- `modules/lazy-controller.js` 保持未加载 controller 调用即抛错的契约。跨路由后台流程只能使用显式 `isLoaded`/`callLoaded` 守卫；页面渲染由当前 route 的 `activate` 负责。
- `modules/route-loader.js` 与 `modules/app-navigation-controller.js` 共同维护 latest-wins 路由事务。最新切换请求负责清理加载状态，心情页资源在目标页成功加载后释放。过期的 chunk/activate 结果不得提交页面显隐、URL、焦点、滚动或 busy 状态。
- `modules/primary-navigation-domain.js` 是顶部分页注册表和配置规范化的唯一事实来源；`primary-navigation-controller.js` 通过现有 `preferences-store.js` 按用户/设备作用域读写，`primary-navigation-view.js` 只渲染当前可见入口和设置列表。VLOG 由 mode action 接入，不能被序列化成 `?page=vlog`。
- `modules/push-controller.js` 的设置绑定只在 `settings-route.js` 完成 DOM 渲染后执行；关闭设备通知时本机 `unsubscribe()` 与 Worker 端点清理是分离失败边界，本机状态优先。
- `modules/offline-settings-controller.js` 是设置页缓存 UI 的唯一业务拥有者：按当前用户读取有限整数容量和 `off|wifi` 策略，生成 view model，绑定策略/容量/预设/刷新/下载/分池与全部清理事件，并在 `settings-route.js` 完成模板收集和通用设置事件后显式幂等初始化；`cache-management-view.js` 只渲染 DOM 和转发原生事件，`offline-cache-controller.js` 只提供缓存数据与调度动作。全部清理复用受管理缓存范围，不触及账号、个人设置、草稿、上传队列或容量偏好。
- `modules/admin-storage.js` 是设置页管理员 R2 统计的唯一状态边界：由 `settings-route.js` 在模板挂载后创建，按设置分区激活触发单飞请求；普通成员不请求，切换账号/退出后的迟到结果不得写回。
- `modules/offline-cache-controller.js` 的 `renderCachedPhotoFeed()` 可以在显式非 gallery 深链下先填充隐藏画廊，保证断网应用壳保留缓存内容，再由导航 controller 控制页面显隐。
- `modules/diary-video-layout.js` 管理详情媒体生命周期：普通视频进入日记/VLOG 详情后静音自动播放并保留原生控件，Live Photo 使用静音循环预览；加载、失败、重试、切图和关闭都会清理状态与监听。
- `modules/mood-month-summary-domain.js` 从当前月份和稳定两席派生总数、最多心情、三档趋势、缺口桥接段、确定性罐体素材元数据及真实日期趋势坐标；`modules/mood-jar-physics.js` 负责共享 `360×480` 几何、确定性出生计划、固定步长粒子碰撞、瓶壁/椭圆底约束、休眠和最终布局；`modules/mood-month-summary-view.js` 负责透明圆肚瓶资源层、内腔裁切、原生按钮重播、罐体旁月份控件、数据/视口动效状态机、隐藏路由激活后的布局复查、焦点带触发、单一 rAF 到 transform 的映射、原生 SVG 趋势图、提示、明细和动效降级。`mood-diary-controller.js` 负责请求、缓存、latest-wins、上下文迟到重读、写后 canonical 对齐以及月份 action 的触发模块视口锚点恢复，不监听滚动或操作动画 DOM；月份前后控件复用同一 controller action。
- `modules/comment-thread-domain.js` 是评论树到扁平行的唯一转换边界：保留 root/depth/reply target 语义，稳定处理孤儿、循环和重复 id；`mobile-diary-view.js` 与 `social-controller.js` 只消费该模型并渲染同级 `.photo-comment`。

## 样式快速定位

| 范围 | 样式文件 |
| --- | --- |
| 应用启动开屏、首屏加载态 | `styles/app-splash.css` |
| 顶部分页与日记筛选 | `styles/redesign-foundation.css`, `styles/redesign-components.css`, `styles.css` |
| 设计变量、页面骨架、通用布局 | `styles/redesign-foundation.css` |
| 通用卡片、按钮、弹窗组件 | `styles/redesign-components.css` |
| 发布与编辑表单 | `styles/content-forms.css`, `styles/media-upload.css` |
| 手机日记、阅读器与留言 | `styles/mobile-diary.css`, `styles/diary-reader.css`, `styles/diary-comments.css` |
| 账户与设置弹窗 | `styles/account-dialogs.css` |
| 秘藏相册与筛选 | `styles/secret-gallery.css`, `styles/secret-filters.css` |
| 心愿单与完成弹窗（随心愿路由按需加载） | `styles/wishlist.css` |
| 心情日记 | `styles/mood-diary.css` |
| 购物车 / 想买清单 | `styles/shopping.css` |
| 功能检查和管理界面 | `styles/feature-inspector.css` |

## 事件入口边界

- `app-event-bindings.js`：应用外壳、一级导航控制器入口、工具坞、快捷入口、全局通知事件和控制器装配；不逐个绑定固定导航 ID。
- `app-runtime-assembly.js`：启动入口；只调用共享 runtime 的明确启动边界。
- `app-runtime-controller-assembly.js`：组合共享状态、基础设施、shell、账户、媒体和功能控制器；不持有服务实现、路由选项或启动/PWA 策略。
- `app-runtime-infrastructure.js`：创建后端、仓储、缓存、上传队列、资产服务以及健康/性能监控的基础设施图。
- `app-runtime-state.js`：共享 runtime 状态访问器和受限状态视图。
- `app-runtime-route-assembly.js`：页面控制器注册、路由 controller options、导航/session 和事件绑定。
- `app-runtime-startup.js`：开屏、启动顺序和 PWA install/update 生命周期。
- `app-runtime-feature-assembly.js`：功能控制器及其领域动作分组。
- `app-runtime-feature-bindings.js`：整理功能控制器提供给 shell、媒体和启动边界的跨模块动作桥接。
- `app-runtime-media-assembly.js`：日记、心愿、周末和秘藏媒体查看/详情控制器装配。
- `app-runtime-shell-assembly.js`：外壳、日记流、社交、家庭时间线、工具坞和布局控制器装配。
- `app-runtime-account-assembly.js`：session/lifecycle、账户同步、资料偏好、等级和秘藏 PIN 控制器装配。
- `app-runtime-vlog-mode.js`：VLOG 筛选模式的开关和视图联动。
- `primary-navigation-domain.js` / `primary-navigation-view.js` / `primary-navigation-controller.js`：维护顶部分页注册表、用户/设备配置、可见入口、设置开关/排序和 active/ARIA 状态。
- `settings-shell-controller.js` / `settings-shell-view.js` / `settings-search-domain.js`：维护新版设置中心的打开/关闭、桌面分类 tab、移动端目录与详情切换、搜索定位和焦点恢复；设置项的业务动作仍由各自 controller 提供。
- `diary-gallery-menu-controller.js`：维护桌面日记“更多”菜单的打开/关闭、单菜单约束、外部点击、Escape、方向键和动作分发；通过画廊视图按需加载，避免把非首屏交互控制代码并入主入口。
- `notification-event-bindings.js`：应用外壳的通知铃铛、关闭/遮罩和关闭后焦点回收事件；绑定只执行一次，不依赖设置路由。
- `app-feedback-view.js`：统一即时提示、网络状态和回顶按钮；原生 dialog 打开时把提示 host 放入当前 dialog，并在关闭事件中清理，后续页面提示会自动恢复到 body。
- `content-form-event-bindings.js`：菜谱、心愿、周末、秘藏等内容表单事件；留言 dialog 的表单、颜色和关闭事件由 `app-event-bindings.js` 在应用壳初始化时绑定。
- `settings-event-bindings.js`：设置页账户、家庭、缓存、安全和网络状态事件；全局等级弹窗与通知事件不在设置路由绑定。
- `layout-settings-controller.js`：保存账号作用域的手机单/双列偏好，协调画廊媒体重绘、断点切换和可见日记的滚动锚点恢复；桌面仍使用原有布局。
- `diary-feed-controller.js` / `diary-gallery-view.js`：负责日记卡片数据渲染，以及手机双列封面、单列最多六格宫格和原索引完整相册入口；桌面多图轨道继续留在视图层。
- `media-event-bindings.js`：日记 / VLOG / 秘藏查看器、编辑器、搜索筛选和媒体手势事件；搜索与 tag 结果仍在 gallery 当前页面内更新。
- `diary-search-controller.js`：点击时计流搜索图标后按需加载，管理搜索框展开、输入焦点、Escape 收起及焦点返回；搜索条件及结果仍由日记 feed 管理。
- `modules/routes/mood-diary-route.js`：心情日记路由的懒加载、模板挂载和 controller 生命周期；心情日记自己的点击/表单事件由 `mood-diary-view.js` 委托给 `mood-diary-controller.js`，不回流到 `app.js`。
- `modules/today-mood-controller.js`：首页今日概览的东京自然日查询、两席过滤、独立的桌面本月心情日历查询、缓存优先的后台同步和 loading/error/empty 状态；月度请求不阻塞当天状态，席位只调用共享 overlay，只有日历 CTA 调用 `switchPage("mood")`。
- `modules/today-mood-cache.js`：按用户和自然日读写首页今日心情缓存，并复用已有月度缓存预热当前日期；只提供本地加速，不替代云端 canonical 响应。
- `modules/today-mood-view.js`：只负责首页今日概览 DOM，包括真实昵称、席位形状、首屏立即加载的心情素材、空态/错误态和桌面本月日历缩略网格；首页点击入口由 `today-mood-controller.js` 在懒加载完成后绑定。
- `modules/mood-entry-overlay-controller.js` / `mood-entry-overlay-view.js`：全局唯一的 Picker、编辑和详情边界；管理本人写权限、保存/删除、脏表单、history、滚动和焦点恢复，不依赖 gallery 或 mood 路由 DOM。
- `modules/mood-picker-drag-controller.js`：共享 Picker 的鼠标和触屏拖动、圆形中央接收区命中、松手记录、取消恢复及原生点击抑制。点击和键盘与拖入中央共用 overlay 的新增保存流程。
- `modules/mood-diary-shared.js`：心情枚举、素材元数据、日期/标签标准化、两席解析和排序等首屏与懒加载路由共用的纯规则；不包含月历计算或 DOM。
- `modules/app-navigation-controller.js`：只在首次成功的登录态 gallery 激活且没有显式深链参数时将首屏落到今日概览；后续路由进入、返回和滚动恢复不再由 gallery 视图注入滚动副作用。留言不进入该页面状态机，而由应用壳统一 dialog 打开。

## 修复顺序

1. 先按上表找到控制器或领域模组，确认数据和状态是否正确。
2. 数据正确但显示异常，再检查对应 `*-view.js` 或 CSS。
3. 点击完全无反应，再检查对应 `*-event-bindings.js`。
4. 只有初始化、共享状态桥接或控制器注入出错时才检查 `app.js`。
