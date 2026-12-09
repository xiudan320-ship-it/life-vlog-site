# 黑暗传说独立开发移植交接单

**接手任务**　在新仓库中运行现有 Web 版，让开发者从干净检出完成安装、建角、战斗、保存和刷新续玩。先保留现有玩法、资源路径和云档语义，再开始新功能开发。源仓库核对基线为 `07706be1bc4225c3e34f8ddbbc95b380d9798594`。本单供执行，独立站尚未建立。

## 1. 接件和提取

在源仓库用 `git show -s --oneline 07706be` 确认基线。若从更新的提交开始，用 `git diff --name-status 07706be HEAD` 对照下表补齐变化，并记录实际源提交。只从已跟踪的文件按清单提取。主站工作目录还包含本地配置、日志和部署凭据，勿整目录交付。

| 材料 | 接手动作 |
| --- | --- |
| `monster.html`、`modules/monster/`、`styles/monster.css` | 整组取走。HTML 提供 Canvas、弹窗及按钮 ID，`entry.js` 装配控制器、视图、样式与存档服务。首轮保留目录层级、DOM ID 和 `monster.html` 入口。 |
| `public/monster/` | 整组保留，包括 14 份运行时数据表、`war-view.json`、`assets/`、`engine/`、`provenance.json` 与引擎许可证。Vite 会把内容发布到根路径 `/monster/`。有些资源由引擎和目录 ID 动态查找，静态 import 清单不足以裁剪资源。 |
| `cloudflare-worker/src/monster-save-api.js`、`http-response.js`（同目录）、`cloudflare-worker/schema.d1.sql` 的 `monster_saves` 建表段 | 提取处理器、所用响应工具和建表约束。处理器与前端共用 `modules/monster/save-state.js`，保留相对路径或同步改 import。原表外键指向 `users(id) ON DELETE CASCADE`，先建立独立身份表或按目标身份模型明确对应关系，再建存档表。 |
| `tests/monster-*.mjs`、`tests/fixtures/monster/` | 保留玩法、云档和浏览器用例以及原生对照样本。另取 `tests/fixtures/memory-d1.mjs`、`cloudflare-api-fixture.mjs`（同目录）作改造依据，替换对主站 schema、账号、路由和浏览器启动流程的依赖。 |
| [当前移植范围](../monster-port-status.md)、[样本来源和覆盖范围](../../tests/fixtures/monster/README.md) | 随新库交付。玩法基线是已实现的 Web 版本。继续恢复原版时按对应样本核对；原分析目录和历史压缩包是仓库外材料，需要复现原生证据时向持有人领取。 |
| `package.json`、`pnpm-lock.yaml`、`vite.config.js`、`public/_headers` | 参照原锁定版本重建独立工具链。保留 ESM、Vite、Playwright、axe 和游戏所需响应头；独立仓库生成并提交自己的锁文件。 |

可在源仓库根目录用 PowerShell 导出第一批自包含游戏文件；目标压缩包应使用新文件名。后端和测试装配按下节另取。

```powershell
git archive --format=zip -o ../monster-web-core-07706be.zip 07706be -- monster.html modules/monster styles/monster.css public/monster tests/fixtures/monster
```

**交付材料的边界**　`provenance.json` 记录 APK 7.1（versionCode 55）的来源哈希和 Cocos2d-html5 引擎版本。公开分发前，由负责人分别确认游戏图片、音频、字体、数据和引擎的分发范围，随包保留对应授权依据。引擎许可证只说明引擎部分。

## 2. 先跑通新仓库

1. **建立可构建入口。** 使用 Node 24 和 pnpm，保留 `dev: vite`、`build: vite build`。Vite 的 `build.rollupOptions.input` 首轮只指向 `monster.html`。从域名根路径托管，打开 `/monster.html`。执行 `pnpm install`、`pnpm run build`，检查 `dist/monster.html`、`dist/monster/engine/CCBoot.js` 和 `dist/monster/data/item.json`。后续干净检出使用 `pnpm install --frozen-lockfile`。
2. **换掉主站会话入口。** `entry.js` 目前从 `../app-config.js` 和 `../cloudflare-client.js` 取得端点、会话键、备份库和请求函数，恢复会话后才加载资源。在新库接入独立登录和请求客户端，给 `createMonsterSaveStore` 提供 `request`、`getSession`；按 `save-store.js` 的调用签名支持固定会话请求，保留请求前后账号与令牌检查。同步改 HTML 标题、返回链接、未登录提示、跨标签会话切换监听，以及 `game-view.js`、`save-feedback-view.js` 的 401 返回位置。用新浏览器上下文直接访问游戏，能从未登录状态完成登录并进入游戏。
3. **接入独立云档。** 可沿用 Cloudflare Worker 和 D1。新 Worker 在认证后把服务端识别的用户传给 `handleMonsterSave`，绑定新库的 `DB`，接好 JSON 响应和异常状态映射。开发验收先用内存 D1 和合成会话；实际运行使用独立身份服务及环境配置。原主站首页、照片、家庭业务、整站数据库和发布脚本均无需搬入。
4. **完成第一条玩家路径。** 建角 → 首场战斗 → 结算 → 刷新 → 同账号续玩。核对角色名、进度、奖励和存档 revision。随后检查离线冒险的开始、返回、结算与重载。`offline-runner.js` 用模块 Worker 加载 `monster-offline-worker.js`；确认构建产物、请求路径和 CSP 的 `worker-src` 支持它。
5. **整理目标站构建和网络边界。** 从 `public/_headers` 提取 HTML 与 `/monster/*` 的重新验证策略，并按独立端点调整 CSP；跨域 API 同步配置 Worker 允许来源。原 Vite 配置将游戏排除在主站 Workbox 预缓存外，独立开发首版可直接使用静态托管。检查浏览器网络面板，确认引擎、图集、数据、离线计算代码与存档 API 均来自目标环境。

## 3. 存档接口验收表

| 场景 | 必须观察到的结果 |
| --- | --- |
| 已登录账号首次 GET `/api/monster/save` | 返回本人 `userId`、`revision: 0`、`state: null`、`updatedAt: null` 和 ISO 格式 `serverTime`。已有记录返回实际状态及版本。离线结算取服务器时间。 |
| PUT 同一路径，提交 `{expectedRevision, state}` | 前后端均调用 `validateMonsterSave`。首写由 0 到 1，更新按用户与版本原子比较，成功返回 `userId`、新 `revision`、`updatedAt`。相同版本并发写入只成功一次，另一条返回 409。 |
| 登录过期、切换账号、异常载荷 | 未认证返回 401。账号 B 不能读取或覆盖 A 的数据；请求体或查询串指定用户无效。损坏写入返回 400，超 1 MiB 返回 413。读到损坏状态时提示错误，保留已有数据。 |
| 写失败、重试、重复结算 | 客户端仅在成功后推进版本。临时失败可重试，冲突要求重新载入；离线奖励刷新后只入账一次。 |

**玩家旧档由负责人单独决定。** 独立开发与回归验收使用新库和合成数据即可。若要求正式站承接既有玩家，切换前另行确认账号 ID 映射、存档所有权和切换窗口，再制定数据交割及恢复方案。新域名不会自动获得主站浏览器会话。

## 4. 基线测试与签收

下面的命令在源仓库根目录执行。2026-11-26 使用 Node 24.22.3 实测 33 个专项文件、233 项通过、0 失败、0 跳过。接手人应在新仓库保留这些游戏断言，按同一筛选方式复跑并对照差异。

```powershell
$cases = @(Get-ChildItem tests -Filter 'monster-*.mjs' | Where-Object Name -ne 'monster-browser.mjs' | ForEach-Object FullName)
node --test --test-reporter=tap @cases
```

浏览器回归从构建产物启动。先执行 `pnpm exec playwright install chromium webkit`、`pnpm run build`，再执行原有脚本 `pnpm run test:monster-browser` 和 `pnpm run test:monster-iphone`。后者使用 WebKit 的 iPhone 13 设备模拟。移入独立库时保留这两个脚本名，把 `tests/monster-browser.mjs` 的 Worker 导入、会话键、API 拦截和登录入口指到新实现。主站工具栏、首页资源隔离和 `scripts/workbox-manifest.mjs` 的主站预缓存断言归原仓库；新仓库改验直接访问独立入口。保留游戏操作、响应式、可访问性、无异常请求和保存失败恢复断言。

| 签收方 | 交回的证据 |
| --- | --- |
| 执行人 | 新仓库地址、源及目标提交、安装与启动命令、测试摘要。另一位开发者在干净检出后可重复构建和运行。 |
| 验收人 | 独立预览地址；Chromium 和 WebKit 各一份结果；首战前后及刷新后的状态对照；双账号隔离、并发冲突、失败重试和离线单次结算记录。全部使用合成数据。 |
| 负责人 | 记录目标账号方案、旧档处理决定、资源分发范围，以及是否授权切换主站入口。正式切换另行安排。 |

主站当前入口位于 `index.html` 的游戏快捷按钮和 `modules/app-runtime-config.js` 的工具栏配置。独立预览签收前保留原入口。若以后获准切换，单独提交入口变更，记录切换前的目标和可恢复版本；确认新站读写归属后再处理旧入口及其测试，避免两个站点同时写入同一批玩家存档。
