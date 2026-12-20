import assert from "node:assert/strict";
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, isAbsolute, join, normalize, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { createCloudflareApiFixture, cloudflareFixtureWorkerUrl } from "./fixtures/cloudflare-api-fixture.mjs";

const sourceRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const distRoot = join(sourceRoot, "dist");
assert.ok(existsSync(join(distRoot, "index.html")), "C performance regression requires a built dist directory");

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json; charset=utf-8",
};

const server = createServer((request, response) => {
  const rawPath = decodeURIComponent(new URL(request.url, "http://127.0.0.1").pathname);
  const relativePath = rawPath === "/" ? "index.html" : rawPath.replace(/^\/+/, "");
  const filePath = normalize(join(distRoot, relativePath));
  const safeRelative = relative(distRoot, filePath);
  if (
    safeRelative.startsWith("..") ||
    isAbsolute(safeRelative) ||
    !existsSync(filePath) ||
    !statSync(filePath).isFile()
  ) {
    response.writeHead(404).end("Not found");
    return;
  }
  response.writeHead(200, {
    "Content-Type": contentTypes[extname(filePath).toLowerCase()] || "application/octet-stream",
    "Cache-Control": "no-store",
  });
  createReadStream(filePath).pipe(response);
});

await new Promise((resolveListen, rejectListen) => {
  server.once("error", rejectListen);
  server.listen(0, "127.0.0.1", resolveListen);
});
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;
const pseudoSession = {
  access_token: "fixture-token",
  expires_at: new Date(Date.now() + 3600000).toISOString(),
  user: { id: "fixture-user", user_metadata: { username: "fixture-user" } },
};
const adminPseudoSession = {
  ...pseudoSession,
  user: {
    ...pseudoSession.user,
    user_metadata: { ...pseudoSession.user.user_metadata, username: "xiudan320", login_username: "xiudan320" },
  },
};

function scriptUrls(page) {
  return page.__cScriptUrls || [];
}
async function installFeedMotionMediaFixture(page) {
  await page.addInitScript(() => {
    const mediaSrc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "src");
    const currentSrc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "currentSrc");
    const paused = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "paused");
    const duration = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "duration");
    const isFeedMotion = (element) => element?.classList?.contains("feed-motion-preview");
    const isDiaryDetailMotion = (element) => element?.id === "dialogVideo" || element?.classList?.contains("mobile-diary-video");
    const isFixtureMotion = (element) => isFeedMotion(element) || isDiaryDetailMotion(element);
    const setPaused = (element, value) => {
      Object.defineProperty(element, "paused", { configurable: true, get: () => value });
    };
    Object.defineProperty(HTMLMediaElement.prototype, "src", {
      configurable: true,
      get() {
        return isFixtureMotion(this) && this.__fixtureMotionSrc !== undefined
          ? this.__fixtureMotionSrc
          : mediaSrc?.get?.call(this) || currentSrc?.get?.call(this) || "";
      },
      set(value) {
        if (isFixtureMotion(this)) {
          this.__fixtureMotionSrc = String(value || "");
          return;
        }
        mediaSrc?.set?.call(this, value);
      },
    });
    Object.defineProperty(HTMLMediaElement.prototype, "currentSrc", {
      configurable: true,
      get() {
        return isFixtureMotion(this) ? this.__fixtureMotionSrc || "" : currentSrc?.get?.call(this) || "";
      },
    });
    Object.defineProperty(HTMLMediaElement.prototype, "duration", {
      configurable: true,
      get() {
        if (isFixtureMotion(this) && this.__fixtureMotionDuration !== undefined) return this.__fixtureMotionDuration;
        return duration?.get?.call(this) ?? NaN;
      },
    });
    const nativeRemoveAttribute = Element.prototype.removeAttribute;
    Element.prototype.removeAttribute = function removeAttribute(name) {
      if (name === "src" && isFixtureMotion(this)) this.__fixtureMotionSrc = "";
      return nativeRemoveAttribute.call(this, name);
    };
    const nativeLoad = HTMLMediaElement.prototype.load;
    HTMLMediaElement.prototype.load = function load() {
      if (!isFixtureMotion(this)) return nativeLoad.call(this);
      if (!this.getAttribute("src") && !this.__fixtureMotionSrc) {
        setPaused(this, true);
        Object.defineProperty(this, "networkState", { configurable: true, get: () => HTMLMediaElement.NETWORK_EMPTY });
        return;
      }
      this.__fixtureMotionDuration = this.__fixtureMotionSrc?.includes("fixture-long-video") ? 8.01 : 4;
      queueMicrotask(() => {
        this.dispatchEvent(new Event("loadedmetadata"));
        this.dispatchEvent(new Event("canplay"));
      });
    };
    const nativePlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function play() {
      if (!isFixtureMotion(this)) return nativePlay.call(this);
      setPaused(this, false);
      return Promise.resolve();
    };
    const nativePause = HTMLMediaElement.prototype.pause;
    HTMLMediaElement.prototype.pause = function pause() {
      if (!isFixtureMotion(this)) return nativePause.call(this);
      setPaused(this, true);
    };
    void paused;
  });
}

async function openFixturePage({ viewport, authenticated = true, path = "/", fixtureOptions = {}, session = pseudoSession, secretUnlocked = false, mockFeedMotion = false } = {}) {
  const browserContext = await browser.newContext({ viewport, serviceWorkers: "block" });
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Tokyo" });
  const resolvedFixtureOptions = fixtureOptions.moodDiaries
    ? fixtureOptions
    : { ...fixtureOptions, moodDiaries: [{ id: "fixture-today-mood", user_id: session?.user?.id || "fixture-user", diary_date: today, mood: "happy", content: "", tags: [] }] };
  const fixture = createCloudflareApiFixture(resolvedFixtureOptions);
  await fixture.install(browserContext);
  const page = await browserContext.newPage();
  const errors = [];
  const scripts = [];
  page.__cScriptUrls = scripts;
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    if (request.resourceType() === "script") scripts.push(request.url());
  });
  if (authenticated) {
    await page.addInitScript(({ session: initialSession, secretUnlocked: shouldUnlock }) => {
      localStorage.setItem("life-vlog-cloudflare-auth", JSON.stringify(initialSession));
      if (shouldUnlock) {
        sessionStorage.setItem("life-vlog-secret-unlock:fixture-user", JSON.stringify({ unlockedAt: Date.now(), leftAt: 0 }));
      }
    }, { session, secretUnlocked });
  }
  if (mockFeedMotion) await installFeedMotionMediaFixture(page);
  await page.goto(`${baseUrl}${path}`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#appSplash[hidden]", { state: "attached", timeout: 10000 });
  if (path === "/") {
    await page.waitForSelector(fixtureOptions.photos ? "#gallery .photo-card" : '[data-photo-id="fixture-photo"]', { state: "visible", timeout: 10000 });
  }
  await page.waitForFunction(
    () => performance.getEntriesByName("remote-sync-complete").length > 0,
    null,
    { timeout: 10000 },
  );
  return { browserContext, page, fixture, errors };
}

async function closeFixturePage(result) {
  await result.browserContext.close();
}

async function testAnonymousColdRequestBudget(browser) {
  const browserContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: "block" });
  const fixture = createCloudflareApiFixture();
  await fixture.install(browserContext);
  const page = await browserContext.newPage();
  const requests = new Set();
  const scripts = [];
  const errors = [];
  page.on("request", (request) => {
    requests.add(request.url());
    if (request.resourceType() === "script") scripts.push(request.url());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#appSplash[hidden]", { state: "attached", timeout: 10000 });
  await page.waitForSelector('[data-photo-id="fixture-photo"]', { state: "visible", timeout: 10000 });
  await page.waitForTimeout(250);
  assert.ok(requests.size <= 40, `anonymous cold load made ${requests.size} unique requests`);
  assert.equal(errors.length, 0, `anonymous cold load page errors: ${errors.join(" | ")}`);
  assert.equal(
    scripts.some((url) => /(?:recipes|weekend|wishlist|wardrobe|secret|settings)-route-/.test(url)),
    false,
    `anonymous cold load requested non-gallery route chunks: ${scripts.join("\n")}`
  );
  await browserContext.close();
}

async function testDesktopViewerLazyBoundary(browser) {
  const result = await openFixturePage({ viewport: { width: 1440, height: 900 } });
  try {
    const before = new Set(scriptUrls(result.page));
    await result.page.locator('[data-photo-id="fixture-photo"] .photo-media button').first().click();
    await result.page.waitForSelector("#photoDialog[open]", { state: "attached", timeout: 10000 });
    const loaded = scriptUrls(result.page).filter((url) => !before.has(url));
    assert.equal(loaded.filter((url) => /photo-viewer-controller-/.test(url)).length, 1, "desktop viewer chunk did not load exactly once");
    assert.equal(loaded.filter((url) => /media-gesture-domain-/.test(url)).length, 1, "desktop viewer gesture chunk did not load exactly once");
    assert.equal(loaded.filter((url) => /mobile-diary-controller-/.test(url)).length, 0, "desktop viewer loaded the mobile diary controller");
    assert.equal(loaded.filter((url) => /photo-editor-controller-/.test(url)).length, 0, "desktop viewer loaded the photo editor controller");
    assert.deepEqual(result.errors, [], `desktop viewer page errors: ${result.errors.join(" | ")}`);
  } finally {
    await closeFixturePage(result);
  }
}

async function testMobileDiaryLazyBoundary(browser) {
  const result = await openFixturePage({ viewport: { width: 390, height: 844 } });
  try {
    const before = new Set(scriptUrls(result.page));
    await result.page.locator('[data-photo-id="fixture-photo"] .photo-media button').first().click();
    await result.page.waitForSelector("body.mobile-diary-page-open", { state: "attached", timeout: 10000 });
    const afterDiary = scriptUrls(result.page).filter((url) => !before.has(url));
    assert.equal(afterDiary.filter((url) => /mobile-diary-controller-/.test(url)).length, 1, "mobile diary chunk did not load exactly once");
    assert.equal(afterDiary.filter((url) => /photo-viewer-controller-/.test(url)).length, 0, "mobile diary loaded the viewer before image interaction");
    assert.equal(afterDiary.filter((url) => /photo-editor-controller-/.test(url)).length, 0, "mobile diary loaded the editor before edit interaction");
    await result.page.locator(".mobile-diary-image-button").click();
    await result.page.waitForSelector("#photoDialog[open]", { state: "attached", timeout: 10000 });
    const loaded = scriptUrls(result.page).filter((url) => !before.has(url));
    assert.equal(loaded.filter((url) => /mobile-diary-controller-/.test(url)).length, 1, "mobile diary controller loaded more than once");
    assert.equal(loaded.filter((url) => /photo-viewer-controller-/.test(url)).length, 1, "mobile viewer chunk did not load exactly once");
    assert.equal(loaded.filter((url) => /media-gesture-domain-/.test(url)).length, 1, "mobile viewer gesture chunk did not load exactly once");
    assert.equal(loaded.filter((url) => /photo-editor-controller-/.test(url)).length, 0, "mobile viewer loaded the photo editor controller");
    assert.deepEqual(result.errors, [], `mobile diary page errors: ${result.errors.join(" | ")}`);
  } finally {
    await closeFixturePage(result);
  }
}

async function testSecretSyncDoesNotDependOnRouteController(browser) {
  const result = await openFixturePage({ viewport: { width: 390, height: 844 } });
  try {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const reads = result.fixture.requests.filter(({ method, path }) => method === "GET" && ["/api/table/secret_items", "/api/table/secret_folders"].includes(path));
      if (reads.length >= 2) break;
      await new Promise((resolveDelay) => setTimeout(resolveDelay, 20));
    }
    const secretReads = result.fixture.requests.filter(({ method, path }) => method === "GET" && ["/api/table/secret_items", "/api/table/secret_folders"].includes(path));
    assert.equal(secretReads.length, 2, `gallery sync did not read both secret tables: ${JSON.stringify(secretReads)}`);
    assert.equal(scriptUrls(result.page).some((url) => /secret-route-/.test(url)), false, "gallery sync loaded the secret UI route chunk");
    await result.page.waitForFunction(
      () => !document.querySelector("#globalStatus")?.textContent.includes("缺少：秘藏"),
      null,
      { timeout: 10000 },
    );
    assert.equal((await result.page.locator("#globalStatus").textContent()).includes("秘藏"), false, "gallery reported a secret schema warning after successful reads");
    assert.deepEqual(result.errors, [], `gallery secret sync page errors: ${result.errors.join(" | ")}`);
  } finally {
    await closeFixturePage(result);
  }
}

async function testSecretPhotoViewer(browser) {
  const result = await openFixturePage({
    viewport: { width: 390, height: 844 },
    path: "/?page=secret",
    fixtureOptions: { seedSecretPhoto: true },
    secretUnlocked: true,
  });
  try {
    const page = result.page;
    await page.waitForSelector("#secretPage:not([hidden])");
    await page.locator('[data-secret-album-card="fixture-secret-item"]').click();
    const photo = page.locator('[data-secret-photo="0"]');
    await photo.waitFor({ state: "visible" });
    await photo.click();
    await page.waitForSelector("#photoDialog[open].secret-image-dialog", { state: "attached", timeout: 10000 });
    await page.waitForFunction(() => {
      const image = document.querySelector("#dialogImage");
      return Boolean(image?.getAttribute("src") && !image.classList.contains("is-loading"));
    }, null, { timeout: 10000 });
    const openState = await page.evaluate(() => ({
      dialogOpen: document.querySelector("#photoDialog")?.open,
      secretDialog: document.querySelector("#photoDialog")?.classList.contains("secret-image-dialog"),
      imageSrc: document.querySelector("#dialogImage")?.getAttribute("src") || "",
      statusHidden: document.querySelector("#secretViewerStatus")?.hidden,
    }));
    assert.equal(openState.dialogOpen, true, "secret photo viewer did not open");
    assert.equal(openState.secretDialog, true, "secret photo opened without secret viewer mode");
    assert.ok(openState.imageSrc, "secret photo viewer did not render the image");
    assert.equal(openState.statusHidden, true, "loaded secret photo left a loading status visible");
    await page.keyboard.press("Escape");
    await page.waitForSelector("#photoDialog:not([open])", { state: "attached", timeout: 10000 });
    await page.waitForFunction(
      () => document.activeElement?.matches('[data-secret-photo="0"]'),
      null,
      { timeout: 10000 },
    );
    const closeState = await page.evaluate(() => ({
      htmlLocked: document.documentElement.classList.contains("dialog-scroll-locked"),
      bodyLocked: document.body.classList.contains("dialog-scroll-locked"),
      focusReturned: document.activeElement?.matches('[data-secret-photo="0"]'),
    }));
    assert.equal(closeState.htmlLocked, false, "closing secret viewer left the document scroll locked");
    assert.equal(closeState.bodyLocked, false, "closing secret viewer left the body scroll locked");
    assert.equal(closeState.focusReturned, true, "closing secret viewer did not restore photo focus");
    assert.deepEqual(result.errors, [], `secret photo viewer page errors: ${result.errors.join(" | ")}`);
  } finally {
    await closeFixturePage(result);
  }
}

async function testDynamicDiaryFilters(browser) {
  const result = await openFixturePage({ viewport: { width: 390, height: 844 } });
  try {
    const page = result.page;
    const options = await page.locator("#diaryFilterChips .chip").evaluateAll((buttons) => buttons.map((button) => ({
      value: button.dataset.filter,
      label: button.getAttribute("aria-label") || "",
      pressed: button.getAttribute("aria-pressed"),
    })));
    assert.deepEqual(options.slice(0, 3).map(({ value }) => value), ["全部", "featured7", "favorites"]);
    assert.ok(options.filter(({ value }) => !["全部", "featured7", "favorites"].includes(value)).every(({ label }) => !label.endsWith("，0篇")), "ordinary zero-count category was rendered");

    const filterLayout = await page.locator("#diaryFilterChips").evaluate((row) => {
      const chips = [...row.querySelectorAll(".chip")];
      const rects = chips.map((chip) => chip.getBoundingClientRect());
      const styles = getComputedStyle(row);
      return {
        documentWidth: document.documentElement.scrollWidth,
        viewportWidth: document.documentElement.clientWidth,
        flexWrap: styles.flexWrap,
        overflowX: styles.overflowX,
        scrollWidth: row.scrollWidth,
        clientWidth: row.clientWidth,
        minHeight: Math.min(...rects.map((rect) => rect.height)),
        topRange: rects.length ? Math.max(...rects.map((rect) => rect.top)) - Math.min(...rects.map((rect) => rect.top)) : 0,
      };
    });
    assert.equal(filterLayout.flexWrap, "nowrap", `diary tags should stay on one row: ${JSON.stringify(filterLayout)}`);
    assert.ok(["auto", "scroll"].includes(filterLayout.overflowX), `diary tags should scroll inside their row: ${JSON.stringify(filterLayout)}`);
    assert.ok(filterLayout.scrollWidth > filterLayout.clientWidth, `diary tags should have horizontal overflow inside their row: ${JSON.stringify(filterLayout)}`);
    assert.ok(filterLayout.minHeight >= 44, `diary tags are too small to touch: ${JSON.stringify(filterLayout)}`);
    assert.ok(filterLayout.topRange <= 1, `diary tags wrapped to multiple rows: ${JSON.stringify(filterLayout)}`);
    assert.ok(filterLayout.documentWidth <= filterLayout.viewportWidth + 1, `diary tags caused page overflow: ${JSON.stringify(filterLayout)}`);

    const travel = page.locator('#diaryFilterChips [data-filter="旅行"]');
    await travel.focus();
    await travel.click();
    await page.waitForFunction(() => document.querySelector('#diaryFilterChips [data-filter="旅行"]')?.getAttribute("aria-pressed") === "true");
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.filter), "旅行", "filter redraw did not preserve chip focus");
    assert.deepEqual(await page.locator("#gallery .photo-card").evaluateAll((cards) => cards.map((card) => card.dataset.photoId)), ["fixture-offscreen-photo", "fixture-last-photo"]);

    await page.click("#diarySearchToggle");
    await page.fill("#diarySearchInput", "offscreen");
    await page.waitForFunction(() => document.querySelectorAll("#gallery .photo-card").length === 1);
    assert.equal(await page.locator("#gallery .photo-card").getAttribute("data-photo-id"), "fixture-offscreen-photo", "category and search did not combine with AND semantics");
    assert.equal(result.errors.length, 0, `dynamic filter page errors: ${result.errors.join(" | ")}`);
  } finally {
    await closeFixturePage(result);
  }
}

async function testHomeUiOptimization(browser) {
  const desktop = await openFixturePage({ viewport: { width: 1440, height: 900 } });
  try {
    const page = desktop.page;
    await page.waitForTimeout(800);
    const ownerCard = page.locator('[data-photo-id="fixture-photo"]');
    const ownerTrigger = ownerCard.locator("[data-photo-menu-trigger]");
    assert.equal(await ownerTrigger.count(), 1, "desktop owner diary did not expose one more-menu trigger");
    assert.equal(await ownerCard.locator("[data-favorite-index]").count(), 1, "desktop owner diary lost the always-visible favorite action");

    await ownerTrigger.click();
    const ownerMenu = ownerCard.locator('[role="menu"]');
    await ownerMenu.waitFor({ state: "visible" });
    assert.deepEqual(
      await ownerMenu.locator('[role="menuitem"]').allTextContents(),
      ["编辑", "设为精选", "置顶", "删除"],
      "desktop owner diary menu actions changed",
    );
    await page.keyboard.press("ArrowDown");
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), "编辑", "desktop diary menu did not move focus into the first item");
    await page.keyboard.press("Escape");
    assert.equal(await ownerMenu.isHidden(), true, "desktop diary menu stayed open after Escape");
    await page.waitForFunction(() => document.activeElement?.matches('[data-photo-menu-trigger="fixture-photo"]'), null, { timeout: 2000 });

    const secondOwnerTrigger = page.locator('[data-photo-id="fixture-offscreen-photo"] [data-photo-menu-trigger]');
    await ownerTrigger.click();
    await secondOwnerTrigger.click();
    assert.equal(await ownerMenu.isHidden(), true, "opening a second desktop diary menu left the first menu open");
    assert.equal(await page.locator('[data-photo-id="fixture-offscreen-photo"] [role="menu"]').isVisible(), true, "second desktop diary menu did not open");
    await page.locator("header.topbar").click({ position: { x: 12, y: 12 } });
    assert.equal(await page.locator('[data-photo-id="fixture-offscreen-photo"] [role="menu"]').isHidden(), true, "desktop diary menu did not close on outside click");
    assert.equal(desktop.errors.length, 0, `desktop home UI optimization errors: ${desktop.errors.join(" | ")}`);
  } finally {
    await closeFixturePage(desktop);
  }

  const mobile = await openFixturePage({ viewport: { width: 390, height: 844 } });
  try {
    const page = mobile.page;
    await page.click("#diarySearchToggle");
    await page.waitForSelector("#diarySearchPanel:not([hidden])");
    const mobileLayout = await page.evaluate(() => {
      const dock = document.querySelector("#toolDock");
      const visibleButtons = [...(dock?.querySelectorAll(".tool-dock-button") || [])]
        .filter((button) => !button.hidden && getComputedStyle(button).display !== "none")
        .sort((left, right) => left.getBoundingClientRect().left - right.getBoundingClientRect().left);
      const search = document.querySelector(".diary-search");
      const input = document.querySelector("#diarySearchInput");
      const searchButton = document.querySelector("#clearDiarySearch");
      const rect = (element) => {
        const box = element?.getBoundingClientRect();
        return box ? { width: box.width, height: box.height } : null;
      };
      return {
        tools: visibleButtons.slice(0, 3).map((button) => button.querySelector("strong")?.textContent.trim() || ""),
        toolRects: visibleButtons.slice(0, 3).map(rect),
        menuTriggers: document.querySelectorAll("[data-photo-menu-trigger]").length,
        searchDisplay: search ? getComputedStyle(search).display : "",
        searchHeight: rect(search)?.height || 0,
        inputFontSize: Number.parseFloat(getComputedStyle(input).fontSize),
        inputRect: rect(input),
        clearButtonMinHeight: Number.parseFloat(getComputedStyle(searchButton).minHeight),
        documentWidth: document.documentElement.scrollWidth,
        viewportWidth: document.documentElement.clientWidth,
      };
    });
    assert.deepEqual(mobileLayout.tools, ["时间纪念册", "留言", "图书馆"], `mobile tool order changed: ${JSON.stringify(mobileLayout)}`);
    assert.ok(mobileLayout.toolRects.every(({ width, height }) => width > 0 && height >= 64), `mobile first tools lost their complete card targets: ${JSON.stringify(mobileLayout)}`);
    assert.equal(mobileLayout.menuTriggers, 0, "mobile gallery unexpectedly rendered desktop more-menu triggers");
    assert.equal(mobileLayout.searchDisplay, "grid", `mobile search lost its compact grid: ${JSON.stringify(mobileLayout)}`);
    assert.ok(mobileLayout.searchHeight >= 52, `mobile search became too short: ${JSON.stringify(mobileLayout)}`);
    assert.ok(mobileLayout.inputFontSize >= 16 && mobileLayout.inputRect?.height >= 44, `mobile search input missed the touch/type target: ${JSON.stringify(mobileLayout)}`);
    assert.ok(mobileLayout.clearButtonMinHeight >= 44, `mobile search clear button missed the touch target: ${JSON.stringify(mobileLayout)}`);
    assert.ok(mobileLayout.documentWidth <= mobileLayout.viewportWidth + 1, `mobile home UI overflowed horizontally: ${JSON.stringify(mobileLayout)}`);
    assert.equal(mobile.errors.length, 0, `mobile home UI optimization errors: ${mobile.errors.join(" | ")}`);
  } finally {
    await closeFixturePage(mobile);
  }

  const ordinarySettings = await openFixturePage({ viewport: { width: 390, height: 844 } });
  try {
    const page = ordinarySettings.page;
    await openSettingsFromAccount(page);
    await page.click("#settings-tab-settingsStorage");
    await page.waitForSelector('#settingsDialog[data-mobile-settings-section="settingsStorage"]');
    await page.waitForTimeout(150);
    assert.equal(ordinarySettings.fixture.requests.filter(({ path }) => path === "/api/admin/r2-usage").length, 0, "ordinary settings opened the admin R2 endpoint");
    assert.equal(await page.locator("#adminStorageMeter").isHidden(), true, "ordinary settings exposed the admin R2 card");
  } finally {
    await closeFixturePage(ordinarySettings);
  }

  const adminSettings = await openFixturePage({ viewport: { width: 1440, height: 900 }, session: adminPseudoSession });
  const adminCalls = [];
  try {
    const page = adminSettings.page;
    await page.route("**/api/admin/r2-usage", async (route) => {
      adminCalls.push(route.request().url());
      await route.fulfill({
        status: 200,
        headers: { "access-control-allow-origin": "*", "content-type": "application/json" },
        body: JSON.stringify({ data: { used_bytes: 5 * 1024 * 1024, month_uploaded_bytes: 128 * 1024, capacity_label: "10 GB", object_count: 42, generated_at: "fixture" } }),
      });
    });
    await openSettingsFromAccount(page);
    assert.equal(adminCalls.length, 0, "admin R2 usage loaded before the storage section was opened");
    await page.locator("#settings-tab-settingsStorage").click();
    await page.waitForFunction(() => document.querySelector("#adminStorageUsed")?.textContent.includes("5.00 MB"), null, { timeout: 5000 });
    assert.equal(adminCalls.length, 1, `admin R2 usage was requested ${adminCalls.length} times after one section activation`);
    assert.match(await page.locator("#adminStorageMonth").textContent(), /128 KB/);
    assert.match(await page.locator("#adminStorageStatus").textContent(), /42 个对象/);
    assert.equal(adminSettings.errors.length, 0, `admin settings errors: ${adminSettings.errors.join(" | ")}`);
  } finally {
    await closeFixturePage(adminSettings);
  }
}

async function testFeedMediaRetryLifecycle(browser) {
  const result = await openFixturePage({ viewport: { width: 390, height: 844 } });
  try {
    const page = result.page;
    await page.locator("#feedLoader").scrollIntoViewIfNeeded();
    await page.waitForFunction(
      () => document.querySelector("#feedLoader")?.classList.contains("complete"),
      null,
      { timeout: 10000 },
    );
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    const image = page.locator('[data-photo-id="fixture-photo"] img.feed-image').first();
    const shell = page.locator('[data-photo-id="fixture-photo"] .feed-media-shell').first();
    await image.evaluate((element) => {
      element.dataset.canonicalSrc = "/__fixture-media/retry-fail.jpg";
      element.src = element.dataset.canonicalSrc;
    });
    await page.waitForFunction(
      () => document.querySelector('[data-photo-id="fixture-photo"] .feed-media-shell')?.dataset.mediaState === "error",
      null,
      { timeout: 10000 },
    );
    const retry = shell.locator("[data-media-retry]");
    assert.equal(await retry.isHidden(), false, "first failed image did not expose retry");
    await retry.click();
    await page.waitForFunction(
      () => document.querySelector('[data-photo-id="fixture-photo"] .feed-media-shell')?.dataset.mediaState === "error",
      null,
      { timeout: 10000 },
    );
    assert.equal(await retry.isHidden(), false, "repeated image failure lost the retry action");
    assert.equal(await image.evaluate((element) => element.classList.contains("is-loaded")), false);
    assert.equal(result.errors.length, 0, `repeated image retry page errors: ${result.errors.join(" | ")}`);
  } finally {
    await closeFixturePage(result);
  }
}

function createDiaryGridFixturePhotos() {
  const fixtureSvg = (index) => {
    const colors = ["#d9c2a3", "#94b886", "#d7866e", "#8daec2", "#d0b3dc", "#d8ca7e"];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" id="fixture-${index}"><rect width="640" height="480" fill="${colors[index % colors.length]}"/></svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
  };
  const photo = (id, count, order) => {
    const images = Array.from({ length: count }, (_, index) => {
      const image = {
        type: "image",
        image_url: fixtureSvg(index + order),
        thumbnail_url: fixtureSvg(index + order),
        width: index % 2 ? 600 : 640,
        height: index % 2 ? 900 : 480,
      };
      if (id === "fixture-grid-count-3" && index === 1) {
        image.type = "live";
        image.motion_url = "/__fixture-media/fixture-grid-live.mov";
      }
      if (id === "fixture-grid-count-10" && index === 3) {
        image.type = "video";
        image.video_url = "/__fixture-media/fixture-grid-video.mp4";
      }
      return image;
    });
    const note = count
      ? `Grid fixture ${count} ${count === 1 ? "image" : "images"}<!--life-vlog-media:${encodeURIComponent(JSON.stringify(images))}-->`
      : "Grid fixture without photos";
    return {
      id,
      user_id: "fixture-user",
      category: "日常",
      title: `宫格 fixture ${count} 张`,
      note,
      image_url: "",
      thumbnail_url: "",
      type: "image",
      created_at: new Date(Date.UTC(2040, 0, 10 - order)).toISOString(),
      taken_at: new Date(Date.UTC(2040, 0, 10 - order)).toISOString(),
      is_public: true,
    };
  };
  return [
    {
      id: "fixture-photo",
      user_id: "fixture-user",
      category: "日常",
      title: "Fixture diary",
      note: "Only synthetic release regression data",
      image_url: fixtureSvg(0),
      thumbnail_url: fixtureSvg(0),
      type: "image",
      created_at: "2030-01-01T00:00:00.000Z",
      taken_at: "2030-01-01T00:00:00.000Z",
      is_public: true,
    },
    ...[0, 1, 2, 3, 4, 5, 6, 7, 10].map((count, order) => photo(`fixture-grid-count-${count}`, count, order)),
  ];
}

async function testMobileDiaryGridAndDesktopRail(browser) {
  const result = await openFixturePage({
    viewport: { width: 390, height: 844 },
    fixtureOptions: { photos: createDiaryGridFixturePhotos() },
    mockFeedMotion: true,
  });
  try {
    const page = result.page;
    await page.locator("#feedLoader").scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelectorAll("#gallery .photo-card").length >= 10, null, { timeout: 10000 });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    assert.equal(await page.evaluate(() => document.body.dataset.mobileFeedLayout), "double", "unset diary layout did not keep the double-column default");

    const doubleCounts = await page.evaluate(() => Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7, 10].map((count) => {
      const card = document.querySelector(`[data-photo-id="fixture-grid-count-${count}"]`);
      return [count, {
        media: card?.querySelectorAll(":scope > .photo-open .photo-media").length || 0,
        cover: card?.querySelectorAll(".photo-media.double-cover .feed-media-shell").length || 0,
        images: card?.querySelectorAll(".photo-media img.feed-image").length || 0,
        countText: card?.querySelector(".photo-media-count")?.textContent || "",
        motionSources: card?.querySelectorAll("img.feed-image[data-motion-src]").length || 0,
      }];
    })));
    assert.deepEqual(doubleCounts[0], { media: 0, cover: 0, images: 0, countText: "", motionSources: 0 });
    assert.deepEqual(doubleCounts[1], { media: 1, cover: 0, images: 1, countText: "", motionSources: 0 });
    for (const count of [2, 3, 4, 5, 6, 7, 10]) {
      assert.equal(doubleCounts[count].cover, 1, `${count}-image double layout did not render one cover`);
      assert.equal(doubleCounts[count].images, 1, `${count}-image double layout loaded hidden album thumbnails`);
      assert.equal(doubleCounts[count].countText, `${count} 张`, `${count}-image cover lost its total count`);
      assert.equal(doubleCounts[count].motionSources, 0, `${count}-image double layout loaded a hidden motion source`);
    }
    assert.equal(doubleCounts[2].media, 1);

    const initialCover = page.locator('[data-photo-id="fixture-grid-count-10"] .photo-media.double-cover .feed-media-shell > button');
    await initialCover.click();
    await page.waitForFunction(() => !document.querySelector(".mobile-diary-page")?.hidden);
    assert.equal(await page.locator(".mobile-diary-count").textContent(), "1 / 10", "double-column cover did not open the first image");
    assert.equal(await page.locator(".mobile-diary-thumbs button").count(), 10, "double-column cover did not expose the full album");
    await page.click(".mobile-diary-close");
    await page.waitForFunction(() => document.querySelector(".mobile-diary-page")?.hidden);

    await openSettingsFromAccount(page);
    await page.click("#settings-tab-settingsAppearance");
    await page.waitForSelector('#settingsDialog[data-mobile-settings-section="settingsAppearance"]', { state: "attached" });
    const viewportAnchor = await page.evaluate(() => {
      const card = [...document.querySelectorAll("#gallery .photo-card")].find((entry) => {
        const rect = entry.getBoundingClientRect();
        return rect.bottom > 0 && rect.top < window.innerHeight;
      });
      return card ? { photoId: card.dataset.photoId, top: card.getBoundingClientRect().top } : null;
    });
    assert.ok(viewportAnchor, "settings did not retain a visible diary position for layout switching");
    assert.equal(await page.locator('[name="mobileFeedLayout"][value="double"]').isChecked(), true);
    assert.equal(await page.getByRole("radio", { name: "单列" }).count(), 1, "single layout choice has no accessible name");
    assert.equal(await page.getByRole("radio", { name: "双列" }).count(), 1, "double layout choice has no accessible name");
    const controlMetrics = await page.locator(".settings-feed-layout-options label").evaluateAll((labels) => labels.map((label) => {
      const rect = label.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    }));
    assert.ok(controlMetrics.every(({ width, height }) => width >= 44 && height >= 44), `layout choices missed the touch target: ${JSON.stringify(controlMetrics)}`);
    await page.locator("#settingsFeedLayoutButton").screenshot({ path: join(sourceRoot, "tests", "mobile-diary-layout-setting.png") });
    await page.locator('[name="mobileFeedLayout"][value="double"]').focus();
    await page.keyboard.press("ArrowLeft");
    assert.equal(await page.evaluate(() => document.body.dataset.mobileFeedLayout), "single", "single-column selection did not apply immediately");
    await page.click("#closeSettingsDialog");
    await page.waitForFunction(() => !document.querySelector("#settingsDialog")?.open);
    await page.waitForTimeout(100);
    const anchor = page.locator(`[data-photo-id="${viewportAnchor.photoId}"]`);
    const anchorTopAfter = await anchor.evaluate((card) => card.getBoundingClientRect().top);
    const anchorPosition = await page.evaluate((photoId) => {
      const card = [...document.querySelectorAll("#gallery .photo-card")].find((entry) => entry.dataset.photoId === photoId);
      return {
        scrollY: window.scrollY,
        pageYOffset: window.pageYOffset,
        bodyPosition: getComputedStyle(document.body).position,
        bodyTop: getComputedStyle(document.body).top,
        rootScrollTop: document.documentElement.scrollTop,
        rootScrollHeight: document.documentElement.scrollHeight,
        viewportHeight: document.documentElement.clientHeight,
        cardTop: card?.getBoundingClientRect().top,
        settingsOpen: document.querySelector("#settingsDialog")?.open,
      };
    }, viewportAnchor.photoId);
    assert.ok(Math.abs(anchorTopAfter - viewportAnchor.top) < 60, `layout re-render lost the visible diary anchor: ${viewportAnchor.top} -> ${anchorTopAfter}; ${JSON.stringify(anchorPosition)}; errors=${JSON.stringify(result.errors)}`);

    for (const count of [2, 3, 4, 5, 6, 7, 10]) {
      const card = page.locator(`[data-photo-id="fixture-grid-count-${count}"]`);
      const grid = card.locator(".photo-media-grid");
      const expectedShape = count > 6 ? "count-7-plus" : `count-${count}`;
      assert.equal(await grid.count(), 1, `${count}-image single layout did not render a grid`);
      assert.equal(await grid.evaluate((element) => [...element.classList].find((name) => name.startsWith("count-"))), expectedShape);
      assert.equal(await card.locator(".feed-media-grid-item").count(), Math.min(count, 6));
      const mediaCount = await card.locator(".photo-media-grid .feed-media-shell").count();
      assert.equal(mediaCount, Math.min(count, 6), `${count}-image grid created duplicate hidden media DOM`);
      if (count > 6) {
        assert.equal((await card.locator(".feed-media-grid-more").textContent()).trim(), `+${count - 6}`);
        assert.equal(await card.locator(".feed-media-grid-more").getAttribute("aria-label"), `查看全部 ${count} 张图片，从第 6 张开始`);
      }
    }
    assert.equal(await page.locator('[data-photo-id="fixture-grid-count-0"] .photo-media').count(), 0, "zero-image diary rendered a media placeholder");
    assert.equal(await page.locator('[data-photo-id="fixture-grid-count-1"] .photo-media.single').count(), 1, "single image did not keep its large preview");
    assert.equal(await page.locator('[data-photo-id="fixture-grid-count-3"] .multi-motion-dot').count(), 1, "single grid lost its Live Photo marker");
    assert.equal(await page.locator('[data-photo-id="fixture-grid-count-3"] img.feed-image[data-motion-src]').count(), 1, "single grid lost its deferred Live Photo source");

    const cellMetrics = await page.locator('[data-photo-id="fixture-grid-count-6"] .feed-media-grid-item').evaluateAll((cells) => {
      const grid = cells[0]?.parentElement;
      const gridStyle = grid && getComputedStyle(grid);
      return {
        grid: grid && {
          width: grid.getBoundingClientRect().width,
          height: grid.getBoundingClientRect().height,
          columns: gridStyle.gridTemplateColumns,
          rows: gridStyle.gridTemplateRows,
          aspectRatio: gridStyle.aspectRatio,
        },
        cells: cells.map((cell) => {
      const rect = cell.getBoundingClientRect();
      const image = cell.querySelector("img.feed-image");
      return {
        width: rect.width,
        height: rect.height,
        left: rect.left,
        top: rect.top,
        fit: getComputedStyle(image).objectFit,
        transform: getComputedStyle(image).transform,
        imageWidth: image.getBoundingClientRect().width,
        imageHeight: image.getBoundingClientRect().height,
      };
        }),
      };
    });
    assert.ok(cellMetrics.cells.every(({ width, height }) => Math.abs(width - height) < 8), `single grid cells are not square: ${JSON.stringify(cellMetrics)}`);
    assert.ok(cellMetrics.cells.every(({ fit, imageWidth, imageHeight, width, height }) => fit === "contain" && imageWidth <= width + 1 && imageHeight <= height + 1), `single grid cropped or overflowed a thumbnail: ${JSON.stringify(cellMetrics)}`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true, "single grid caused horizontal page overflow at 390px");
    const gridTen = page.locator('[data-photo-id="fixture-grid-count-10"]');
    for (let index = 0; index < 6; index += 1) {
      await gridTen.locator(".feed-media-grid-item").nth(index).scrollIntoViewIfNeeded();
      await page.waitForFunction((imageIndex) => document.querySelector(`[data-photo-id="fixture-grid-count-10"] .feed-media-grid-item:nth-child(${imageIndex + 1}) .feed-media-shell`)?.dataset.mediaState === "loaded", index, { timeout: 5000 });
    }
    await page.locator('[data-photo-id="fixture-grid-count-10"]').screenshot({ path: join(sourceRoot, "tests", "mobile-diary-grid-single.png") });

    await page.evaluate(() => document.documentElement.dataset.textScale = "xlarge");
    for (const width of [375, 430, 768, 844]) {
      await page.setViewportSize({ width, height: width === 844 ? 390 : width === 768 ? 900 : 844 });
      await page.waitForFunction(() => document.querySelector('[data-photo-id="fixture-grid-count-10"] .photo-media-grid'), null, { timeout: 5000 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true, `single grid caused horizontal overflow at ${width}px`);
      assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector("#gallery")).gridTemplateColumns.split(" ").filter(Boolean).length), 1, `single mode lost its column at ${width}px`);
    }
    await page.evaluate(() => document.documentElement.dataset.textScale = "standard");
    for (const width of [1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForFunction(() => document.querySelector('[data-photo-id="fixture-grid-count-10"] .photo-media.rail'), null, { timeout: 5000 });
      const desktopLayout = await page.evaluate(() => ({
        columns: getComputedStyle(document.querySelector("#gallery")).gridTemplateColumns.split(" ").filter(Boolean).length,
        rails: document.querySelectorAll("#gallery .photo-media.rail").length,
        grid: document.querySelectorAll("#gallery .photo-media-grid").length,
        width: document.documentElement.scrollWidth,
        viewport: document.documentElement.clientWidth,
      }));
      assert.equal(desktopLayout.columns, 4, `${width}px desktop gallery lost its four columns: ${JSON.stringify(desktopLayout)}`);
      assert.ok(desktopLayout.rails > 0 && desktopLayout.grid === 0, `${width}px desktop media rail changed: ${JSON.stringify(desktopLayout)}`);
      assert.ok(desktopLayout.width <= desktopLayout.viewport + 1, `${width}px desktop layout overflowed: ${JSON.stringify(desktopLayout)}`);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => document.querySelector('[data-photo-id="fixture-grid-count-10"] .photo-media-grid'), null, { timeout: 5000 });
    await gridTen.locator(".feed-media-grid-item:nth-child(3) .feed-media-shell > button").click();
    await page.waitForFunction(() => !document.querySelector(".mobile-diary-page")?.hidden);
    assert.equal(await page.locator(".mobile-diary-count").textContent(), "3 / 10", "third grid item opened the wrong album index");
    await page.click(".mobile-diary-close");
    await page.waitForFunction(() => document.querySelector(".mobile-diary-page")?.hidden);
    await gridTen.locator(".feed-media-grid-more").click();
    await page.waitForFunction(() => !document.querySelector(".mobile-diary-page")?.hidden);
    assert.equal(await page.locator(".mobile-diary-count").textContent(), "6 / 10", "+N did not open the sixth original image");
    assert.equal(await page.locator(".mobile-diary-thumbs button").count(), 10, "+N hid images after the sixth preview");
    await page.click("[data-mobile-diary-open-image]");
    await page.waitForSelector("#photoDialog[open].mobile-diary-image-viewer", { state: "attached" });
    assert.equal(await page.locator("#dialogMeta").textContent(), "6 / 10", "full viewer did not retain the sixth index");
    const viewerRect = await page.locator("#photoDialog .dialog-media").boundingBox();
    const swipeStartX = viewerRect.x + viewerRect.width * 0.72;
    const swipeY = viewerRect.y + viewerRect.height * 0.5;
    await page.mouse.move(swipeStartX, swipeY);
    await page.mouse.down();
    await page.mouse.move(swipeStartX - 100, swipeY, { steps: 5 });
    await page.mouse.up();
    await page.waitForFunction(() => document.querySelector("#dialogImage")?.alt.endsWith(" 7"), null, { timeout: 3000 });
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("#photoDialog")?.hasAttribute("open"));
    assert.equal(await page.locator(".mobile-diary-count").textContent(), "7 / 10", "the full album could not continue past the sixth image");
    await page.click(".mobile-diary-close");
    await page.waitForFunction(() => document.querySelector(".mobile-diary-page")?.hidden);

    const failedImage = gridTen.locator(".feed-media-grid-item:nth-child(6) img.feed-image");
    await failedImage.evaluate((image) => {
      image.dataset.canonicalSrc = "/__fixture-media/mobile-grid-retry-fail.jpg";
      image.src = image.dataset.canonicalSrc;
    });
    const failedCell = gridTen.locator(".feed-media-grid-item:nth-child(6) .feed-media-shell");
    await page.waitForFunction(() => document.querySelector('[data-photo-id="fixture-grid-count-10"] .feed-media-grid-item:nth-child(6) .feed-media-shell')?.dataset.mediaState === "error", null, { timeout: 10000 });
    await failedCell.locator("[data-media-retry]").click();
    await page.waitForFunction(() => document.querySelector('[data-photo-id="fixture-grid-count-10"] .feed-media-grid-item:nth-child(6) .feed-media-shell')?.dataset.mediaState === "error", null, { timeout: 10000 });
    assert.equal(await page.locator(".mobile-diary-page:not([hidden])").count(), 0, "retrying a failed grid thumbnail opened the diary");
    assert.equal(await page.locator("#photoDialog[open]").count(), 0, "retrying a failed grid thumbnail opened the image viewer");
    await gridTen.locator(".feed-media-grid-more").click();
    await page.waitForFunction(() => !document.querySelector(".mobile-diary-page")?.hidden);
    assert.equal(await page.locator(".mobile-diary-count").textContent(), "6 / 10", "failed sixth preview blocked the full album entry");
    await page.click(".mobile-diary-close");
    await page.waitForFunction(() => document.querySelector(".mobile-diary-page")?.hidden);

    await openSettingsFromAccount(page);
    await page.click("#settings-tab-settingsAppearance");
    await page.waitForSelector('#settingsDialog[data-mobile-settings-section="settingsAppearance"]', { state: "attached" });
    await page.locator(".settings-feed-layout-options label").nth(1).click();
    await page.click("#closeSettingsDialog");
    await page.waitForFunction(() => document.body.dataset.mobileFeedLayout === "double");
    assert.equal(await gridTen.locator(".photo-media.double-cover .feed-media-shell").count(), 1, "switching to double did not immediately restore the cover");
    assert.equal(await gridTen.locator(".photo-media img.feed-image").count(), 1, "double layout kept grid thumbnails mounted");
    await gridTen.locator(".photo-media.double-cover").scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('[data-photo-id="fixture-grid-count-10"] .photo-media.double-cover .feed-media-shell')?.dataset.mediaState === "loaded", null, { timeout: 5000 });
    await page.waitForTimeout(350);
    const doubleCoverState = await gridTen.locator(".photo-media.double-cover .feed-image").evaluate((image) => ({
      className: image.className,
      opacity: getComputedStyle(image).opacity,
      naturalWidth: image.naturalWidth,
      box: image.getBoundingClientRect().toJSON(),
      containerBox: image.closest(".photo-media.double-cover")?.getBoundingClientRect().toJSON(),
      shell: image.closest(".feed-media-shell")?.dataset.mediaState,
    }));
    assert.ok(doubleCoverState.className.includes("is-loaded") && doubleCoverState.naturalWidth > 0, "double layout cover image did not finish loading");
    assert.equal(doubleCoverState.opacity, "1", "double layout cover image remained transparent");
    assert.ok(Math.abs(doubleCoverState.box.height - doubleCoverState.containerBox.height) < 1, "double layout cover image did not fill its aspect-ratio container");
    assert.ok(Math.abs(doubleCoverState.containerBox.width / doubleCoverState.containerBox.height - 4 / 3) < 0.02, "double layout cover did not retain its image aspect ratio");
    await gridTen.evaluate((card) => window.scrollTo({ top: window.scrollY + card.getBoundingClientRect().top - 160, behavior: "instant" }));
    await page.waitForTimeout(100);
    await gridTen.screenshot({ path: join(sourceRoot, "tests", "mobile-diary-grid-double.png") });
    assert.deepEqual(result.errors, [], `mobile diary grid browser errors: ${result.errors.join(" | ")}`);
  } finally {
    await closeFixturePage(result);
  }
}

async function openSettingsFromAccount(page) {
  await page.click("#avatarButton");
  await page.click("#accountSettingsButton");
  await page.waitForSelector("#settingsDialog[open]", { state: "attached", timeout: 10000 });
}

async function testSettingsRegistryInteractions(browser) {
  const mobile = await openFixturePage({ viewport: { width: 390, height: 844 } });
  try {
    const page = mobile.page;
    await openSettingsFromAccount(page);
    assert.equal(await page.locator("#settingsDialog [data-settings-section]").count(), 5);
    assert.equal(await page.locator("[data-settings-nav]").getAttribute("role"), null, "mobile settings retained tablist semantics");

    const initialLayout = await page.evaluate(() => {
      const dialog = document.querySelector("#settingsDialog");
      const sidebar = dialog?.querySelector(".settings-sidebar");
      const content = dialog?.querySelector(".settings-content");
      const close = dialog?.querySelector("#closeSettingsDialog");
      const rect = (element) => {
        if (!element) return null;
        const box = element.getBoundingClientRect();
        return { width: box.width, right: box.right, bottom: box.bottom };
      };
      return {
        viewportWidth: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        dialog: rect(dialog),
        sidebar: rect(sidebar),
        content: rect(content),
        close: rect(close),
        sidebarDisplay: sidebar ? getComputedStyle(sidebar).display : "none",
        contentDisplay: content ? getComputedStyle(content).display : "none",
      };
    });
    assert.ok(initialLayout.dialog?.width <= initialLayout.viewportWidth, "mobile settings dialog exceeded the viewport");
    assert.ok(initialLayout.documentWidth <= initialLayout.viewportWidth, "mobile settings created horizontal overflow");
    assert.equal(initialLayout.sidebarDisplay, "grid", "mobile settings category list is not visible");
    assert.equal(initialLayout.contentDisplay, "none", "mobile settings opened a hidden child panel");
    assert.ok(initialLayout.sidebar?.right <= initialLayout.dialog?.right + 1, "mobile settings category list overflowed its dialog");
    assert.ok(initialLayout.close?.bottom < initialLayout.sidebar?.bottom, "mobile settings close control is not in the dialog");
    assert.equal(await page.locator("[data-settings-search-results]").getAttribute("role"), null, "settings results exposed an unsupported listbox role");

    await page.fill("#settingsSearchInput", "密码");
    await page.waitForSelector('[data-settings-search-result="changePasswordButton"]', { state: "visible" });
    assert.equal(await page.locator('[data-settings-search-result="changePasswordButton"]').getAttribute("role"), null, "settings result button exposed an unsupported option role");
    assert.equal(
      await page.locator('[data-settings-search-result="changePasswordButton"] small').textContent(),
      "账户与安全 · 更新账户登录密码",
      "settings search result did not expose its category and description"
    );
    await page.click('[data-settings-search-result="changePasswordButton"]');
    await page.waitForSelector('#settingsDialog[data-mobile-settings-section="settingsAccount"]');
    await page.waitForFunction(() => document.activeElement?.id === "changePasswordButton");
    assert.equal(await page.locator("#changePasswordButton").isVisible(), true, "settings search result did not reveal its target");
    await page.click("[data-settings-back]");
    await page.waitForFunction(() => !document.querySelector("#settingsDialog")?.dataset.mobileSettingsSection);
    await page.click("#settingsSearchClear");
    await page.waitForFunction(() => document.querySelector("[data-settings-search-results]")?.hidden === true);
    await page.waitForFunction(() => !document.querySelector("#settingsDialog")?.dataset.settingsSearchActive);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.evaluate(() => {
      const target = document.querySelector("#settingsInstallApp");
      if (!target) return;
      target.dataset.testScrollBehavior = "";
      target.scrollIntoView = (options) => {
        target.dataset.testScrollBehavior = options?.behavior || "";
      };
    });
    await page.fill("#settingsSearchInput", "安装");
    await page.waitForSelector('[data-settings-search-result="settingsInstallApp"]', { state: "visible" });
    await page.click('[data-settings-search-result="settingsInstallApp"]');
    await page.waitForSelector('#settingsDialog[data-mobile-settings-section="settingsAppearance"]');
    await page.waitForFunction(() => document.activeElement?.id === "settingsInstallApp");
    const installFocusState = await page.evaluate(() => {
      const target = document.querySelector("#settingsInstallApp");
      return {
        activeId: document.activeElement?.id || "",
        tabIndex: target?.getAttribute("tabindex") || "",
        buttonHidden: document.querySelector("#installAppButton")?.hidden ?? false,
        scrollBehavior: target?.dataset.testScrollBehavior || "",
      };
    });
    assert.equal(installFocusState.activeId, "settingsInstallApp", "hidden install action did not focus its visible settings row");
    assert.equal(installFocusState.tabIndex, "-1", "hidden install action did not make its fallback row focusable");
    assert.equal(installFocusState.buttonHidden, true, "install fixture unexpectedly exposed the install button");
    assert.equal(installFocusState.scrollBehavior, "auto", "settings search ignored reduced-motion scrolling");
    await page.click("[data-settings-back]");
    await page.waitForFunction(() => !document.querySelector("#settingsDialog")?.dataset.mobileSettingsSection);
    await page.click("#settingsSearchClear");
    await page.waitForFunction(() => document.querySelector("[data-settings-search-results]")?.hidden === true);

    await page.click("#settings-tab-settingsTools");
    await page.waitForSelector('#settingsDialog[data-mobile-settings-section="settingsTools"]');
    assert.equal(await page.locator(".settings-sidebar").isVisible(), false);
    assert.equal(await page.locator("#settingsTools").isVisible(), true);
    assert.ok(await page.locator("#settingsToolOrderList [data-tool-order-move]").count() > 0, "mobile tools settings did not render tool order controls");
    assert.equal(mobile.errors.length, 0, `mobile tools settings emitted page errors: ${mobile.errors.join(" | ")}`);
    await page.click("[data-settings-back]");
    await page.waitForFunction(() => !document.querySelector("#settingsDialog")?.dataset.mobileSettingsSection);
    assert.equal(await page.evaluate(() => document.activeElement?.id), "settings-tab-settingsTools", "mobile tools back did not restore category focus");

    await page.click("#settings-tab-settingsStorage");
    await page.waitForSelector('#settingsDialog[data-mobile-settings-section="settingsStorage"]');
    assert.equal(await page.locator(".settings-sidebar").isVisible(), false);
    assert.equal(await page.locator("#settingsStorage").isVisible(), true);
    const cacheLimitSummary = await page.locator("#settingsCacheLimitValue").textContent();
    assert.match(cacheLimitSummary || "", /^日记 \d+ MB · 秘藏 \d+ MB$/, `cache capacity summary is invalid: ${cacheLimitSummary}`);
    assert.equal((cacheLimitSummary || "").includes("undefined"), false, "cache capacity summary exposed an undefined limit");
    assert.equal(await page.locator("#settingsStorage [data-performance-copy]").count(), 1);
    assert.equal(await page.locator("#settingsStorage [data-run-diagnostics]").count(), 1);
    const childLayout = await page.evaluate(() => {
      const dialog = document.querySelector("#settingsDialog");
      const content = dialog?.querySelector(".settings-content");
      const header = dialog?.querySelector(".settings-mobile-header");
      const close = dialog?.querySelector("#closeSettingsDialog");
      const heading = header?.querySelector("h3");
      const back = header?.querySelector("[data-settings-back]");
      const rect = (element) => {
        if (!element) return null;
        const box = element.getBoundingClientRect();
        return { top: box.top, right: box.right, bottom: box.bottom, width: box.width };
      };
      return {
        viewportWidth: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        dialog: rect(dialog),
        content: rect(content),
        header: rect(header),
        heading: rect(heading),
        back: rect(back),
        close: rect(close),
        contentDisplay: content ? getComputedStyle(content).display : "none",
        headerDisplay: header ? getComputedStyle(header).display : "none",
        contentClientWidth: content?.clientWidth || 0,
        contentScrollWidth: content?.scrollWidth || 0,
      };
    });
    assert.ok(childLayout.dialog?.width <= childLayout.viewportWidth, "mobile settings child dialog exceeded the viewport");
    assert.ok(childLayout.documentWidth <= childLayout.viewportWidth, "mobile settings child panel created horizontal overflow");
    assert.equal(childLayout.contentDisplay, "block", "mobile settings child content did not fill the dialog");
    assert.equal(childLayout.headerDisplay, "flex", "mobile settings child header is not visible");
    assert.ok(childLayout.content?.width > 300, "mobile settings child content was squeezed into a desktop grid column");
    assert.ok(childLayout.contentScrollWidth <= childLayout.contentClientWidth + 1, "mobile settings child content overflowed horizontally");
    assert.ok(childLayout.heading?.top >= childLayout.close?.bottom - 1, "mobile settings child title is covered by the close control");
    assert.ok(childLayout.back?.top >= childLayout.close?.bottom - 1, "mobile settings back control is covered by the close control");
    await page.click("[data-settings-back]");
    await page.waitForFunction(() => !document.querySelector("#settingsDialog")?.dataset.mobileSettingsSection);
    assert.equal(await page.evaluate(() => document.activeElement?.id), "settings-tab-settingsStorage", "mobile settings back did not restore category focus");

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForFunction(() => (
      document.querySelector("[data-settings-nav]")?.getAttribute("role") === "tablist"
      && document.querySelector("#settings-tab-settingsStorage")?.getAttribute("role") === "tab"
      && document.querySelector("#settings-tab-settingsStorage")?.getAttribute("aria-selected") === "true"
      && document.querySelector("#settings-tab-settingsStorage")?.getAttribute("tabindex") === "0"
    ));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => (
      document.querySelector("[data-settings-nav]")?.getAttribute("role") === null
      && document.querySelector("#settings-tab-settingsStorage")?.getAttribute("role") === null
      && document.querySelector("#settings-tab-settingsStorage")?.getAttribute("tabindex") === null
      && document.querySelector("#settings-tab-settingsStorage")?.getAttribute("aria-selected") === null
    ));
    await page.click("#settings-tab-settingsStorage");
    await page.waitForSelector('#settingsDialog[data-mobile-settings-section="settingsStorage"]');
    const policyButton = page.locator("#mediaCachePolicyButton");
    assert.equal(await policyButton.getAttribute("aria-pressed"), "true", "automatic cache did not render its enabled state");
    await policyButton.click();
    await page.waitForFunction(
      () => (
        document.querySelector("#mediaCachePolicyButton em")?.textContent === "已关闭"
        && document.querySelector("#mediaCachePolicyButton")?.getAttribute("aria-pressed") === "false"
      ),
      null,
      { timeout: 3000 },
    );
    await page.waitForSelector("#settingsDialog .mini-toast.visible", { state: "visible", timeout: 3000 });
    const policyFeedback = await page.evaluate(() => {
      const dialog = document.querySelector("#settingsDialog");
      const toast = dialog?.querySelector(".mini-toast");
      return {
        buttonLabel: dialog?.querySelector("#mediaCachePolicyButton em")?.textContent || "",
        toastVisible: Boolean(toast?.classList.contains("visible")),
        toastInsideDialog: Boolean(toast?.closest("#settingsDialog")),
      };
    });
    assert.equal(policyFeedback.buttonLabel, "已关闭", "automatic cache toggle did not update its label");
    assert.equal(policyFeedback.toastVisible, true, "automatic cache toggle did not show visible feedback");
    assert.equal(policyFeedback.toastInsideDialog, true, "settings feedback was mounted outside the open dialog");
    await page.click("#closeSettingsDialog");
    await page.waitForFunction(() => !document.querySelector("#settingsDialog")?.open);
    await page.waitForFunction(() => document.querySelectorAll(".mini-toast").length === 0, null, { timeout: 3000 });
    assert.equal(await page.locator("body > .mini-toast-host").count(), 0, "settings feedback remained behind the closed dialog");
  } finally {
    await closeFixturePage(mobile);
  }

  const desktop = await openFixturePage({ viewport: { width: 1440, height: 900 } });
  try {
    const page = desktop.page;
    await openSettingsFromAccount(page);
    assert.equal(await page.locator("[data-settings-nav]").getAttribute("role"), "tablist");
    assert.equal(await page.locator('[data-settings-section][role="tab"]').count(), 5);
    await page.locator("#settings-tab-settingsAppearance").focus();
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => document.querySelector("#settings-tab-settingsAccount")?.getAttribute("aria-selected") === "true");
    await page.keyboard.press("End");
    await page.waitForFunction(() => document.querySelector("#settings-tab-settingsStorage")?.getAttribute("aria-selected") === "true");
    await page.keyboard.press("Home");
    await page.waitForFunction(() => document.querySelector("#settings-tab-settingsAppearance")?.getAttribute("aria-selected") === "true");
    assert.equal(desktop.errors.length, 0, `settings page errors: ${desktop.errors.join(" | ")}`);
  } finally {
    await closeFixturePage(desktop);
  }
}

async function testShoppingDeleteDialogAppearance(browser) {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    const result = await openFixturePage({ viewport, path: "/?page=wishlist" });
    try {
      const page = result.page;
      await page.click('[data-wishlist-module="shopping"]');
      await page.waitForSelector("#shoppingContent:not([hidden])");
      await page.waitForSelector('[data-shopping-id="fixture-shopping"]');
      await page.click('[data-shopping-menu="fixture-shopping"]');
      await page.waitForSelector('.shopping-action-dialog[open]');
      await page.click('[data-shopping-action="delete"]');
      const dialog = page.locator("dialog.action-confirm-dialog");
      await dialog.waitFor({ state: "visible" });
      const layout = await dialog.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        const symbol = element.querySelector(".wish-delete-symbol");
        const buttons = [...element.querySelectorAll(".wish-delete-actions button")].map((button) => {
          const buttonRect = button.getBoundingClientRect();
          return { width: buttonRect.width, height: buttonRect.height };
        });
        return {
          width: rect.width,
          viewportWidth: window.innerWidth,
          overflowX: element.scrollWidth > element.clientWidth,
          hasSvgIcon: Boolean(symbol?.querySelector("svg.list-icon")),
          symbolText: symbol?.textContent?.trim() || "",
          buttons,
        };
      });
      assert.ok(layout.width <= Math.min(500, layout.viewportWidth - 20), `shopping delete dialog is too wide: ${JSON.stringify(layout)}`);
      assert.equal(layout.overflowX, false, `shopping delete dialog overflowed: ${JSON.stringify(layout)}`);
      assert.equal(layout.hasSvgIcon, true, "shopping delete dialog did not use the shared SVG icon");
      assert.equal(layout.symbolText, "", "shopping delete dialog retained a structural text glyph");
      assert.ok(layout.buttons.every(({ width, height }) => width >= 120 && height >= 44), `shopping delete dialog actions are too small: ${JSON.stringify(layout)}`);
      await dialog.locator('button[value="cancel"]').click();
      await page.waitForFunction(() => !document.querySelector("dialog.action-confirm-dialog"));
      assert.equal(result.errors.length, 0, `shopping delete dialog errors: ${result.errors.join(" | ")}`);
    } finally {
      await closeFixturePage(result);
    }
  }
}

async function testListSaveRecovery() {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    const result = await openFixturePage({ viewport, path: "/?page=wishlist" });
    try {
      const { page } = result;
      for (const moduleName of ["wishlist", "shopping"]) {
        await page.click(`[data-wishlist-module="${moduleName}"]`);
        const shopping = moduleName === "shopping";
        const table = shopping ? "shopping_items" : "wishes";
        const formId = shopping ? "shoppingForm" : "wishlistForm";
        const inputId = shopping ? "shoppingNameInput" : "wishTitleInput";
        const submitId = shopping ? "shoppingSubmitButton" : "wishSubmitButton";
        const statusId = shopping ? "shoppingStatus" : "wishlistStatus";
        const name = shopping ? "保存一次的商品" : "保存一次的心愿";
        await page.click(shopping ? "#shoppingToggle" : "#wishlistToggle");
        await page.fill(`#${inputId}`, name);
        let attempts = 0;
        let releaseWrite;
        let notifyStarted;
        const started = new Promise((resolve) => { notifyStarted = resolve; });
        const gate = new Promise((resolve) => { releaseWrite = resolve; });
        await page.route(`**/api/table/${table}`, async (route) => {
          if (route.request().postDataJSON()?.action !== "upsert") return route.fallback();
          attempts += 1;
          if (attempts === 1) {
            notifyStarted();
            await gate;
            return route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "暂时无法保存" }) });
          }
          return route.fallback();
        });
        await page.click(`#${submitId}`);
        await started;
        assert.equal(await page.locator(`#${submitId}`).isDisabled(), true);
        assert.equal(await page.locator(`#${inputId}`).isDisabled(), true);
        assert.equal(await page.locator(`#${formId}`).getAttribute("aria-busy"), "true");
        await page.locator(`#${formId}`).evaluate((form) => {
          form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
          form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
        });
        assert.equal(attempts, 1);
        releaseWrite();
        await page.locator(`#${statusId}`).filter({ hasText: "暂时无法保存" }).waitFor();
        assert.equal(await page.locator(`#${inputId}`).inputValue(), name);
        assert.equal(await page.locator(`#${submitId}`).isDisabled(), false);
        await page.click(`#${submitId}`);
        await page.locator(shopping ? "#shoppingList" : "#wishlistList").getByText(name, { exact: true }).waitFor();
        assert.equal(attempts, 2);
        assert.equal(result.fixture.writes.filter(({ path, action }) => path === `/api/table/${table}` && action === "upsert").length, 1);
      }
      assert.deepEqual(result.errors, []);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    } finally {
      await closeFixturePage(result);
    }
  }
}

async function testWishCompletionRecovery() {
  const result = await openFixturePage({ viewport: { width: 390, height: 844 }, path: "/?page=wishlist" });
  try {
    const { page } = result;
    let failCompletion = true;
    await page.route("**/api/table/wishes", async (route) => {
      if (route.request().postDataJSON()?.action === "update" && failCompletion) {
        failCompletion = false;
        return route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "完成状态保存失败" }) });
      }
      return route.fallback();
    });
    await page.click('[data-toggle-wish="fixture-wish"]');
    await page.fill("#wishCompleteNoteInput", "希望保留的完成感想");
    await page.click("#wishCompleteSubmit");
    await page.locator("#wishCompleteStatus").filter({ hasText: "完成状态保存失败" }).waitFor();
    assert.equal(await page.locator("#wishCompleteSubmit").isDisabled(), false);
    assert.equal(await page.locator("#wishCompleteNoteInput").inputValue(), "希望保留的完成感想");
    await page.click("#wishCompleteSubmit");
    await page.locator("#wishCompleteDialog").waitFor({ state: "hidden" });
    await page.click('[data-toggle-wish="fixture-wish"]');
    await page.locator('dialog.action-confirm-dialog button[value="confirm"]').click();
    await page.locator('#wishTabs [data-wish-view="open"][aria-selected="true"]').waitFor();
    await page.click('[data-toggle-wish="fixture-wish"]');
    assert.equal(await page.locator("#wishCompleteNoteInput").inputValue(), "希望保留的完成感想");
    assert.deepEqual(result.errors, []);
  } finally {
    await closeFixturePage(result);
  }
}

async function testRecycleRecovery() {
  const cases = [
    { page: "recipes", type: "recipe", id: "fixture-recipe", card: "data-recipe-id", button: "data-delete-recipe", status: "recipeStatus", table: "recipes" },
    { page: "weekend", type: "weekend", id: "fixture-weekend", card: "data-weekend-id", button: "data-delete-weekend", status: "weekendStatus", table: "weekend_plans" },
    { page: "wishlist", type: "wish", id: "fixture-wish", card: "data-wish-id", status: "wishlistStatus", table: "wishes" },
  ];
  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    for (const entry of cases) {
      const result = await openFixturePage({ viewport, path: `/?page=${entry.page}` });
      try {
        const { page } = result;
        const list = entry.type === "recipe" ? "#recipesList" : entry.type === "weekend" ? "#weekendList" : "#wishlistList";
        const card = page.locator(`${list} [${entry.card}="${entry.id}"]`);
        await card.waitFor();
        const openDelete = async () => {
          if (entry.type === "wish") {
            await page.click(`[data-wish-menu="${entry.id}"]`);
            await page.click('[data-wish-action="delete"]');
          } else {
            await page.click(`[${entry.button}="${entry.id}"]`);
          }
        };
        await openDelete();
        await page.locator('dialog.action-confirm-dialog button[value="cancel"]').click();
        assert.equal(await card.count(), 1, `${entry.type} card should remain after cancelling`);
        let attempts = 0;
        let releaseRequest;
        let notifyStarted;
        const gate = new Promise((resolve) => { releaseRequest = resolve; });
        const started = new Promise((resolve) => { notifyStarted = resolve; });
        await page.route("**/api/rpc/move_family_item_to_trash", async (route) => {
          attempts += 1;
          if (attempts === 1) {
            notifyStarted();
            await gate;
            return route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "回收站暂时不可用" }) });
          }
          return route.fallback();
        });
        await openDelete();
        await page.locator('dialog.action-confirm-dialog button[value="confirm"]').click();
        await started;
        if (entry.button) {
          const button = page.locator(`[${entry.button}="${entry.id}"]`);
          assert.equal(await button.isDisabled(), true);
          await button.dispatchEvent("click");
          assert.equal(attempts, 1);
        }
        releaseRequest();
        await page.locator(`#${entry.status}`).filter({ hasText: "回收站暂时不可用" }).waitFor();
        assert.equal(await card.count(), 1);
        assert.equal(result.fixture.writes.some(({ path }) => path === "/api/table/trash_items"), false);
        assert.equal(result.fixture.writes.some(({ path, action }) => path === `/api/table/${entry.table}` && action === "delete"), false);
        await openDelete();
        await page.locator('dialog.action-confirm-dialog button[value="confirm"]').click();
        await card.waitFor({ state: "detached" });
        assert.equal(attempts, 2);
        const trash = await page.evaluate(async (endpoint) => {
          const response = await fetch(`${endpoint}/api/rpc/list_trash_items`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
          return (await response.json()).data;
        }, cloudflareFixtureWorkerUrl);
        assert.equal(trash.length, 1);
        assert.equal(trash[0].item_type, entry.type);
        assert.equal(trash[0].payload.id, entry.id);
        await page.evaluate(async ({ endpoint, trashId }) => {
          await fetch(`${endpoint}/api/rpc/restore_trash_item`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ p_trash_id: trashId }) });
        }, { endpoint: cloudflareFixtureWorkerUrl, trashId: trash[0].id });
        await page.reload({ waitUntil: "domcontentloaded" });
        await card.waitFor();
        assert.deepEqual(result.errors, []);
      } finally {
        await closeFixturePage(result);
      }
    }
  }
}

async function testDelayedFormBinding() {
  for (const [routeName, toggleId, formId] of [
    ["recipes", "recipeToggle", "recipeForm"],
    ["weekend", "weekendToggle", "weekendForm"],
    ["wishlist", "wishlistToggle", "wishlistForm"],
    ["secret", "secretToggle", "secretForm"],
  ]) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
    try {
      const fixture = createCloudflareApiFixture();
      await fixture.install(context);
      await context.addInitScript((session) => {
        localStorage.setItem("life-vlog-cloudflare-auth", JSON.stringify(session));
        sessionStorage.setItem("life-vlog-secret-unlock:fixture-user", JSON.stringify({ unlockedAt: Date.now(), leftAt: 0 }));
      }, pseudoSession);
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      let delayed = false;
      await page.route("**/assets/content-form-event-bindings-*.js", async (request) => {
        delayed = true;
        await new Promise((resolve) => setTimeout(resolve, 900));
        await request.continue();
      });
      await page.goto(`${baseUrl}/?page=${routeName}`, { waitUntil: "domcontentloaded" });
      await page.locator(`#${routeName}Page:not([hidden])`).waitFor();
      await page.click(`#${toggleId}`);
      await page.locator(`#${formId}:not([hidden])`).waitFor({ timeout: 3000 });
      assert.equal(delayed, true, `${routeName} fixture did not delay form binding`);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  }
}

async function testInitialFeedReadOwnership() {
  const result = await openFixturePage({ viewport: { width: 390, height: 844 } });
  try {
    const reads = (path) => result.fixture.requests.filter((request) => request.path === path && request.method === "GET").length;
    assert.equal(reads("/api/table/photos"), 1, "startup should read the diary list once without a schema probe");
    assert.equal(reads("/api/table/photo_favorites"), 1, "account sync repeated the favorite read");
    assert.equal(reads("/api/table/photo_comments"), 1, "account sync repeated the comment preview read");
    assert.equal(result.fixture.rpcCalls.filter(({ name }) => name === "get_my_notifications").length, 1, "account sync repeated the notification read");
    assert.deepEqual(result.errors, []);
  } finally {
    await closeFixturePage(result);
  }
}

async function testMobileDiaryActionsAndCategoryPicker(browser) {
  const owner = await openFixturePage({ viewport: { width: 390, height: 844 } });
  try {
    const page = owner.page;
    await page.locator('[data-photo-id="fixture-photo"] .feed-media-shell > button').click();
    await page.waitForSelector("body.mobile-diary-page-open");
    assert.equal(await page.locator(".mobile-diary-actions > button").count(), 3, "mobile diary exposed more than three first-level actions");
    const sizes = await page.locator(".mobile-diary-actions > button").evaluateAll((buttons) => buttons.map((button) => {
      const rect = button.getBoundingClientRect();
      return [rect.width, rect.height];
    }));
    assert.ok(sizes.every(([width, height]) => width >= 44 && height >= 44), `mobile diary action target is too small: ${JSON.stringify(sizes)}`);
    const actionLayout = await page.locator(".mobile-diary-actions").evaluate((container) => ({
      display: getComputedStyle(container).display,
      buttons: [...container.querySelectorAll("button")].map((button) => {
        const rect = button.getBoundingClientRect();
        return { display: getComputedStyle(button).display, width: rect.width, height: rect.height };
      }),
    }));
    assert.equal(actionLayout.display, "grid", "mobile diary action layout CSS was not loaded with the gallery route");
    assert.ok(actionLayout.buttons.every(({ display, width, height }) => display === "flex" && width >= 100 && height >= 44), `mobile diary action layout is misaligned: ${JSON.stringify(actionLayout)}`);
    const more = page.locator("[data-mobile-diary-more]");
    await more.click();
    await page.waitForSelector("[data-mobile-diary-more-sheet][open]");
    assert.equal(await page.locator("[data-mobile-diary-more-sheet] .mobile-diary-more-divider").count(), 1);
    assert.equal(await page.locator("[data-mobile-diary-more-sheet] button.danger").count(), 1);
    const sheetLayout = await page.locator("[data-mobile-diary-more-sheet]").evaluate((sheet) => ({
      contentDisplay: getComputedStyle(sheet.querySelector(".mobile-diary-more-content")).display,
      actionDisplay: getComputedStyle(sheet.querySelector("button")).display,
      actionWidth: sheet.querySelector("button").getBoundingClientRect().width,
      actionHeight: sheet.querySelector("button").getBoundingClientRect().height,
    }));
    assert.equal(sheetLayout.contentDisplay, "grid", "mobile diary more sheet content CSS was not loaded with the gallery route");
    assert.ok(sheetLayout.actionDisplay === "flex" && sheetLayout.actionWidth >= 300 && sheetLayout.actionHeight >= 48, `mobile diary more sheet is misaligned: ${JSON.stringify(sheetLayout)}`);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("[data-mobile-diary-more-sheet]")?.open);
    assert.equal(await page.evaluate(() => document.activeElement?.matches("[data-mobile-diary-more]")), true, "more sheet did not restore trigger focus");
  } finally {
    await closeFixturePage(owner);
  }

  const admin = await openFixturePage({ viewport: { width: 390, height: 844 }, session: adminPseudoSession });
  try {
    const page = admin.page;
    await page.locator('[data-photo-id="fixture-admin-photo"] .feed-media-shell > button').click();
    await page.waitForSelector("body.mobile-diary-page-open");
    await page.click("[data-mobile-diary-admin-category]");
    await page.waitForSelector("#adminCategoryDialog[open]");
    assert.match(await page.locator("#adminCategoryTitle").textContent(), /修改日记分类/);
    assert.match(await page.locator(".admin-category-context").textContent(), /Fixture admin diary/);
    assert.match(await page.locator(".admin-category-context").textContent(), /当前分类：城市/);
    assert.ok(await page.locator("[data-category-option]").count() >= 2);
    assert.equal(await page.locator('[data-category-option][value="宠物"]').count(), 1, "admin category picker did not expose the pet category");
    await page.locator('[data-category-option][value="食物"]').check();
    await page.click("[data-category-save]");
    await page.waitForFunction(() => !document.querySelector("#adminCategoryDialog")?.open);
    await page.waitForFunction(() => document.querySelector(".mobile-diary-meta")?.textContent.includes("食物"));
    assert.equal(await page.evaluate(() => document.activeElement?.matches("[data-mobile-diary-admin-category]")), true, "category picker did not restore focus after rerender");
    await page.click("[data-mobile-diary-more]");
    await page.waitForSelector('[data-mobile-diary-more-sheet][open] [data-mobile-diary-more-action="delete"]');
    await page.click('[data-mobile-diary-more-action="delete"]');
    await page.locator('dialog.action-confirm-dialog button[value="confirm"]').click();
    await page.waitForFunction(() => !document.querySelector('[data-photo-id="fixture-admin-photo"]'));
    await page.waitForFunction(() => !document.body.classList.contains("mobile-diary-page-open"));
    assert.equal(admin.fixture.writes.some(({ path, action }) => path === "/api/rpc/admin_delete_photo" && action === "admin_delete_photo"), true, "admin diary deletion did not use the administrator RPC");
    assert.equal(admin.errors.length, 0, `category picker page errors: ${admin.errors.join(" | ")}`);
  } finally {
    await closeFixturePage(admin);
  }

  const adminDesktop = await openFixturePage({ viewport: { width: 1440, height: 900 }, session: adminPseudoSession });
  try {
    const page = adminDesktop.page;
    await page.waitForTimeout(800);
    const menuTrigger = page.locator('[data-photo-id="fixture-admin-photo"] [data-photo-menu-trigger]');
    assert.equal(await menuTrigger.count(), 1, "desktop administrator cannot see the diary more menu");
    await menuTrigger.click();
    await page.waitForSelector('[data-photo-id="fixture-admin-photo"] [role="menu"]', { state: "visible" });
    const deleteButton = page.locator('[data-photo-id="fixture-admin-photo"] [data-photo-menu-action="delete"]');
    assert.equal(await deleteButton.count(), 1, "desktop administrator cannot see the diary delete action in more menu");
    await deleteButton.click();
    await page.locator('dialog.action-confirm-dialog button[value="confirm"]').click();
    await page.waitForFunction(() => !document.querySelector('[data-photo-id="fixture-admin-photo"]'));
    assert.equal(adminDesktop.fixture.writes.some(({ path, action }) => path === "/api/rpc/admin_delete_photo" && action === "admin_delete_photo"), true, "desktop administrator deletion did not use the administrator RPC");
    assert.deepEqual(adminDesktop.errors, [], `desktop administrator deletion errors: ${adminDesktop.errors.join(" | ")}`);
  } finally {
    await closeFixturePage(adminDesktop);
  }
}

async function assertCategoryPickerLayout(page, screenshotName) {
  const layout = await page.locator("#adminCategoryDialog").evaluate((dialog) => {
    const box = dialog.getBoundingClientRect();
    return {
      width: box.width,
      viewportWidth: innerWidth,
      overflow: dialog.scrollWidth > dialog.clientWidth,
      options: [...dialog.querySelectorAll(".admin-category-option")].map((option) => {
        const row = option.getBoundingClientRect();
        const radio = option.querySelector("input").getBoundingClientRect();
        const text = option.querySelector("span > span").getBoundingClientRect();
        return { height: row.height, radioWidth: radio.width, radioHeight: radio.height, textLeft: text.left - row.left, textHeight: text.height };
      }),
    };
  });
  assert.ok(layout.width <= Math.min(480, layout.viewportWidth), `category dialog is too wide: ${JSON.stringify(layout)}`);
  assert.equal(layout.overflow, false, "category dialog has horizontal overflow");
  assert.ok(layout.options.every((option) => option.height >= 44 && option.height <= 60 && option.radioWidth >= 16 && option.radioWidth <= 24 && option.radioHeight >= 16 && option.radioHeight <= 24 && option.textLeft < 80 && option.textHeight < 30), `category options are misaligned: ${JSON.stringify(layout)}`);
  await page.screenshot({ path: join(sourceRoot, "tests", screenshotName) });
}

async function testCategoryPickerReadingPosition(browser) {
  const seed = createDiaryGridFixturePhotos()[0];
  const photos = Array.from({ length: 40 }, (_, index) => ({
    ...seed,
    id: index === 0 ? "fixture-photo" : `fixture-category-${index}`,
    user_id: "fixture-other-user",
    title: `Category position fixture ${index}`,
    note: Array.from({ length: 30 }, (_, line) => `确定性阅读位置测试 ${line}`).join("\n"),
    taken_at: new Date(Date.UTC(2040, 0, 40 - index)).toISOString(),
    created_at: new Date(Date.UTC(2040, 0, 40 - index)).toISOString(),
  }));
  for (const width of [1440, 390]) {
    const result = await openFixturePage({ viewport: { width, height: 900 }, session: adminPseudoSession, fixtureOptions: { photos } });
    try {
      const { page } = result;
      if (width === 1440) {
        // Reach an entry beyond the initial batch before editing it twice.
        for (let attempt = 0; attempt < 5 && !await page.locator('[data-photo-id="fixture-category-24"]').count(); attempt += 1) {
          await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
          await page.waitForTimeout(150);
          await page.locator("#feedLoader").scrollIntoViewIfNeeded();
          await page.waitForTimeout(300);
        }
        const card = page.locator('[data-photo-id="fixture-category-24"]');
        await card.waitFor();
        await card.scrollIntoViewIfNeeded();
        await page.waitForTimeout(300);
        for (const [theme, category] of [["dark", "食物"], ["light", "旅行"]]) {
          await page.evaluate((dark) => document.body.classList.toggle("theme-dark", dark), theme === "dark");
          await card.locator("[data-photo-menu-trigger]").click();
          await card.locator('[data-photo-menu-action="category"]').click();
          await page.waitForSelector("#adminCategoryDialog[open]");
          const before = await page.evaluate(() => ({ scrollY, count: document.querySelectorAll("#gallery .photo-card").length, top: document.querySelector('[data-photo-id="fixture-category-24"]').getBoundingClientRect().top }));
          assert.ok(before.scrollY > 500, "category test did not start from a scrolled list");
          await assertCategoryPickerLayout(page, `category-picker-desktop-${theme}.png`);
          await page.locator(`[data-category-option][value="${category}"]`).check();
          await page.click("[data-category-save]");
          await page.waitForFunction(() => !document.querySelector("#adminCategoryDialog")?.open);
          await page.waitForTimeout(300);
          const after = await page.evaluate(() => ({ scrollY, count: document.querySelectorAll("#gallery .photo-card").length, top: document.querySelector('[data-photo-id="fixture-category-24"]').getBoundingClientRect().top }));
          assert.equal(after.count, before.count, "category save reset the loaded list range");
          assert.ok(Math.abs(after.top - before.top) < 30, `category save lost reading position: ${JSON.stringify({ before, after })}`);
          assert.equal(await page.evaluate(() => document.activeElement?.dataset.photoMenuTrigger), "fixture-category-24", "category save did not restore the edited card focus");
        }
        await page.locator('.chip[data-filter="日常"]').click();
        for (let attempt = 0; attempt < 5 && !await page.locator('[data-photo-id="fixture-category-25"]').count(); attempt += 1) {
          await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
          await page.waitForTimeout(150);
          await page.locator("#feedLoader").scrollIntoViewIfNeeded();
          await page.waitForTimeout(300);
        }
        const filteredCard = page.locator('[data-photo-id="fixture-category-25"]');
        await filteredCard.scrollIntoViewIfNeeded();
        await page.waitForTimeout(300);
        await filteredCard.locator("[data-photo-menu-trigger]").click();
        await filteredCard.locator('[data-photo-menu-action="category"]').click();
        const filteredScrollY = await page.evaluate(() => scrollY);
        await page.locator('[data-category-option][value="食物"]').check();
        await page.click("[data-category-save]");
        await page.waitForFunction(() => !document.querySelector('#gallery [data-photo-id="fixture-category-25"]'));
        await page.waitForTimeout(300);
        assert.equal(await page.locator('.chip[data-filter="日常"]').getAttribute("aria-pressed"), "true", "category save reset the active filter");
        assert.ok(Math.abs(await page.evaluate(() => scrollY) - filteredScrollY) < 60, "removing the edited diary from its category jumped to the top");
      } else {
        await page.locator('[data-photo-id="fixture-photo"] .feed-media-shell > button').click();
        await page.waitForSelector("body.mobile-diary-page-open");
        await page.locator("[data-mobile-diary-admin-category]").click();
        await page.waitForSelector("#adminCategoryDialog[open]");
        const before = await page.locator(".mobile-diary-page").evaluate((element) => element.scrollTop);
        assert.ok(before > 500, "mobile category test did not start from a scrolled diary");
        await assertCategoryPickerLayout(page, "category-picker-mobile-light.png");
        await page.keyboard.press("Escape");
        await page.waitForFunction(() => !document.querySelector("#adminCategoryDialog")?.open);
        assert.equal(await page.locator(".mobile-diary-page").evaluate((element) => element.scrollTop), before, "category cancel changed the diary scroll position");
        await page.locator("[data-mobile-diary-admin-category]").click();
        await page.evaluate(() => document.body.classList.add("theme-dark"));
        await assertCategoryPickerLayout(page, "category-picker-mobile-dark.png");
        await page.locator('[data-category-option][value="日常"]').focus();
        await page.keyboard.press("ArrowDown");
        assert.equal(await page.locator('[data-category-option][value="旅行"]').isChecked(), true, "category radio keyboard navigation failed");
        await page.locator('[data-category-option][value="食物"]').check();
        await page.route("**/api/rpc/admin_update_photo_category", (route) => route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: { message: "Fixture category save failed" } }) }));
        await page.click("[data-category-save]");
        await page.waitForFunction(() => document.querySelector("[data-category-status]")?.getAttribute("role") === "alert");
        assert.equal(await page.locator("#adminCategoryDialog").evaluate((dialog) => dialog.open), true, "failed category save dismissed the picker");
        assert.equal(await page.locator('[data-category-option][value="食物"]').isChecked(), true, "failed category save lost the selection");
        await page.unroute("**/api/rpc/admin_update_photo_category");
        await page.click("[data-category-save]");
        await page.waitForFunction(() => document.querySelector(".mobile-diary-meta")?.textContent.includes("食物"));
        await page.waitForTimeout(300);
        const after = await page.locator(".mobile-diary-page").evaluate((element) => element.scrollTop);
        assert.ok(Math.abs(after - before) < 2, `category save reset diary scroll: ${before} -> ${after}`);
        assert.equal(await page.evaluate(() => document.activeElement?.matches("[data-mobile-diary-admin-category]")), true);
      }
      assert.ok(result.fixture.rpcCalls.some(({ name, payload }) => name === "admin_update_photo_category" && payload.p_category === "食物"), "category save did not persist through the admin RPC");
      assert.deepEqual(result.errors, [], "category picker raised page errors");
    } finally {
      await closeFixturePage(result);
    }
  }
}

async function testMobileComposerAndBorderlessCovers(browser) {
  for (const width of [375, 390, 430, 1440]) {
    const result = await openFixturePage({ viewport: { width, height: 900 }, fixtureOptions: { photos: createDiaryGridFixturePhotos() } });
    try {
      const page = result.page;
      const button = page.locator("#uploadToggle");
      await button.scrollIntoViewIfNeeded();
      const before = await button.boundingBox();
      await button.click();
      await page.waitForSelector("#uploadForm:not([hidden])", { state: "visible" });
      const after = await button.boundingBox();
      assert.ok(Math.abs(after.x - before.x) < 2 && Math.abs(after.y - before.y) <= 3, `composer entry moved when opened at ${width}px: ${JSON.stringify({ before, after })}`);
      assert.match(await button.textContent(), /返回日记/);
      assert.equal(await page.locator('label[for="noteInput"]').textContent(), "内容");
      if (width < 700) {
        assert.equal(await page.locator(".composer-image-links").isVisible(), false);
        assert.equal(await page.locator('label[for="photoMotionInput"]').isVisible(), false);
        assert.equal(await page.locator('label[for="photoInput"]').textContent(), "添加图片或视频");
        const accept = await page.locator("#photoInput").getAttribute("accept");
        assert.ok(accept.includes("image/*") && accept.includes("video/*"), "combined picker does not accept both media types");
        const weight = await button.locator("h2").evaluate((element) => Number(getComputedStyle(element).fontWeight));
        assert.ok(weight >= 700, "add diary label was not bold");
        await page.locator("#photoInput").setInputFiles([
          { name: "fixture-image.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==", "base64") },
          { name: "fixture-video.mp4", mimeType: "video/mp4", buffer: Buffer.from("synthetic-video-preview") },
        ]);
        assert.equal(await page.locator("#previewStrip [data-preview-index]").count(), 2, "mixed image/video selection did not create both previews");
        const header = await page.locator("#galleryHead > div:first-child").boundingBox();
        const action = await button.boundingBox();
        assert.ok(header.width > 100 && header.x + header.width <= action.x, "selection status displaced the diary heading");
        const publishStyle = await page.locator('#uploadForm button[type="submit"]').evaluate((element) => ({ background: getComputedStyle(element).backgroundColor, accent: getComputedStyle(element).getPropertyValue("--accent-strong").trim() }));
        assert.notEqual(publishStyle.background, "rgba(0, 0, 0, 0)", "publish action has no filled color");
        await page.screenshot({ path: join(sourceRoot, "tests", `mobile-composer-${width}-light.png`) });
        await page.evaluate(() => document.body.classList.add("theme-dark"));
        await page.screenshot({ path: join(sourceRoot, "tests", `mobile-composer-${width}-dark.png`) });
      }
      await button.click();
      assert.equal(await page.locator("#uploadForm").isVisible(), false);
      assert.match(await button.textContent(), /添加日记/);
      if (width < 700) {
        await page.locator("#feedLoader").scrollIntoViewIfNeeded();
        await page.waitForFunction(() => document.querySelector('[data-photo-id="fixture-grid-count-10"]'));
        const cover = page.locator('[data-photo-id="fixture-grid-count-10"] .photo-media');
        await cover.scrollIntoViewIfNeeded();
        await page.waitForFunction(() => {
          const image = document.querySelector('[data-photo-id="fixture-grid-count-10"] .photo-media img');
          return image?.classList.contains("is-loaded") && getComputedStyle(image).transform === "none";
        });
        const media = await cover.evaluate((element) => {
          const button = element.querySelector(".feed-media-shell > button");
          const image = element.querySelector("img");
          const buttonBox = button.getBoundingClientRect();
          const imageBox = image.getBoundingClientRect();
          const style = getComputedStyle(button);
          return { border: style.borderWidth, padding: style.padding, fit: getComputedStyle(image).objectFit, delta: Math.abs(buttonBox.width - imageBox.width) + Math.abs(buttonBox.height - imageBox.height) };
        });
        assert.equal(media.border, "0px");
        assert.equal(media.padding, "0px");
        assert.equal(media.fit, "cover");
        assert.ok(media.delta < 2, `thumbnail retained a white frame: ${JSON.stringify(media)}`);
      }
      assert.deepEqual(result.errors, [], "mobile composer raised JavaScript errors");
    } finally {
      await closeFixturePage(result);
    }
  }
}

async function testOrdinaryVideoLifecycle(browser) {
  const desktop = await openFixturePage({ viewport: { width: 1440, height: 900 }, mockFeedMotion: true });
  try {
    const page = desktop.page;
    await page.click("#diarySearchToggle");
    await page.fill("#diarySearchInput", "摄影小天才");
    await page.waitForFunction(() => document.querySelectorAll("#gallery .photo-card").length === 1, null, { timeout: 10000 });
    const card = page.locator('[data-photo-id="fixture-camera-talent-video"]');
    await card.waitFor({ state: "visible" });
    await card.scrollIntoViewIfNeeded();
    await card.locator("video.feed-motion-preview").waitFor({ state: "attached", timeout: 10000 });
    const feedState = await page.evaluate(() => {
      const videos = [...document.querySelectorAll("video.feed-motion-preview")];
      const active = videos.filter((video) => !video.paused);
      const distances = [...document.querySelectorAll("img.feed-image[data-motion-src]")]
        .map((image) => {
          const rect = image.getBoundingClientRect();
          if (rect.bottom <= 0 || rect.top >= innerHeight) return null;
          return {
            id: image.closest("[data-photo-id]")?.dataset.photoId || "",
            distance: Math.hypot((rect.left + rect.right) / 2 - innerWidth / 2, (rect.top + rect.bottom) / 2 - innerHeight / 2),
          };
        })
        .filter(Boolean)
        .sort((left, right) => left.distance - right.distance);
      return {
        videoCount: videos.length,
        activeCount: active.length,
        muted: active[0]?.muted,
        controls: active[0]?.controls,
        pointerEvents: active[0] ? getComputedStyle(active[0]).pointerEvents : "",
        loop: active[0]?.loop,
        badge: document.querySelector('[data-photo-id="fixture-camera-talent-video"] .live-photo-badge')?.textContent?.trim() || "",
        activeId: active[0]?.closest("[data-photo-id]")?.dataset.photoId || "",
        distances,
      };
    });
    assert.ok(feedState.videoCount >= 1, "ordinary video did not enter the feed motion coordinator");
    assert.equal(feedState.activeCount, 1, `feed motion did not keep one active preview: ${JSON.stringify(feedState)}`);
    assert.equal(feedState.muted, true);
    assert.equal(feedState.controls, false);
    assert.equal(feedState.pointerEvents, "none");
    assert.equal(feedState.loop, true, "eight-second fixture video was not configured to loop");
    assert.equal(feedState.badge, "VIDEO");
    assert.equal(feedState.activeId, feedState.distances[0]?.id, `feed motion did not choose the visual-center candidate: ${JSON.stringify(feedState)}`);

    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, value: true });
      Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.waitForTimeout(80);
    assert.equal(await page.locator("video.feed-motion-preview").count(), 0, "background tab kept a feed preview mounted");
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, value: false });
      Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.locator("video.feed-motion-preview").first().waitFor({ state: "attached", timeout: 10000 });

    await page.fill("#diarySearchInput", "Fixture long video");
    await page.waitForFunction(() => document.querySelectorAll("#gallery .photo-card").length === 1, null, { timeout: 10000 });
    const longCard = page.locator('[data-photo-id="fixture-long-video"]');
    await longCard.scrollIntoViewIfNeeded();
    await longCard.locator("video.feed-motion-preview").waitFor({ state: "attached", timeout: 10000 });
    assert.deepEqual(await longCard.locator("video.feed-motion-preview").evaluate((video) => ({ loop: video.loop, duration: video.duration })), { loop: false, duration: 8.01 });
    await longCard.locator("video.feed-motion-preview").evaluate((video) => video.dispatchEvent(new Event("ended")));
    await page.waitForTimeout(100);
    assert.equal(await longCard.locator("video.feed-motion-preview").count(), 0, "long video restarted after ended in the same mount");

    await page.fill("#diarySearchInput", "");
    await page.waitForSelector('[data-photo-id="fixture-camera-talent-video"]', { state: "visible", timeout: 10000 });
    await card.locator(".feed-media-shell > button").click();
    await page.waitForSelector("#photoDialog[open]", { state: "attached" });
    const desktopVideo = page.locator("#dialogVideo");
    await page.waitForFunction(() => document.querySelector("#dialogVideo")?.paused === false);
    assert.deepEqual(await desktopVideo.evaluate((video) => ({
      hidden: video.hidden,
      autoplay: video.autoplay,
      muted: video.muted,
      loop: video.loop,
      controls: video.controls,
      paused: video.paused,
    })), { hidden: false, autoplay: true, muted: true, loop: false, controls: true, paused: false });
    await page.keyboard.press("Escape");
    await page.waitForSelector("#photoDialog:not([open])", { state: "attached" });
    await page.click('[data-primary-nav-id="weekend"]');
    await page.waitForSelector("#weekendPage:not([hidden])", { state: "attached" });
    assert.equal(await page.locator("video.feed-motion-preview").count(), 0, "route switch left a feed preview mounted");
    await page.evaluate(() => document.querySelector("#dialogVideo")?.dispatchEvent(new Event("canplay")));
    await page.waitForFunction(() => document.querySelector("#dialogVideoStatus")?.hidden === true);
    assert.equal(desktop.errors.length, 0, `desktop video page errors: ${desktop.errors.join(" | ")}`);
  } finally {
    await closeFixturePage(desktop);
  }

  const mobile = await openFixturePage({ viewport: { width: 390, height: 844 }, mockFeedMotion: true });
  try {
    const page = mobile.page;
    const card = page.locator('[data-photo-id="fixture-camera-talent-video"]');
    await card.locator(".feed-media-shell > button").click();
    await page.waitForSelector("body.mobile-diary-page-open");
    const video = page.locator(".mobile-diary-video");
    await page.waitForFunction(() => document.querySelector(".mobile-diary-video")?.paused === false);
    assert.deepEqual(await video.evaluate((element) => ({
      autoplay: element.autoplay,
      muted: element.muted,
      controls: element.controls,
    })), { autoplay: true, muted: true, controls: true });
    assert.equal(await page.locator("[data-mobile-diary-video-status]").isHidden(), false);
    await page.evaluate(() => document.querySelector(".mobile-diary-video")?.dispatchEvent(new Event("canplay")));
    await page.waitForFunction(() => document.querySelector("[data-mobile-diary-video-status]")?.hidden === true);
    await page.click("[data-mobile-diary-close]");
    await page.waitForFunction(() => {
      const element = document.querySelector(".mobile-diary-video");
      return !element?.getAttribute("src") && element?.paused && element?.networkState === HTMLMediaElement.NETWORK_EMPTY;
    }, null, { timeout: 1000 });
    assert.deepEqual(await video.evaluate((element) => ({ src: element.getAttribute("src"), paused: element.paused, networkState: element.networkState })), { src: null, paused: true, networkState: 0 }, "mobile diary did not release the previous video on close");
    assert.equal(mobile.errors.length, 0, `mobile video page errors: ${mobile.errors.join(" | ")}`);
  } finally {
    await closeFixturePage(mobile);
  }

  const failed = await openFixturePage({
    viewport: { width: 390, height: 844 },
    fixtureOptions: { scenario: "video-error" },
  });
  try {
    const page = failed.page;
    await page.locator('[data-photo-id="fixture-camera-talent-video"] .feed-media-shell > button').click();
    await page.waitForSelector("body.mobile-diary-page-open");
    await page.waitForFunction(() => document.querySelector("[data-mobile-diary-video-status]")?.dataset.state === "error", null, { timeout: 10000 });
    assert.equal(await page.locator("[data-mobile-diary-video-status] [data-media-retry]").isHidden(), false);
    assert.equal(failed.errors.length, 0, `failed video page errors: ${failed.errors.join(" | ")}`);
  } finally {
    await closeFixturePage(failed);
  }
}

async function testRapidNavigationLatestWins(browser) {
  const browserContext = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  const fixture = createCloudflareApiFixture();
  await fixture.install(browserContext);
  await browserContext.route("**/assets/*route-*.js", async (route) => {
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 120));
    await route.continue();
  });
  await browserContext.addInitScript((session) => {
    localStorage.setItem("life-vlog-cloudflare-auth", JSON.stringify(session));
  }, pseudoSession);
  const page = await browserContext.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(`pageerror:${error.message}`));
  await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#appSplash[hidden]", { state: "attached", timeout: 10000 });
  await page.waitForSelector('[data-photo-id="fixture-photo"]', { state: "visible", timeout: 10000 });
  await page.evaluate(() => {
    window.__rapidNavigationRejections = [];
    window.addEventListener("unhandledrejection", (event) => {
      window.__rapidNavigationRejections.push(String(event.reason?.message || event.reason || "unknown"));
    });
  });
  const beforeHistory = await page.evaluate(() => history.length);
  await page.evaluate((length) => { window.__rapidHistoryStart = length; }, beforeHistory);
  const sequences = [
    ["gallery", "vlog", "weekend"],
    ["weekend", "gallery", "vlog", "wishlist", "weekend"],
  ];
  for (let round = 0; round < 30; round += 1) {
    const sequence = sequences[round % sequences.length];
    await page.evaluate((ids) => {
      ids.forEach((id) => document.querySelector(`[data-primary-nav-id="${id}"]`)?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    }, sequence);
  }
  await page.waitForSelector("#weekendPage:not([hidden])", { state: "attached", timeout: 15000 });
  await page.waitForFunction(() => !document.querySelector("main")?.hasAttribute("aria-busy") && !document.querySelector("main")?.hasAttribute("data-route-busy"));
  await page.waitForFunction(() => document.querySelectorAll('[aria-current="page"]').length <= 1);
  const result = await page.evaluate(() => ({
    href: location.href,
    current: document.querySelector('[aria-current="page"]')?.dataset.primaryNavId || "",
    historyDelta: history.length - window.__rapidHistoryStart,
    busy: document.querySelector("main")?.hasAttribute("aria-busy") || document.querySelector("main")?.hasAttribute("data-route-busy"),
    rejections: window.__rapidNavigationRejections,
  }));
  // The previous gallery state is the only history entry that should remain
  // behind the final intent; delayed obsolete route loads cannot push entries.
  assert.equal(result.href.includes("page=weekend"), true, `latest navigation did not win: ${JSON.stringify(result)}`);
  assert.equal(result.current, "weekend");
  assert.equal(result.historyDelta, 1, `obsolete navigation polluted history: ${JSON.stringify(result)}`);
  assert.equal(result.busy, false, `latest navigation left the shell busy: ${JSON.stringify(result)}`);
  assert.deepEqual(result.rejections, [], `rapid navigation rejected: ${JSON.stringify(result.rejections)}`);
  assert.deepEqual(errors, [], `rapid navigation page errors: ${errors.join(" | ")}`);
  await page.goBack();
  await page.waitForFunction(() => document.querySelector("#weekendPage")?.hidden === true && document.querySelector("#gallery")?.hidden === false, null, { timeout: 10000 });
  await page.waitForFunction(() => !document.querySelector("main")?.hasAttribute("aria-busy"));
  await browserContext.close();
}

async function testPhotoEditorLazyBoundary(browser) {
  const result = await openFixturePage({ viewport: { width: 1440, height: 900 } });
  try {
    const before = new Set(scriptUrls(result.page));
    await result.page.waitForTimeout(800);
    await result.page.locator('[data-photo-id="fixture-photo"] [data-photo-menu-trigger]').click();
    await result.page.waitForSelector('[data-photo-id="fixture-photo"] [role="menu"]', { state: "visible" });
    await result.page.locator('[data-photo-id="fixture-photo"] [data-photo-menu-action="edit"]').click();
    await result.page.waitForSelector("#editDialog[open]", { state: "attached", timeout: 10000 });
    const loaded = scriptUrls(result.page).filter((url) => !before.has(url));
    assert.equal(loaded.filter((url) => /photo-editor-controller-/.test(url)).length, 1, "photo editor chunk did not load exactly once");
    assert.equal(loaded.filter((url) => /mobile-diary-controller-/.test(url)).length, 0, "photo editor loaded the mobile diary controller");
    assert.equal(loaded.filter((url) => /photo-viewer-controller-/.test(url)).length, 0, "photo editor loaded the viewer controller");
    assert.deepEqual(result.errors, [], `photo editor page errors: ${result.errors.join(" | ")}`);
  } finally {
    await closeFixturePage(result);
  }
}

async function testWeekendComposerAndDelete(browser) {
  const result = await openFixturePage({ viewport: { width: 390, height: 844 }, path: "/?page=weekend" });
  try {
    const page = result.page;
    await page.waitForSelector("#weekendPage:not([hidden])");
    await page.waitForSelector('[data-weekend-id="fixture-weekend"]');
    const initialCount = await page.locator("[data-weekend-id]").count();
    await page.click("#weekendToggle");
    await page.waitForFunction(() => document.querySelector("#weekendForm")?.hidden === false);
    assert.ok(await page.locator("#weekendDateInput").inputValue(), "weekend composer did not initialize a default date");
    await page.fill("#weekendTitleInput", "Fixture new weekend");
    await page.fill("#weekendLocationInput", "横滨");
    await page.fill("#weekendNoteInput", "现场回归");
    await page.click("#weekendSubmitButton");
    await page.waitForFunction(() => document.querySelector("#weekendStatus")?.textContent.includes("周末计划已保存"), null, { timeout: 10000 });
    assert.equal(await page.locator("[data-weekend-id]").count(), initialCount + 1, "saved weekend card did not render immediately");
    assert.equal(await page.locator("#weekendForm").isHidden(), true, "successful weekend save left the form open");
    assert.equal(await page.locator("#weekendToggle").getAttribute("aria-expanded"), "false");
    assert.equal(await page.locator("#weekendTitleInput").inputValue(), "", "successful weekend save did not reset the form");
    assert.equal(await page.locator("#weekendStatus").getAttribute("role"), "status");
    assert.equal(await page.locator(".list-item-updated").count(), 1, "new weekend card did not receive micro-feedback");
    assert.equal(result.fixture.writes.filter(({ path, action }) => path === "/api/table/weekend_plans" && action === "upsert").length, 1);

    const deleteButton = page.locator('[data-delete-weekend="fixture-weekend"]');
    await deleteButton.click();
    await page.locator('dialog.action-confirm-dialog button[value="cancel"]').click();
    await page.waitForFunction(() => document.activeElement?.matches('[data-delete-weekend="fixture-weekend"]'));
    await deleteButton.click();
    await page.locator('dialog.action-confirm-dialog button[value="confirm"]').click();
    await page.waitForFunction(() => !document.querySelector('[data-weekend-id="fixture-weekend"]'));
    assert.equal(await page.locator("#weekendStatus").textContent().then((text) => text.includes("回收站")), true, "weekend delete did not report success");
    const focusAfterDelete = await page.evaluate(() => ({
      card: document.activeElement?.closest("[data-weekend-id]")?.dataset.weekendId || "",
      heading: document.activeElement?.getAttribute("data-page-heading") || "",
    }));
    assert.ok(focusAfterDelete.card || focusAfterDelete.heading === "weekend", `weekend delete did not move focus to a remaining card or heading: ${JSON.stringify(focusAfterDelete)}`);
    assert.equal(result.errors.length, 0, `weekend interaction errors: ${result.errors.join(" | ")}`);
  } finally {
    await closeFixturePage(result);
  }

  const failed = await openFixturePage({
    viewport: { width: 390, height: 844 },
    path: "/?page=weekend",
    fixtureOptions: { scenario: "weekend-upsert-500" },
  });
  try {
    const page = failed.page;
    await page.waitForSelector("#weekendPage:not([hidden])");
    await page.click("#weekendToggle");
    await page.fill("#weekendTitleInput", "必须保留的输入");
    await page.click("#weekendSubmitButton");
    await page.waitForFunction(() => document.querySelector("#weekendStatus")?.textContent.includes("fixture weekend save failed"), null, { timeout: 10000 });
    assert.equal(await page.locator("#weekendForm").isHidden(), false, "failed weekend save collapsed the composer");
    assert.equal(await page.locator("#weekendTitleInput").inputValue(), "必须保留的输入", "failed weekend save discarded input");
    assert.equal(await page.locator("[data-weekend-id]").count(), 1, "failed weekend save changed the list");
  } finally {
    await closeFixturePage(failed);
  }
}

async function testMobileCommentComposer(browser) {
  const result = await openFixturePage({ viewport: { width: 390, height: 844 } });
  try {
    const page = result.page;
    await page.locator('[data-photo-id="fixture-photo"] .photo-media button').first().click();
    await page.waitForSelector("body.mobile-diary-page-open");
    const input = page.locator("[data-mobile-diary-comment-input]");
    await input.waitFor({ state: "visible" });
    assert.equal(await input.evaluate((element) => element.tagName), "TEXTAREA");
    assert.equal(await input.getAttribute("rows"), "1");
    assert.equal(await input.getAttribute("aria-describedby"), "mobileDiaryCommentStatus");
    await input.fill("第一行");
    await input.press("End");
    await input.press("Enter");
    await input.type("第二行");
    assert.match(await input.inputValue(), /第一行\n第二行/);
    assert.ok(await input.evaluate((element) => element.getBoundingClientRect().height >= 40), "comment textarea did not keep a comfortable mobile height");
    await page.locator('[data-mobile-diary-reply="fixture-comment"]').click();
    assert.equal(await input.inputValue(), "第一行\n第二行", "reply target change discarded the draft");
    await input.press("Control+Enter");
    await page.waitForFunction(() => document.querySelector("[data-mobile-diary-comment-status]")?.textContent.includes("留言已发送"), null, { timeout: 10000 });
    assert.equal(await input.inputValue(), "", "successful reply did not clear the draft");
    assert.equal(result.fixture.writes.filter(({ path, action }) => path === "/api/table/photo_comments" && action === "insert").length, 1, "keyboard reply did not persist");
    assert.equal(await page.locator("[data-mobile-diary-comment-submit]").isDisabled(), false);
    await page.click("[data-mobile-diary-close]");
    const preview = page.locator('[data-photo-id="fixture-photo"] .photo-card-comments');
    await preview.getByText("第二行", { exact: false }).waitFor();

    let releaseReply;
    const replyGate = new Promise((resolve) => { releaseReply = resolve; });
    await page.route("**/api/table/photo_comments", async (route) => {
      if (route.request().postDataJSON()?.action === "insert") await replyGate;
      await route.fallback();
    });
    await page.locator('[data-photo-id="fixture-photo"] .photo-media button').first().click();
    await page.locator('[data-mobile-diary-reply="fixture-comment"]').click();
    await input.fill("发送后马上返回");
    await input.press("Control+Enter");
    await page.locator('[data-mobile-diary-comment-submit][aria-busy="true"]').waitFor();
    await page.click("[data-mobile-diary-close]");
    releaseReply();
    await preview.getByText("发送后马上返回").waitFor();
    assert.equal(result.errors.length, 0, `mobile comment errors: ${result.errors.join(" | ")}`);
  } finally {
    await closeFixturePage(result);
  }
}

async function testDesktopCommentPreview() {
  const result = await openFixturePage({ viewport: { width: 1440, height: 900 } });
  try {
    const { page } = result;
    await page.locator('[data-photo-id="fixture-photo"] .photo-media button').first().click();
    await page.locator('[data-reply-comment="fixture-comment"]').click();
    await page.fill("#photoCommentInput", "桌面回复已同步");
    await page.click('#photoCommentForm button[type="submit"]');
    await page.locator("#photoCommentsList").getByText("桌面回复已同步").waitFor();
    await page.click("#closeDialog");
    await page.locator('[data-photo-id="fixture-photo"] .photo-card-comments').getByText("桌面回复已同步").waitFor();
    assert.deepEqual(result.errors, []);
  } finally {
    await closeFixturePage(result);
  }
}

function deepCommentFixture() {
  return Array.from({ length: 9 }, (_, index) => ({
    id: `fixture-deep-comment-${index + 1}`,
    photo_id: "fixture-photo",
    user_id: index % 2 ? "fixture-member" : "fixture-user",
    body: index === 0
      ? "根留言：这是一段用于移动端宽度回归的中文长句。"
      : `第 ${index} 层回复：中文内容保持可读宽度，连续英文 ABCDEFGHIJKLMNOPQRSTUVWXYZ 和 URL https://fixture.example/comments/${index}/very-long-path 不应让整行横向溢出。`,
    parent_id: index ? `fixture-deep-comment-${index}` : null,
    created_at: `2030-01-02T00:0${index}:00.000Z`,
  }));
}

async function testMobileDeepCommentLayout(browser) {
  for (const viewport of [
    { width: 320, height: 844 },
    { width: 375, height: 812 },
    { width: 390, height: 844 },
    { width: 430, height: 932 },
    { width: 844, height: 390 },
  ]) {
    const result = await openFixturePage({
      viewport,
      fixtureOptions: { photoComments: deepCommentFixture() },
    });
    try {
      const page = result.page;
      await page.locator('[data-photo-id="fixture-photo"] .photo-media button').first().click();
      await page.waitForSelector("body.mobile-diary-page-open", { state: "attached", timeout: 10000 });
      await page.waitForFunction(() => document.querySelectorAll(".mobile-diary-comments .photo-comment").length === 9, null, { timeout: 10000 });
      const metrics = await page.evaluate(() => {
        const section = document.querySelector(".mobile-diary-comments");
        const list = section?.querySelector(".photo-comments-list");
        const form = section?.querySelector("[data-mobile-diary-comment-form]");
        const rows = [...section?.querySelectorAll(":scope .photo-comments-list > .photo-comment") || []];
        const mainRects = rows.map((row) => row.querySelector(".photo-comment-main")?.getBoundingClientRect()).filter(Boolean);
        const body = rows[0]?.querySelector("p");
        const bodyStyle = body ? getComputedStyle(body) : null;
        const actionButtons = [...section?.querySelectorAll(".photo-comment-actions button") || []].map((button) => {
          const rect = button.getBoundingClientRect();
          return { width: rect.width, height: rect.height };
        });
        const actionStyle = section?.querySelector(".photo-comment-actions")
          ? getComputedStyle(section.querySelector(".photo-comment-actions"))
          : null;
        const rect = (element) => {
          if (!element) return null;
          const value = element.getBoundingClientRect();
          return { left: value.left, right: value.right, top: value.top, bottom: value.bottom, width: value.width };
        };
        return {
          viewport: document.documentElement.clientWidth,
          documentWidth: document.documentElement.scrollWidth,
          rowCount: rows.length,
          nestedRows: list?.querySelectorAll(".photo-comment .photo-comment").length || 0,
          depthLeftDelta: mainRects.length ? Math.max(...mainRects.map(({ left }) => left)) - Math.min(...mainRects.map(({ left }) => left)) : Infinity,
          replyLeftDelta: mainRects.length > 1 ? Math.max(...mainRects.slice(1).map(({ left }) => left)) - Math.min(...mainRects.slice(1).map(({ left }) => left)) : Infinity,
          rowWidths: rows.map((row) => row.getBoundingClientRect().width),
          mainWidths: mainRects.map(({ width }) => width),
          bodyFontSize: bodyStyle ? Number.parseFloat(bodyStyle.fontSize) : 0,
          bodyLineHeight: bodyStyle ? Number.parseFloat(bodyStyle.lineHeight) / Number.parseFloat(bodyStyle.fontSize) : 0,
          bodyOverflowWrap: bodyStyle?.overflowWrap || "",
          bodyWordBreak: bodyStyle?.wordBreak || "",
          actionButtons,
          actionGap: actionStyle ? Number.parseFloat(actionStyle.columnGap || actionStyle.gap) : 0,
          section: rect(section),
          list: rect(list),
          form: rect(form),
          lastRow: rect(rows.at(-1)),
        };
      });
      assert.ok(metrics.documentWidth <= metrics.viewport + 1, `${viewport.width}x${viewport.height} deep comments overflowed horizontally: ${JSON.stringify(metrics)}`);
      assert.equal(metrics.rowCount, 9, `${viewport.width}x${viewport.height} deep comments lost rows`);
      assert.equal(metrics.nestedRows, 0, `${viewport.width}x${viewport.height} deep comments still render recursively`);
      assert.ok(metrics.depthLeftDelta >= 20 && metrics.depthLeftDelta <= 40, `${viewport.width}x${viewport.height} reply rows need one visible inset: ${JSON.stringify(metrics)}`);
      assert.ok(metrics.replyLeftDelta <= 1, `${viewport.width}x${viewport.height} deep replies accumulated indentation: ${JSON.stringify(metrics)}`);
      assert.ok(metrics.mainWidths.slice(1).every((width) => width < metrics.mainWidths[0] - 15), `${viewport.width}x${viewport.height} reply main bodies should be narrower than the root: ${JSON.stringify(metrics)}`);
      const minimumMainWidth = viewport.width === 320 ? 195 : viewport.width === 375 ? 250 : 0;
      if (minimumMainWidth) assert.ok(metrics.mainWidths.every((width) => width >= minimumMainWidth), `${viewport.width}px comment body became too narrow: ${JSON.stringify(metrics.mainWidths)}`);
      assert.ok(metrics.bodyFontSize >= 14 && metrics.bodyLineHeight >= 1.5 && metrics.bodyLineHeight <= 1.75, `${viewport.width}x${viewport.height} body typography regressed: ${JSON.stringify(metrics)}`);
      assert.equal(metrics.bodyOverflowWrap, "anywhere", `${viewport.width}x${viewport.height} long text does not use anywhere wrapping`);
      assert.notEqual(metrics.bodyWordBreak, "break-all", `${viewport.width}x${viewport.height} body uses destructive break-all wrapping`);
      assert.ok(metrics.actionButtons.length > 0 && metrics.actionButtons.every(({ width, height }) => width >= 28 && height >= 24), `${viewport.width}x${viewport.height} comment actions shrank unexpectedly: ${JSON.stringify(metrics.actionButtons)}`);
      assert.ok(metrics.actionGap >= 8, `${viewport.width}x${viewport.height} comment actions are too close: ${metrics.actionGap}`);
      assert.ok(metrics.form && metrics.form.width >= metrics.list.width - 1, `${viewport.width}x${viewport.height} comment form is narrower than the list: ${JSON.stringify(metrics)}`);
      assert.ok(metrics.form && Math.abs(metrics.form.bottom - viewport.height) <= 2, `${viewport.width}x${viewport.height} comment form is not pinned to the viewport bottom: ${JSON.stringify(metrics)}`);
      assert.equal(result.errors.length, 0, `${viewport.width}x${viewport.height} deep comment page errors: ${result.errors.join(" | ")}`);
    } finally {
      await closeFixturePage(result);
    }
  }
}

async function testFixtureSecretCrud(browser) {
  const browserContext = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  const fixture = createCloudflareApiFixture();
  await fixture.install(browserContext);
  const page = await browserContext.newPage();
  await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
  const result = await page.evaluate(async (workerUrl) => {
    const headers = { Authorization: "Bearer fixture-token", "Content-Type": "application/json" };
    const request = (table, payload) => fetch(`${workerUrl}/api/table/${table}`, { method: "POST", headers, body: JSON.stringify(payload) });
    const folder = { id: "fixture-secret-folder", user_id: "fixture-user", name: "Fixture folder", sort_order: 0 };
    const item = { id: "fixture-secret-item", user_id: "fixture-user", folder_id: folder.id, title: "Fixture secret", images: "[]" };
    const folderWrite = await request("secret_folders", { action: "insert", values: folder });
    const itemWrite = await request("secret_items", { action: "insert", values: item });
    const itemList = await fetch(`${workerUrl}/api/table/secret_items?filters=${encodeURIComponent(JSON.stringify([{ op: "eq", column: "user_id", value: "fixture-user" }]))}`, { headers });
    const itemUpdate = await request("secret_items", { action: "update", filters: [{ op: "eq", column: "id", value: item.id }], values: { title: "Fixture secret updated" } });
    const itemDelete = await request("secret_items", { action: "delete", filters: [{ op: "eq", column: "id", value: item.id }] });
    return {
      status: [folderWrite, itemWrite, itemList, itemUpdate, itemDelete].map((response) => response.status),
      listed: (await itemList.clone().json()).data?.length || 0,
    };
  }, cloudflareFixtureWorkerUrl);
  assert.deepEqual(result.status, [200, 200, 200, 200, 200]);
  assert.equal(result.listed, 1, "fixture secret CRUD did not return the inserted item");
  assert.equal(fixture.writes.filter(({ path }) => path === "/api/table/secret_folders").length, 1);
  assert.equal(fixture.writes.filter(({ path }) => path === "/api/table/secret_items").length, 3);
  await browserContext.close();
}

async function testMobileToolDock(browser) {
  for (const viewport of [
    { width: 320, height: 844 },
    { width: 375, height: 812 },
    { width: 390, height: 844 },
    { width: 430, height: 932 },
  ]) {
    const result = await openFixturePage({ viewport });
    try {
      const page = result.page;
      await page.waitForFunction(
        () => [...document.querySelectorAll("#toolDock .tool-dock-button")]
          .filter((button) => !button.hidden && getComputedStyle(button).display !== "none")
          .length === 7,
        null,
        { timeout: 10000 },
      );
      const layout = await page.evaluate(() => {
        const dock = document.querySelector("#toolDock");
        const buttons = [...(dock?.querySelectorAll(".tool-dock-button") || [])]
          .filter((button) => !button.hidden && getComputedStyle(button).display !== "none");
        const dockRect = dock?.getBoundingClientRect();
        const visualButtons = [...buttons].sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
        const rects = visualButtons.map((button) => {
          const rect = button.getBoundingClientRect();
          return { left: rect.left, right: rect.right, width: rect.width, height: rect.height };
        });
        const styles = dock ? getComputedStyle(dock) : null;
        const markStyles = Object.fromEntries(["anniversary", "library"].map((id) => {
          const mark = dock?.querySelector(`[data-tool-id="${id}"] .tool-dock-mark`);
          const style = mark ? getComputedStyle(mark) : null;
          return [id, {
            border: style?.border || "",
            borderRadius: style?.borderRadius || "",
            background: style?.backgroundColor || "",
          }];
        }));
        const initialScrollWidth = dock?.scrollWidth || 0;
        const initialClientWidth = dock?.clientWidth || 0;
        const firstThreeFullyVisible = Boolean(dockRect) && rects.slice(0, 3).every(({ left, right }) => left >= dockRect.left - 1 && right <= dockRect.right + 1);
        if (dock) dock.scrollLeft = 100;
        return {
          ids: visualButtons.map((button) => button.dataset.toolId),
          rects,
          dockRect: dockRect ? { left: dockRect.left, right: dockRect.right, width: dockRect.width } : null,
          gridColumns: styles?.gridTemplateColumns || "",
          columnGap: Number.parseFloat(styles?.columnGap || "0"),
          display: styles?.display || "",
          overflowX: styles?.overflowX || "",
          overscrollBehaviorX: styles?.overscrollBehaviorX || "",
          touchAction: styles?.touchAction || "",
          initialScrollWidth,
          initialClientWidth,
          scrollLeftAfterProgrammaticMove: dock?.scrollLeft || 0,
          firstThreeFullyVisible,
          markStyles,
          viewportWidth: document.documentElement.clientWidth,
          documentWidth: document.documentElement.scrollWidth,
        };
      });
      assert.deepEqual(layout.ids.slice(0, 3), ["anniversary", "thanks", "library"], `${viewport.width}px mobile tool dock default order changed: ${JSON.stringify(layout)}`);
      assert.equal(layout.ids.length, 7, `${viewport.width}px mobile tool dock did not keep swipeable entries: ${JSON.stringify(layout)}`);
      assert.equal(layout.display, "flex", `${viewport.width}px mobile tool dock is not a horizontal card rail: ${JSON.stringify(layout)}`);
      assert.equal(layout.gridColumns, "none", `${viewport.width}px mobile tool dock unexpectedly uses a grid: ${JSON.stringify(layout)}`);
      assert.ok(layout.columnGap >= 8, `${viewport.width}px mobile tool dock gap is below 8px: ${JSON.stringify(layout)}`);
      assert.equal(layout.overflowX, "auto", `${viewport.width}px mobile tool dock is not horizontally scrollable: ${JSON.stringify(layout)}`);
      assert.equal(layout.overscrollBehaviorX, "contain", `${viewport.width}px mobile tool dock lacks a bounded horizontal scroll rail: ${JSON.stringify(layout)}`);
      assert.equal(layout.touchAction, "pan-x", `${viewport.width}px mobile tool dock does not accept horizontal touch panning: ${JSON.stringify(layout)}`);
      assert.ok(layout.initialScrollWidth > layout.initialClientWidth, `${viewport.width}px mobile tool dock has no hidden swipeable entries: ${JSON.stringify(layout)}`);
      assert.ok(layout.scrollLeftAfterProgrammaticMove > 0, `${viewport.width}px mobile tool dock did not move horizontally: ${JSON.stringify(layout)}`);
      assert.equal(layout.firstThreeFullyVisible, true, `${viewport.width}px mobile tool dock does not show three complete cards initially: ${JSON.stringify(layout)}`);
      assert.deepEqual(layout.markStyles.anniversary, layout.markStyles.library, `${viewport.width}px anniversary and library tool marks are not visually aligned: ${JSON.stringify(layout)}`);
      assert.ok(layout.rects.every(({ width, height }) => width > 0 && height >= 44), `${viewport.width}px mobile tool dock missed the touch target: ${JSON.stringify(layout)}`);
      assert.ok(layout.dockRect && layout.rects.slice(0, 3).every(({ left, right }) => left >= layout.dockRect.left - 1 && right <= layout.dockRect.right + 1), `${viewport.width}px mobile tool dock initial cards escaped its bounds: ${JSON.stringify(layout)}`);
      assert.ok(layout.documentWidth <= layout.viewportWidth + 1, `${viewport.width}px mobile tool dock caused page overflow: ${JSON.stringify(layout)}`);
      assert.deepEqual(result.errors, [], `${viewport.width}px mobile tool dock page errors: ${result.errors.join(" | ")}`);
    } finally {
      await closeFixturePage(result);
    }
  }
}

async function testLibraryWorkflowAndAlignment(browser) {
  const result = await openFixturePage({ viewport: { width: 1280, height: 860 } });
  try {
    const page = result.page;
    await page.waitForFunction(() => {
      const button = document.querySelector("#libraryOpen");
      return button && !button.hidden && getComputedStyle(button).display !== "none";
    }, null, { timeout: 10000 });
    await page.click("#libraryOpen");
    await page.waitForFunction(() => document.querySelector("#libraryDialog")?.open === true, null, { timeout: 10000 });
    await page.click("#libraryNewButton");
    await page.waitForSelector("#libraryTitleInput", { timeout: 10000 });
    await page.fill("#libraryTitleInput", "秋日京都随笔");
    const hasCategorySelect = await page.evaluate(() => Boolean(document.querySelector("#libraryCategorySelect") || document.querySelector("#libraryCategories")));
    assert.equal(hasCategorySelect, false, "library should not expose category selection clutter");
    const longNovel = `第一章 雨夜初遇\n\n${"清晨从哲学之道往南走，阳光透过枫叶落在石板路上。\n\n".repeat(18)}## 第二章 鸭川归途\n\n午后沿着鸭川折返。`;
    await page.fill("#libraryContentInput", longNovel);
    await page.waitForFunction(() => document.querySelectorAll("#libraryEditorChaptersList .library-chapter-item").length === 2, null, { timeout: 10000 });
    // Scroll textarea down before inserting an image and verify insertion does NOT jump scroll back to 0!
    const scrollBefore = await page.evaluate(() => {
      const ta = document.querySelector("#libraryContentInput");
      ta.scrollTop = 180;
      ta.setSelectionRange(24, 24);
      return ta.scrollTop;
    });
    const tinyPng = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
    await page.setInputFiles("#libraryImageFileInput", {
      name: "scene.png",
      mimeType: "image/png",
      buffer: tinyPng,
    });
    await page.waitForSelector("[data-library-image-caption='0']", { timeout: 10000 });
    // Wait for automatic cloud save without clicking Save!
    await page.waitForFunction(() => /已自动存档/.test(document.querySelector("#libraryAutosaveBadge")?.textContent || ""), null, { timeout: 10000 });
    const scrollAfterInsert = await page.evaluate(() => document.querySelector("#libraryContentInput")?.scrollTop ?? -1);
    assert.ok(Math.abs(scrollAfterInsert - scrollBefore) <= 4, `image insertion jumped textarea scroll: before=${scrollBefore}, after=${scrollAfterInsert}`);
    await page.fill("[data-library-image-caption='0']", "窗台黑猫与午后绿意");
    await page.click("[data-library-image-layout='0'][data-layout='compact']");
    await page.click("[data-library-action='finish-edit']");
    await page.waitForSelector("#libraryShelfList .library-doc-card", { timeout: 10000 });
    await page.waitForSelector(".library-article:not(.library-article-preview) .library-figure-compact figcaption", { timeout: 10000 });
    await page.click("#libraryShelfList [data-library-jump-chapter='1']");
    const rendered = await page.evaluate(() => {
      const dialogRect = document.querySelector("#libraryDialog")?.getBoundingClientRect();
      return {
        fullPage: Boolean(dialogRect && dialogRect.width >= window.innerWidth - 2 && dialogRect.height >= window.innerHeight - 2),
        title: document.querySelector(".library-article-title")?.textContent?.trim() || "",
        caption: document.querySelector(".library-article .library-figure-compact figcaption")?.textContent?.trim() || "",
        hasImg: Boolean(document.querySelector(".library-article .library-figure-compact img")?.getAttribute("src")),
        shelfCount: document.querySelectorAll("#libraryShelfList .library-doc-card").length,
        chapterCount: document.querySelectorAll("#libraryShelfList .library-chapter-item").length,
        activeChapter: document.querySelector("#libraryShelfList .library-chapter-item.is-active .library-chapter-title")?.textContent?.trim() || "",
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      };
    });
    assert.equal(rendered.fullPage, true, `library should use full viewport: ${JSON.stringify(rendered)}`);
    assert.equal(rendered.title, "秋日京都随笔");
    assert.equal(rendered.caption, "窗台黑猫与午后绿意");
    assert.equal(rendered.hasImg, true);
    assert.equal(rendered.shelfCount, 1);
    assert.equal(rendered.chapterCount, 2);
    assert.equal(rendered.activeChapter, "第二章 鸭川归途");
    assert.equal(rendered.overflow, false);
    assert.deepEqual(result.errors, [], `library workflow errors: ${result.errors.join(" | ")}`);
  } finally {
    await closeFixturePage(result);
  }
}

async function testThanksDialogVisualAlignment(browser) {
  const result = await openFixturePage({ viewport: { width: 390, height: 844 } });
  try {
    const page = result.page;
    await page.waitForFunction(() => {
      const button = document.querySelector("#thanksOpen");
      return button && !button.hidden && getComputedStyle(button).display !== "none";
    }, null, { timeout: 10000 });
    await page.click("#thanksOpen");
    await page.waitForSelector("#thanksDialog[open]", { state: "visible" });
    const styles = await page.evaluate(() => {
      const read = (elementOrSelector) => {
        const element = typeof elementOrSelector === "string"
          ? document.querySelector(elementOrSelector)
          : elementOrSelector;
        const style = getComputedStyle(element);
        return {
          border: style.border,
          borderRadius: style.borderRadius,
          background: style.backgroundColor,
          boxShadow: style.boxShadow,
          padding: style.padding,
        };
      };
      return {
        thanksDialog: read("#thanksDialog"),
        anniversaryDialog: read("#anniversaryDialog"),
        thanksHead: read("#thanksDialog .thanks-dialog-head"),
        anniversaryHead: read("#anniversaryDialog .anniversary-dialog-head"),
        thanksBody: read("#thanksDialog .thanks-dialog-body"),
        anniversaryBody: read("#anniversaryDialog .anniversary-dialog-body"),
        thanksClose: read("#thanksDialog .anniversary-close"),
        anniversaryClose: read("#anniversaryDialog .anniversary-close"),
      };
    });
    assert.deepEqual(styles.thanksDialog, styles.anniversaryDialog, `thanks dialog shell is not aligned: ${JSON.stringify(styles)}`);
    assert.deepEqual(styles.thanksHead, styles.anniversaryHead, `thanks dialog header is not aligned: ${JSON.stringify(styles)}`);
    assert.deepEqual(styles.thanksBody, styles.anniversaryBody, `thanks dialog body is not aligned: ${JSON.stringify(styles)}`);
    assert.deepEqual(styles.thanksClose, styles.anniversaryClose, `thanks dialog close button is not aligned: ${JSON.stringify(styles)}`);
    assert.equal(await page.locator("#routeOutlet [data-route-root='thanks']").count(), 0, "thanks dialog mounted a legacy route root");
    assert.equal(new URL(page.url()).searchParams.has("page"), false, "opening thanks changed the page route");
    await page.click("#thanksClose");
    await page.waitForFunction(() => !document.querySelector("#thanksDialog")?.open);
    await page.waitForFunction(() => document.activeElement?.id === "thanksOpen");
    assert.deepEqual(result.errors, [], `thanks dialog page errors: ${result.errors.join(" | ")}`);
  } finally {
    await closeFixturePage(result);
  }
}

const browser = await chromium.launch({ headless: true });
try {
  await testAnonymousColdRequestBudget(browser);
  await testDesktopViewerLazyBoundary(browser);
  await testMobileDiaryLazyBoundary(browser);
  await testSecretSyncDoesNotDependOnRouteController(browser);
  await testSecretPhotoViewer(browser);
  await testDynamicDiaryFilters(browser);
  await testHomeUiOptimization(browser);
  await testFeedMediaRetryLifecycle(browser);
  await testMobileDiaryGridAndDesktopRail(browser);
  await testSettingsRegistryInteractions(browser);
  await testShoppingDeleteDialogAppearance(browser);
  await testListSaveRecovery();
  await testWishCompletionRecovery();
  await testRecycleRecovery();
  await testDelayedFormBinding();
  await testInitialFeedReadOwnership();
  await testMobileDiaryActionsAndCategoryPicker(browser);
  await testCategoryPickerReadingPosition(browser);
  await testMobileComposerAndBorderlessCovers(browser);
  await testOrdinaryVideoLifecycle(browser);
  await testRapidNavigationLatestWins(browser);
  await testPhotoEditorLazyBoundary(browser);
  await testWeekendComposerAndDelete(browser);
  await testMobileCommentComposer(browser);
  await testDesktopCommentPreview();
  await testMobileDeepCommentLayout(browser);
  await testMobileToolDock(browser);
  await testLibraryWorkflowAndAlignment(browser);
  await testThanksDialogVisualAlignment(browser);
  await testFixtureSecretCrud(browser);
  console.log("C performance and interaction boundaries passed: lazy features, weekend forms, deletion focus, and deep mobile comment layout.");
} finally {
  await browser.close();
  await new Promise((resolveClose) => server.close(resolveClose));
}
