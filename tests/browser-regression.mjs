import assert from "node:assert/strict";
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { createCloudflareApiFixture } from "./fixtures/cloudflare-api-fixture.mjs";

const sourceRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const root = existsSync(join(sourceRoot, "dist", "index.html")) ? join(sourceRoot, "dist") : sourceRoot;
const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json; charset=utf-8",
};

const server = createServer((request, response) => {
  const rawPath = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  const relativePath = rawPath === "/" ? "index.html" : rawPath.replace(/^\/+/, "");
  const fixtureAssetPath = relativePath.startsWith("tests/assets/")
    ? relativePath.slice("tests/".length)
    : relativePath;
  const primaryRoot = relativePath.startsWith("tests/") ? sourceRoot : root;
  const primaryPath = normalize(join(primaryRoot, fixtureAssetPath));
  const sourceFallbackPath = normalize(join(sourceRoot, fixtureAssetPath));
  const filePath = existsSync(primaryPath) && statSync(primaryPath).isFile() ? primaryPath : sourceFallbackPath;
  if (!(filePath.startsWith(root) || filePath.startsWith(sourceRoot)) || !existsSync(filePath) || !statSync(filePath).isFile()) {
    response.writeHead(404).end("Not found");
    return;
  }
  response.writeHead(200, {
    "Content-Type": contentTypes[extname(filePath).toLowerCase()] || "application/octet-stream",
    "Cache-Control": "no-store",
  });
  createReadStream(filePath).pipe(response);
});

const localRegressionPort = 61234;
await new Promise((resolveListen, rejectListen) => {
  server.once("error", rejectListen);
  server.listen(localRegressionPort, "127.0.0.1", resolveListen);
});
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;
const browser = await chromium.launch({ headless: true });

async function assertNoHorizontalOverflow(page, label) {
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
  }));
  assert.ok(
    dimensions.document <= dimensions.viewport + 1,
    `${label} has horizontal overflow: ${dimensions.document}px > ${dimensions.viewport}px`
  );
}

async function assertMobileViewportContracts(page, label) {
  const contract = await page.evaluate(() => ({
    viewportTags: [...document.querySelectorAll('meta[name="viewport"]')].map((element) => element.getAttribute("content") || ""),
    viewportWidth: document.documentElement.clientWidth,
    documentWidth: document.documentElement.scrollWidth,
    controls: [...document.querySelectorAll("input, select, textarea")]
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        const styles = getComputedStyle(element);
        return !element.hidden && styles.display !== "none" && styles.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
      })
      .filter((element) => !["checkbox", "radio", "range"].includes(element.type))
      .map((element) => ({ id: element.id, fontSize: Number.parseFloat(getComputedStyle(element).fontSize) })),
  }));
  assert.deepEqual(contract.viewportTags, ["width=device-width, initial-scale=1.0, minimum-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover"], `${label} viewport contract is not exact`);
  assert.ok(contract.documentWidth <= contract.viewportWidth + 1, `${label} has horizontal overflow: ${contract.documentWidth}px > ${contract.viewportWidth}px`);
  assert.ok(contract.controls.every(({ fontSize }) => fontSize >= 16), `${label} has a focusable text control below 16px: ${JSON.stringify(contract.controls)}`);
}

async function testHomeShell(viewport, label, reducedMotion = "no-preference") {
  const context = await browser.newContext({ viewport, serviceWorkers: "block", reducedMotion });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.addInitScript(() => {
    window.__appSplashTrace = { seen: false, firstSeenVisible: false };
    const recordSplash = () => {
      const splash = document.querySelector("#appSplash");
      if (!splash) return;
      window.__appSplashTrace.seen = true;
      if (!splash.hidden && getComputedStyle(splash).display !== "none") {
        window.__appSplashTrace.firstSeenVisible = true;
      }
    };
    new MutationObserver(recordSplash).observe(document, {
      attributes: true,
      attributeFilter: ["class", "hidden"],
      childList: true,
      subtree: true,
    });
    recordSplash();
  });
  await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
  const splashTrace = await page.evaluate(() => ({
    ...window.__appSplashTrace,
    role: document.querySelector("#appSplash")?.getAttribute("role") || "",
  }));
  assert.equal(splashTrace.seen, true, `${label} splash was not mounted in the initial shell`);
  assert.equal(splashTrace.firstSeenVisible, true, `${label} splash was not visible before app initialization`);
  assert.equal(splashTrace.role, "status", `${label} splash status semantics are missing`);
  await page.waitForSelector("#appSplash[hidden]", { state: "attached", timeout: 30000 });
  if (reducedMotion === "reduce") {
    const splashMotion = await page.evaluate(() => ({
      mark: getComputedStyle(document.querySelector(".app-splash-mark")).animationName,
      copy: getComputedStyle(document.querySelector(".app-splash-copy")).animationName,
      progress: getComputedStyle(document.querySelector(".app-splash-progress i")).animationName,
    }));
    assert.equal(splashMotion.mark, "none", `${label} splash mark still animates with reduced motion`);
    assert.equal(splashMotion.copy, "none", `${label} splash copy still animates with reduced motion`);
    assert.equal(splashMotion.progress, "none", `${label} splash progress still animates with reduced motion`);
  }
  await page.waitForSelector(".topbar");
  assert.deepEqual(pageErrors, [], `${label} home shell runtime errors:\n${pageErrors.join("\n")}`);
  assert.equal(await page.locator("#brandName").textContent(), "咻蛋之家");
  assert.equal(await page.locator("body").getAttribute("aria-busy"), null, `${label} app stayed busy after boot`);
  const shellIsInteractive = await page.evaluate(() => ({
    header: document.querySelector("header")?.inert ?? true,
    main: document.querySelector("main")?.inert ?? true,
  }));
  assert.equal(shellIsInteractive.header, false, `${label} header stayed inert after boot`);
  assert.equal(shellIsInteractive.main, false, `${label} main stayed inert after boot`);
  await assertNoHorizontalOverflow(page, `${label} home shell`);
  if (viewport.width <= 700 || (viewport.height <= 700 && viewport.width > viewport.height)) {
    await assertMobileViewportContracts(page, `${label} home shell`);
  }

  const topbar = await page.locator(".topbar").boundingBox();
  assert.ok(topbar && topbar.width <= viewport.width + 1, `${label} topbar must fit viewport`);
  assert.ok(topbar && topbar.height >= 48 && topbar.height <= 190, `${label} topbar height is unstable`);
  await context.close();
}

async function testNavigationAndAuth(viewport, label) {
  const context = await browser.newContext({ viewport, serviceWorkers: "block" });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#appSplash[hidden]", { state: "attached", timeout: 30000 });
  await page.waitForSelector("#authCard:not([hidden])", { state: "visible", timeout: 30000 });

  const initialAuth = await page.evaluate(() => ({
    inviteHidden: document.querySelector("#inviteCodeField")?.hidden ?? false,
    loginHidden: document.querySelector("#loginButton")?.hidden ?? true,
    signupHidden: document.querySelector("#signupButton")?.hidden ?? true,
    forgotHidden: document.querySelector("#forgotPasswordButton")?.hidden ?? true,
    passwordAutocomplete: document.querySelector("#passwordInput")?.getAttribute("autocomplete") || "",
    labels: [...document.querySelectorAll(".auth-field > label")].map((label) => label.textContent.trim()),
  }));
  assert.equal(initialAuth.inviteHidden, true, `${label} invite field should be hidden in login mode`);
  assert.equal(initialAuth.loginHidden, false, `${label} login action should be visible by default`);
  assert.equal(initialAuth.signupHidden, true, `${label} signup action should be hidden by default`);
  assert.equal(initialAuth.forgotHidden, false, `${label} forgot-password action should be visible in login mode`);
  assert.equal(initialAuth.passwordAutocomplete, "current-password", `${label} login password autocomplete is incorrect`);
  assert.deepEqual(initialAuth.labels.slice(0, 2), ["用户名", "密码"], `${label} auth fields are missing visible labels`);

  await page.fill("#usernameInput", "luna");
  await page.fill("#passwordInput", "secret-password");
  await page.click("#authModeToggle");
  const signupAuth = await page.evaluate(() => ({
    inviteHidden: document.querySelector("#inviteCodeField")?.hidden ?? true,
    loginHidden: document.querySelector("#loginButton")?.hidden ?? true,
    signupHidden: document.querySelector("#signupButton")?.hidden ?? true,
    forgotHidden: document.querySelector("#forgotPasswordButton")?.hidden ?? true,
    passwordAutocomplete: document.querySelector("#passwordInput")?.getAttribute("autocomplete") || "",
    username: document.querySelector("#usernameInput")?.value || "",
    password: document.querySelector("#passwordInput")?.value || "",
    mode: document.querySelector("#authCard")?.dataset.authMode || "",
  }));
  assert.equal(signupAuth.inviteHidden, false, `${label} signup mode did not reveal invite field`);
  assert.equal(signupAuth.loginHidden, true, `${label} login action should hide in signup mode`);
  assert.equal(signupAuth.signupHidden, false, `${label} signup action should show in signup mode`);
  assert.equal(signupAuth.forgotHidden, true, `${label} forgot-password action should hide in signup mode`);
  assert.equal(signupAuth.passwordAutocomplete, "new-password", `${label} signup password autocomplete is incorrect`);
  assert.equal(signupAuth.username, "luna", `${label} auth mode switch cleared the username`);
  assert.equal(signupAuth.password, "secret-password", `${label} auth mode switch cleared the password`);
  assert.equal(signupAuth.mode, "signup", `${label} auth mode state is incorrect`);

  await page.click("#passwordToggle");
  const visiblePassword = await page.evaluate(() => ({
    type: document.querySelector("#passwordInput")?.type || "",
    pressed: document.querySelector("#passwordToggle")?.getAttribute("aria-pressed") || "",
    label: document.querySelector("#passwordToggle")?.getAttribute("aria-label") || "",
  }));
  assert.deepEqual(visiblePassword, {
    type: "text",
    pressed: "true",
    label: "隐藏密码",
  }, `${label} password visibility control did not enter visible state`);
  await page.click("#passwordToggle");
  await page.click("#authModeToggle");
  const loginAuth = await page.evaluate(() => ({
    inviteHidden: document.querySelector("#inviteCodeField")?.hidden ?? false,
    passwordType: document.querySelector("#passwordInput")?.type || "",
    passwordAutocomplete: document.querySelector("#passwordInput")?.getAttribute("autocomplete") || "",
    forgotHeight: Math.round(document.querySelector("#forgotPasswordButton")?.getBoundingClientRect().height || 0),
    mode: document.querySelector("#authCard")?.dataset.authMode || "",
  }));
  assert.equal(loginAuth.inviteHidden, true, `${label} login mode did not hide invite field again`);
  assert.equal(loginAuth.passwordType, "password", `${label} password input did not return to masked state`);
  assert.equal(loginAuth.passwordAutocomplete, "current-password", `${label} login password autocomplete did not restore`);
  assert.ok(loginAuth.forgotHeight >= 44, `${label} forgot-password target is too small: ${loginAuth.forgotHeight}px`);
  assert.equal(loginAuth.mode, "login", `${label} auth mode did not return to login`);

  await page.evaluate(() => {
    document.body.style.minHeight = "3200px";
    window.scrollTo({ top: 1800, behavior: "instant" });
  });
  assert.equal(await page.evaluate(() => Math.round(window.scrollY)), 1800, `${label} navigation fixture could not reach the source scroll position`);

  await page.click('[data-primary-nav-id="wishlist"]');
  await page.waitForFunction(() => document.activeElement?.dataset.pageHeading === "wishlist");
  const firstWishlist = await page.evaluate(() => ({
    scrollY: Math.round(window.scrollY),
    current: [...document.querySelectorAll('[data-primary-nav-id="gallery"], [data-primary-nav-id="wishlist"], [data-primary-nav-id="weekend"], [data-primary-nav-id="wardrobe"]')]
      .filter((button) => button.getAttribute("aria-current") === "page")
      .map((button) => button.dataset.primaryNavId),
  }));
  assert.equal(firstWishlist.scrollY, 0, `${label} first wishlist visit did not start at the top`);
  assert.deepEqual(firstWishlist.current, ["wishlist"], `${label} wishlist aria-current state is incorrect`);

  await page.evaluate(() => window.scrollTo({ top: 640, behavior: "instant" }));
  await page.click('[data-primary-nav-id="weekend"]');
  await page.waitForFunction(() => document.activeElement?.dataset.pageHeading === "weekend");
  assert.equal(await page.evaluate(() => Math.round(window.scrollY)), 0, `${label} first weekend visit did not start at the top`);

  await page.click('[data-primary-nav-id="wardrobe"]');
  await page.waitForSelector('#wardrobePage:not([hidden]) [data-page-heading="wardrobe"]', { state: "visible" });
  assert.equal(await page.locator("#wardrobePage").isVisible(), true, `${label} wardrobe page did not open`);

  await page.evaluate(() => window.scrollTo({ top: 420, behavior: "instant" }));
  await page.click('[data-primary-nav-id="wishlist"]');
  await page.waitForFunction(() => document.activeElement?.dataset.pageHeading === "wishlist");
  assert.equal(await page.evaluate(() => Math.round(window.scrollY)), 640, `${label} wishlist scroll position was not restored`);

  await page.click('[data-primary-nav-id="gallery"]');
  await page.waitForFunction(() => document.activeElement?.dataset.pageHeading === "gallery");
  assert.equal(await page.evaluate(() => Math.round(window.scrollY)), 1800, `${label} diary scroll position was not restored`);
  assert.deepEqual(
    await page.evaluate(() => [...document.querySelectorAll('[data-primary-nav-id="gallery"], [data-primary-nav-id="wishlist"], [data-primary-nav-id="weekend"], [data-primary-nav-id="wardrobe"]')]
      .filter((button) => button.getAttribute("aria-current") === "page")
      .map((button) => button.dataset.primaryNavId)),
    ["gallery"],
    `${label} diary aria-current state is incorrect`
  );
  assert.deepEqual(pageErrors, [], `${label} navigation/auth runtime errors:\n${pageErrors.join("\n")}`);
  await assertNoHorizontalOverflow(page, `${label} navigation/auth`);
  if (viewport.width <= 700 || (viewport.height <= 700 && viewport.width > viewport.height)) {
    await assertMobileViewportContracts(page, `${label} navigation/auth`);
  }
  await context.close();
}

async function testDiaryFeedLayout(viewport, label) {
  const context = await browser.newContext({ viewport, serviceWorkers: "block" });
  const fixture = createCloudflareApiFixture();
  await fixture.install(context);
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await installPseudoSession(page);
  try {
    await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#gallery .photo-card", { state: "visible", timeout: 30000 });
    await page.waitForFunction(() => [...document.querySelectorAll("#gallery .photo-card")].every((card) => {
      const span = Number.parseInt(getComputedStyle(card).getPropertyValue("--masonry-span"), 10);
      return Number.isFinite(span) && span >= 1;
    }), null, { timeout: 30000 });

    const layout = await page.evaluate(() => {
      const gallery = document.querySelector("#gallery");
      const cards = [...gallery.querySelectorAll(".photo-card")];
      const style = getComputedStyle(gallery);
      const rects = cards.map((card) => card.getBoundingClientRect());
      return {
        columns: style.gridTemplateColumns.split(" ").filter(Boolean).length,
        columnPositions: new Set(rects.map((rect) => Math.round(rect.left))).size,
        minCardWidth: Math.min(...rects.map((rect) => rect.width)),
        cardCount: cards.length,
        documentWidth: document.documentElement.scrollWidth,
        viewportWidth: document.documentElement.clientWidth,
      };
    });
    const expectedColumns = viewport.width > 920 ? 4 : 2;
    assert.equal(layout.columns, expectedColumns, `${label} diary feed column count changed: ${JSON.stringify(layout)}`);
    assert.ok(layout.columnPositions >= expectedColumns, `${label} diary feed did not populate every column: ${JSON.stringify(layout)}`);
    assert.ok(layout.cardCount >= expectedColumns, `${label} diary fixture did not render enough cards: ${JSON.stringify(layout)}`);
    if (expectedColumns === 4) {
      assert.ok(layout.minCardWidth >= 200, `${label} desktop diary cards became too narrow: ${JSON.stringify(layout)}`);
    }
    assert.ok(layout.documentWidth <= layout.viewportWidth + 1, `${label} diary feed overflowed horizontally: ${JSON.stringify(layout)}`);
    assert.deepEqual(pageErrors, [], `${label} diary feed runtime errors:\n${pageErrors.join("\n")}`);
  } finally {
    await fixture.dispose(context);
    await context.close();
  }
}

async function testPrimaryNavigationPreferences(viewport, label) {
  const context = await browser.newContext({ viewport, serviceWorkers: "block" });
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Tokyo" });
  const fixture = createCloudflareApiFixture({ moodDiaries: [{ id: "fixture-nav-mood", user_id: "local-regression-user", diary_date: today, mood: "happy", content: "", tags: [] }] });
  await fixture.install(context);
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await installPseudoSession(page);
  try {
    await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#appSplash[hidden]", { state: "attached", timeout: 30000 });
    await page.waitForSelector('[data-primary-nav-id="vlog"]', { state: "visible", timeout: 30000 });
    const defaultItems = await page.locator(".main-nav [data-primary-nav-id]").evaluateAll((buttons) => buttons.map((button) => button.dataset.primaryNavId));
    assert.deepEqual(defaultItems, ["gallery", "vlog", "wishlist", "weekend", "wardrobe"], `${label} default primary navigation is incorrect`);

    await page.click("#avatarButton");
    await page.click("#accountSettingsButton");
    await page.waitForSelector("#settingsDialog[open]", { state: "visible", timeout: 30000 });
    if (viewport.width <= 700) await page.click('[data-settings-section="settingsAppearance"]');
    await page.waitForSelector("#settingsPrimaryNavigation [data-primary-nav-toggle]", { state: "visible", timeout: 30000 });
    assert.equal(await page.locator('[data-primary-nav-toggle="recipes"]').isChecked(), false, `${label} recipes should be optional by default`);
    assert.match(
      await page.locator("#settingsPrimaryNavigation .settings-card-header p").textContent(),
      /最多显示 5 个入口/,
      `${label} navigation settings should explain the five-item limit`,
    );
    await page.locator('[data-primary-nav-toggle="wardrobe"]').uncheck();
    await page.waitForSelector('[data-primary-nav-id="wardrobe"]', { state: "detached" });
    await page.locator('[data-primary-nav-toggle="recipes"]').check();
    await page.waitForSelector('[data-primary-nav-id="recipes"]', { state: "visible" });
    await page.click('[data-primary-nav-move="recipes:up"]');
    const reordered = await page.locator(".main-nav [data-primary-nav-id]").evaluateAll((buttons) => buttons.map((button) => button.dataset.primaryNavId));
    assert.deepEqual(reordered, ["gallery", "vlog", "wishlist", "recipes", "weekend"], `${label} primary navigation order did not update`);
    assert.equal(await page.locator('[data-primary-nav-toggle="thanks"]').isDisabled(), true, `${label} sixth navigation entry should be disabled at the limit`);
    assert.equal(await page.locator('[data-primary-nav-toggle="secret"]').isDisabled(), true, `${label} sixth navigation entry should be disabled at the limit`);
    await page.click("#closeSettingsDialog");
    await page.waitForFunction(() => !document.querySelector("#settingsDialog")?.open);

    const navigationLayout = await page.evaluate(() => {
      const nav = document.querySelector(".main-nav");
      const buttons = [...document.querySelectorAll(".main-nav [data-primary-nav-id]")];
      const rects = buttons.map((button) => button.getBoundingClientRect());
      return {
        documentWidth: document.documentElement.scrollWidth,
        viewportWidth: document.documentElement.clientWidth,
        navWidth: nav?.clientWidth || 0,
        navScrollWidth: nav?.scrollWidth || 0,
        buttonCount: buttons.length,
        buttonRightMax: Math.max(...rects.map((rect) => rect.right), 0),
        navRight: nav?.getBoundingClientRect().right || 0,
        galleryGap: (() => {
          const overview = document.querySelector("#overview");
          const gallery = document.querySelector("#galleryHead");
          return overview && gallery && !overview.hidden ? gallery.getBoundingClientRect().top - overview.getBoundingClientRect().bottom : null;
        })(),
        minHeight: Math.min(...rects.map((rect) => rect.height)),
        minGap: Math.min(...rects.slice(1).map((rect, index) => rect.left - rects[index].right)),
      };
    });
    assert.ok(navigationLayout.minHeight >= 44, `${label} primary navigation target is too small: ${JSON.stringify(navigationLayout)}`);
    assert.ok(navigationLayout.minGap >= 7, `${label} primary navigation gap is too small: ${JSON.stringify(navigationLayout)}`);
    assert.ok(navigationLayout.buttonCount <= 5, `${label} primary navigation exceeded the five-item limit: ${JSON.stringify(navigationLayout)}`);
    assert.ok(navigationLayout.buttonRightMax <= navigationLayout.navRight + 1, `${label} final navigation entry is clipped: ${JSON.stringify(navigationLayout)}`);
    assert.ok(navigationLayout.documentWidth <= navigationLayout.viewportWidth + 1, `${label} primary navigation caused page overflow`);
    assert.ok(navigationLayout.navScrollWidth <= navigationLayout.navWidth + 1, `${label} five navigation entries should fit inside the navigation row: ${JSON.stringify(navigationLayout)}`);
    if (viewport.width <= 860 || (viewport.height <= 700 && viewport.width > viewport.height)) {
      assert.ok(navigationLayout.galleryGap !== null && navigationLayout.galleryGap <= 24, `${label} gallery heading is too far from today's overview: ${JSON.stringify(navigationLayout)}`);
    }

    const filterLayout = await page.evaluate(() => {
      const filters = document.querySelector("#galleryFilters");
      const styles = filters ? getComputedStyle(filters) : null;
      return { position: styles?.position || "", top: styles?.top || "" };
    });
    assert.ok(["static", "relative"].includes(filterLayout.position), `${label} diary filters are not in normal flow: ${JSON.stringify(filterLayout)}`);
    assert.ok(filterLayout.top === "auto" || filterLayout.top === "0px", `${label} diary filters retain a top offset: ${JSON.stringify(filterLayout)}`);

    await page.click('[data-primary-nav-id="vlog"]');
    await page.waitForFunction(() => document.querySelector('[data-primary-nav-id="vlog"]')?.getAttribute("aria-pressed") === "true");
    assert.equal(new URL(page.url()).searchParams.get("page"), null, `${label} VLOG created a route query parameter`);
    await page.click('[data-primary-nav-id="gallery"]');
    await page.waitForFunction(() => document.querySelector('[data-primary-nav-id="vlog"]')?.getAttribute("aria-pressed") === "false");

    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-primary-nav-id="recipes"]', { state: "visible", timeout: 30000 });
    const persisted = await page.locator(".main-nav [data-primary-nav-id]").evaluateAll((buttons) => buttons.map((button) => button.dataset.primaryNavId));
    assert.deepEqual(persisted, ["gallery", "vlog", "wishlist", "recipes", "weekend"], `${label} primary navigation preference did not persist`);
    assert.deepEqual(pageErrors, [], `${label} primary navigation page errors:\n${pageErrors.join("\n")}`);
  } finally {
    await fixture.dispose(context);
    await context.close();
  }
}

async function testGlobalLevelDialogEvents(viewport, label) {
  const context = await browser.newContext({ viewport, serviceWorkers: "block" });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await context.route("https://life-vlog-r2-upload.xiudan320-life.workers.dev/**", async (route) => {
    const headers = {
      "access-control-allow-origin": baseUrl,
      "access-control-allow-headers": "Authorization, Content-Type",
      "access-control-allow-methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
      "content-type": "application/json",
    };
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers });
      return;
    }
    const url = new URL(route.request().url());
    if (url.pathname === "/api/table/mood_diaries") {
      const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Tokyo" });
      await route.fulfill({ status: 200, headers, body: JSON.stringify({ data: [{ id: "level-today-mood", user_id: "level-dialog-regression-user", diary_date: today, mood: "happy", content: "", tags: [] }] }) });
      return;
    }
    await route.fulfill({ status: 200, headers, body: JSON.stringify({ data: [] }) });
  });
  await page.addInitScript(({ session }) => {
    localStorage.setItem("life-vlog-cloudflare-auth", JSON.stringify(session));
  }, {
    session: {
      access_token: "level-dialog-regression-token",
      expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      user: {
        id: "level-dialog-regression-user",
        email: "level-dialog-regression@fixture.local",
        user_metadata: { username: "level-dialog-regression" },
      },
    },
  });
  await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#appSplash[hidden]", { state: "attached", timeout: 30000 });
  await page.waitForSelector("#userMenu:not([hidden])", { state: "visible", timeout: 30000 });
  await page.waitForSelector("#vipBadge:not([hidden])", { state: "visible", timeout: 30000 });

  await page.click("#avatarButton");
  await page.waitForSelector("#userPopover:not([hidden])", { state: "visible" });
  await page.click("#xpPanel");
  await page.waitForSelector("#levelDialog[open]", { state: "visible" });
  await page.waitForSelector("#levelDialog [data-level-section]", { state: "visible" });
  const levelLayout = await page.locator("#levelDialog").evaluate((dialog) => {
    const nav = dialog.querySelector(".level-section-nav");
    const button = nav?.querySelector("button");
    return {
      navDisplay: nav ? getComputedStyle(nav).display : "",
      buttonDisplay: button ? getComputedStyle(button).display : "",
      buttonHeight: button?.getBoundingClientRect().height || 0,
      overflow: dialog.scrollWidth - dialog.clientWidth,
    };
  });
  assert.equal(levelLayout.navDisplay, "grid", `${label} level navigation styles did not load: ${JSON.stringify(levelLayout)}`);
  assert.equal(levelLayout.buttonDisplay, "grid", `${label} level buttons fell back to browser defaults: ${JSON.stringify(levelLayout)}`);
  assert.ok(levelLayout.buttonHeight >= 44 && levelLayout.overflow <= 1, `${label} level navigation is clipped or too small: ${JSON.stringify(levelLayout)}`);
  await page.click("#closeLevelDialog");
  await page.waitForFunction(() => !document.querySelector("#levelDialog")?.open);

  await page.click("#vipBadge");
  await page.waitForSelector("#levelDialog[open]", { state: "visible" });
  await page.locator("#levelDialog").evaluate((dialog) => {
    dialog.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await page.waitForFunction(() => !document.querySelector("#levelDialog")?.open);
  assert.deepEqual(pageErrors, [], `${label} level dialog runtime errors:\n${pageErrors.join("\n")}`);
  await context.close();
}

async function testMobileAlbumAndMoodScroll(viewport) {
  const context = await browser.newContext({ viewport, serviceWorkers: "block", reducedMotion: "reduce" });
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Tokyo" });
  const fixture = createCloudflareApiFixture({ seedMoodFamily: true, moodDiaries: [{ id: "fixture-scroll-mood", user_id: "fixture-user", diary_date: today, mood: "happy", content: "长日记滚动验收\n".repeat(180), tags: [] }] });
  await fixture.install(context);
  const page = await context.newPage();
  await page.addInitScript(() => localStorage.setItem("life-vlog-cloudflare-auth", JSON.stringify({ access_token: "fixture-token", expires_at: new Date(Date.now() + 3600000).toISOString(), user: { id: "fixture-user", email: "fixture-user@life-vlog.local", user_metadata: { username: "fixture-user" } } })));
  await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#todayMoodGrid .today-mood-seat");
  await page.click("#anniversaryOpen");
  for (const [title, type] of [["测试相伴纪念日名称需要自然换行", "together"], ["测试年度纪念日", "annual"]]) {
    await page.click("#anniversaryAdd");
    await page.fill("#anniversaryTitleInput", title);
    await page.selectOption("#anniversaryTypeInput", type);
    await page.fill("#anniversaryDateInput", "2020-01-01");
    await page.click("#anniversarySubmit");
    await page.waitForSelector("#anniversaryForm[hidden]", { state: "attached" });
  }
  for (const dark of [false, true]) {
    if (dark) {
      await page.click("#anniversaryClose");
      await page.click("#themeToggle");
      await page.click("#anniversaryOpen");
    }
    await page.evaluate(() => { document.documentElement.style.fontSize = "125%"; });
    const album = await page.locator("#anniversaryList").evaluate(list => {
      const cards = [...list.querySelectorAll(".anniversary-card")].map(card => card.getBoundingClientRect());
      return { tops: cards.map(card => card.top), lefts: cards.map(card => card.left), overflow: list.scrollWidth - list.clientWidth, controls: [...list.querySelectorAll("button")].map(button => { const r = button.getBoundingClientRect(); return { width: r.width, height: r.height }; }) };
    });
    assert.equal(album.tops[0], album.tops[1], `mobile album ${viewport.width}: cards are not in two columns`);
    assert.ok(album.lefts[1] > album.lefts[0] && album.overflow <= 1);
    assert.ok(album.controls.every(r => r.width >= 44 && r.height >= 44));
    if (process.env.LIST_UI_SCREENSHOTS) await page.screenshot({ path: `${process.env.LIST_UI_SCREENSHOTS}/album-${viewport.width}-${dark ? "dark" : "light"}.png` });
  }
  await page.click("#anniversaryClose");
  await page.locator('[data-today-mood-user="fixture-user"]').click();
  await page.waitForSelector("#moodDetailPanel:not([hidden])");
  const initialY = await page.evaluate(() => window.scrollY);
  const panel = page.locator(".mood-overlay-panel");
  assert.ok(await panel.evaluate(el => el.scrollHeight > el.clientHeight + 100), "long mood entry must remain scrollable");
  await panel.evaluate(el => { el.scrollTop = el.scrollHeight; });
  const bottom = await page.evaluate(() => ({ panelBottom: document.querySelector(".mood-overlay-panel").getBoundingClientRect().bottom, actionsBottom: document.querySelector("#moodDetailActions").getBoundingClientRect().bottom, overlayOverflow: document.querySelector("#moodOverlay").scrollHeight - document.querySelector("#moodOverlay").clientHeight }));
  assert.ok(bottom.panelBottom - bottom.actionsBottom >= 20 && bottom.panelBottom - bottom.actionsBottom <= 32, `mood detail trailing blank space: ${JSON.stringify(bottom)}`);
  assert.equal(bottom.overlayOverflow, 0);
  await page.mouse.move(viewport.width / 2, viewport.height - 30);
  await page.mouse.wheel(0, 2000);
  await page.mouse.move(viewport.width / 2, 10);
  await page.mouse.wheel(0, 2000);
  await page.waitForTimeout(150);
  assert.equal(await page.evaluate(() => window.scrollY), initialY, "mood detail end must not scroll the background");
  await page.waitForFunction(() => !document.querySelector(".mini-toast.visible"));
  if (process.env.LIST_UI_SCREENSHOTS) await page.screenshot({ path: `${process.env.LIST_UI_SCREENSHOTS}/mood-bottom-${viewport.width}.png` });
  await page.click("#moodDetailActions [data-mood-edit]");
  await page.fill("#moodEditorContent", "短日记底部验收");
  await page.click("#moodEditorSave");
  await page.waitForSelector("#moodOverlay[hidden]", { state: "attached" });
  assert.equal(await page.locator("#overview").isVisible(), true, "saving today's mood must return home");
  await page.locator('[data-today-mood-user="fixture-user"]').click();
  await page.waitForSelector("#moodDetailPanel:not([hidden])");
  const savedY = await page.evaluate(() => window.scrollY);
  assert.match(await page.locator("#moodDetailPanel").textContent(), /短日记底部验收/);
  await page.click("#moodOverlayClose");
  await page.waitForFunction(y => Math.abs(window.scrollY - y) <= 2 && getComputedStyle(document.documentElement).overflow !== "hidden", savedY);
  await context.close();
}

async function testMobileDensity(viewport, label) {
  const context = await browser.newContext({ viewport, serviceWorkers: "block", reducedMotion: "reduce", colorScheme: "light" });
  const fixture = createCloudflareApiFixture({ seedMoodFamily: true });
  await fixture.install(context);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem("life-vlog-cloudflare-auth", JSON.stringify({
    access_token: "fixture-token", expires_at: new Date(Date.now() + 3600000).toISOString(),
    user: { id: "fixture-user", email: "fixture-user@life-vlog.local", user_metadata: { username: "fixture-user" } },
  })));
  await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#todayMoodGrid .today-mood-seat");
  await page.waitForSelector("#moodOverlay:not([hidden]) #moodPickerPanel:not([hidden])");
  await page.click("#moodOverlayClose");
  await page.waitForSelector("#moodOverlay[hidden]", { state: "attached" });
  for (const dark of [false, true]) {
    if ((await page.locator("body").evaluate(body => body.classList.contains("theme-dark"))) !== dark) await page.click("#themeToggle");
    for (const scale of viewport.width <= 700 ? [1, 1.25] : [1]) {
      await page.evaluate(value => { document.documentElement.style.fontSize = `${100 * value}%`; }, scale);
      await page.click('[data-primary-nav-id="gallery"]');
      await page.waitForSelector("#overview:not([hidden]) .today-mood-seat");
      await assertNoHorizontalOverflow(page, `${label} home ${dark} ${scale}`);
      const home = await page.evaluate(() => {
        const size = selector => parseFloat(getComputedStyle(document.querySelector(selector)).fontSize);
        const height = selector => document.querySelector(selector).getBoundingClientRect().height;
        return { heading: size("#galleryHead h2"), overviewHeading: size("#overview h2"), overviewHeight: height("#overview"), seatHeights: [...document.querySelectorAll("#todayMoodGrid .today-mood-seat")].map(el => el.getBoundingClientRect().height), calendarHeight: height("#overviewMoodCalendar"), addHeight: height("#uploadToggle"), columns: getComputedStyle(document.querySelector("#gallery")).gridTemplateColumns.split(" ").length, monthDisplay: getComputedStyle(document.querySelector("#overviewMoodMonth")).display };
      });
      if (viewport.width <= 700) {
        assert.ok(home.heading <= 20 * scale + 1 && home.overviewHeading <= 20 * scale + 1, `${label} home headings oversized: ${JSON.stringify(home)}`);
        assert.ok(home.seatHeights.every(height => height >= 44 && height <= 85), `${label} mood summary size: ${JSON.stringify(home)}`);
        assert.ok(home.overviewHeight <= 170, `${label} overview not compact: ${JSON.stringify(home)}`);
        assert.ok(home.calendarHeight >= 44 && home.addHeight >= 44, `${label} home touch target shrank`);
        assert.equal(home.monthDisplay, "none");
        assert.equal(await page.locator("#diarySearchPanel").isVisible(), false, `${label} search should start collapsed`);
        assert.equal(await page.locator("#diaryFilterChips").isVisible(), true, `${label} collapsed search hid tags`);
        const addSurface = await page.locator("#uploadToggle").evaluate(el => ({ background: getComputedStyle(el).backgroundColor, ink: getComputedStyle(el).color }));
        assert.notEqual(addSurface.background, "rgba(0, 0, 0, 0)", `${label} add diary button has no background`);
        assert.notEqual(addSurface.background, addSurface.ink, `${label} add diary button text is unreadable`);
        await page.click("#diarySearchToggle");
        await page.waitForFunction(() => document.activeElement?.id === "diarySearchInput");
        const feedSpacing = await page.evaluate(() => ({ heading: document.querySelector("#galleryHead").getBoundingClientRect(), search: document.querySelector(".diary-search").getBoundingClientRect(), tags: document.querySelector("#diaryFilterChips").getBoundingClientRect(), status: document.querySelector("#globalStatus").getBoundingClientRect() }));
        assert.ok(feedSpacing.search.top - feedSpacing.heading.bottom <= 5 && feedSpacing.tags.top - feedSpacing.search.bottom <= 7, `${label} feed filters have excessive spacing`);
        assert.ok(feedSpacing.status.height <= 1, `${label} status text still occupies the feed heading`);
        const featuredChip = page.locator('#diaryFilterChips [data-filter="featured7"]');
        await featuredChip.click();
        await page.fill("#diarySearchInput", "fixture-no-matching-diary");
        await page.waitForSelector('#gallery [data-diary-empty-action="clear-search"]');
        await page.locator("#diarySearchInput").press("Escape");
        assert.equal(await page.locator("#diarySearchPanel").isVisible(), false);
        assert.equal(await page.locator("#diarySearchToggle").getAttribute("aria-expanded"), "false");
        assert.ok(await page.locator("#diarySearchToggle").evaluate(el => document.activeElement === el));
        assert.match(await page.locator("#diarySearchToggle").getAttribute("aria-label"), /fixture-no-matching-diary/);
        await page.locator("#diarySearchToggle").press("Enter");
        await page.waitForSelector("#diarySearchPanel:not([hidden])");
        assert.equal(await page.locator("#diarySearchInput").inputValue(), "fixture-no-matching-diary");
        await page.click("#diarySearchToggle");
        await page.waitForSelector("#diarySearchPanel[hidden]", { state: "attached" });
        await page.click('#gallery [data-diary-empty-action="clear-search"]');
        await page.waitForFunction(() => document.activeElement?.id === "diarySearchInput");
        assert.equal(await page.locator("#diarySearchInput").inputValue(), "");
        assert.equal(await featuredChip.getAttribute("aria-pressed"), "true");
        await page.locator("#diaryFilterChips .chip").first().click();
        await page.locator("#diarySearchInput").press("Escape");
        await page.locator('[data-today-mood-user="fixture-user"]').click();
        await page.waitForSelector("#moodOverlay:not([hidden]) #moodPickerPanel:not([hidden])");
        await page.click("#moodOverlayClose");
        await page.waitForSelector("#moodOverlay[hidden]", { state: "attached" });
        await page.locator("#overviewMoodCalendar").focus();
        await page.keyboard.press("Enter");
        await page.waitForSelector("#moodPage:not([hidden])");
        await page.click('[data-primary-nav-id="gallery"]');
        const chip = page.locator("#diaryFilterChips .chip").nth(1);
        await chip.click();
        assert.ok(await chip.evaluate(el => el.classList.contains("active")), `${label} diary filter stopped selecting`);
        await page.locator("#diaryFilterChips .chip").first().click();
        await assertMobileViewportContracts(page, `${label} home controls`);
      } else if (viewport.width >= 1024) {
        assert.equal(home.columns, 4, `${label} desktop diary columns changed`);
        assert.notEqual(home.monthDisplay, "none", `${label} desktop monthly mood disappeared`);
      }
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      if (process.env.LIST_UI_SCREENSHOTS) await page.screenshot({ path: `${process.env.LIST_UI_SCREENSHOTS}/density-${label}-home-${dark ? "dark" : "light"}-${scale}.png`, fullPage: true });
      await page.click('[data-primary-nav-id="wishlist"]');
      await page.waitForSelector('[data-wish-id="fixture-wish"]');
      await page.waitForFunction(() => document.activeElement?.dataset.pageHeading === "wishlist");
      const wish = await page.evaluate(() => ({ title: parseFloat(getComputedStyle(document.querySelector("#wishlistPageTitle")).fontSize), numberDisplay: getComputedStyle(document.querySelector(".wish-seq")).display, width: document.querySelector("#wishlistContent").getBoundingClientRect().width, cardTop: document.querySelector(".wish-card").getBoundingClientRect().top, headerTop: document.querySelector(".wishlist-page-header").getBoundingClientRect().top, controls: [...document.querySelectorAll("#wishlistToggle, #wishTabs button, .wish-menu-button, .wish-check-button")].map(el => ({ height: el.getBoundingClientRect().height, outline: getComputedStyle(el).outlineStyle })) }));
      if (viewport.width <= 700) {
        assert.equal(wish.title, 28 * scale, `${label} wishlist title size`);
        assert.equal(wish.numberDisplay, "none", `${label} decorative wish number still visible`);
        assert.ok(wish.cardTop - wish.headerTop <= 210, `${label} first wish card too low: ${JSON.stringify(wish)}`);
      }
      assert.ok(wish.width <= 961);
      assert.ok(wish.controls.every(control => control.height >= 44));
      await assertNoHorizontalOverflow(page, `${label} wishes ${dark} ${scale}`);
      await page.locator(".wish-menu-button").first().press("Enter");
      await page.waitForSelector(".wish-action-dialog[open]");
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector(".wish-action-dialog")?.open);
      assert.ok(await page.locator(".wish-menu-button").first().evaluate(el => el === document.activeElement), `${label} wish menu did not restore keyboard focus`);
      await page.locator(".wish-check-button").first().click();
      await page.waitForSelector("#wishCompleteDialog[open]");
      assert.equal(await page.locator(".wish-complete-body").evaluate(el => getComputedStyle(el).display), "grid", `${label} lazy completion dialog styles missing`);
      if (viewport.width <= 700) await assertMobileViewportContracts(page, `${label} completion dialog`);
      await page.click("#wishCompleteClose");
      await page.waitForFunction(() => !document.querySelector("#wishCompleteDialog")?.open);
      await page.click("#wishlistToggle");
      await page.waitForSelector("#wishlistForm:not([hidden])");
      if (viewport.width <= 700) await assertMobileViewportContracts(page, `${label} wish input`);
      await page.click("#wishlistToggle");
      await page.click('[data-wish-view="done"]');
      await page.waitForSelector("#wishlistList .wishlist-empty");
      await page.click('[data-wish-view="open"]');
      if (process.env.LIST_UI_SCREENSHOTS) await page.screenshot({ path: `${process.env.LIST_UI_SCREENSHOTS}/density-${label}-wish-${dark ? "dark" : "light"}-${scale}.png`, fullPage: true });
    }
  }
  assert.deepEqual(errors, [], `${label} density runtime errors`);
  await context.close();
}

async function testListThemeAndLayout(viewport, label) {
  const context = await browser.newContext({ viewport, serviceWorkers: "block", reducedMotion: "reduce", colorScheme: "light" });
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Tokyo" });
  const fixture = createCloudflareApiFixture({ moodDiaries: [{ id: "fixture-list-mood", user_id: "fixture-user", diary_date: today, mood: "happy", content: "", tags: [] }] });
  await fixture.install(context);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#appSplash[hidden]", { state: "attached" });
  for (const authenticated of [false, true]) {
    if (authenticated) {
      await page.evaluate(() => localStorage.setItem("life-vlog-cloudflare-auth", JSON.stringify({
        access_token: "fixture-token", expires_at: new Date(Date.now() + 3600000).toISOString(),
        user: { id: "fixture-user", email: "fixture-user@life-vlog.local", user_metadata: { username: "fixture-user" } },
      })));
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForSelector("#appSplash[hidden]", { state: "attached" });
    }
    for (const dark of [false, true]) {
      if ((await page.locator("body").evaluate(body => body.classList.contains("theme-dark"))) !== dark) await page.click("#themeToggle");
      for (const route of ["wishlist", "weekend"]) {
        await page.click(`[data-primary-nav-id="${route}"]`);
        await page.waitForSelector(`#${route}Page:not([hidden])`);
        await page.waitForFunction(() => getComputedStyle(document.body).getPropertyValue("--lv-bg").trim() !== "");
        if (authenticated) await page.waitForSelector(route === "wishlist" ? '[data-wish-id="fixture-wish"]' : '[data-weekend-id="fixture-weekend"]');
        const theme = await page.evaluate(() => {
          const css = getComputedStyle(document.body);
          const authTitle = document.querySelector("#authCard h2, #authCard h3");
          const luminance = color => {
            const channels = color.match(/[\d.]+/g).slice(0, 3).map(v => Number(v) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
            return channels.reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
          };
          const contrast = (a, b) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
          return {
            dark: document.body.classList.contains("theme-dark"), scheme: css.colorScheme,
            background: css.backgroundColor, mainBackground: getComputedStyle(document.querySelector("main")).backgroundColor,
            authContrast: authTitle ? contrast(getComputedStyle(authTitle).color, getComputedStyle(document.querySelector("#authCard")).backgroundColor) : 0,
            dateContrast: [...document.querySelectorAll(".wish-date")].map(el => contrast(getComputedStyle(el).color, getComputedStyle(el.closest(".wish-card")).backgroundColor)),
          };
        });
        assert.equal(theme.dark, dark, `${label} ${route} changed the selected theme`);
        assert.equal(theme.scheme, dark ? "dark" : "light");
        assert.ok(theme.mainBackground === theme.background || theme.mainBackground === "rgba(0, 0, 0, 0)", `${label} ${route} background diverged from the shell`);
        if (!authenticated) assert.ok(theme.authContrast >= 4.5, `${label} ${route} login heading contrast: ${JSON.stringify(theme)}`);
        assert.ok(theme.dateContrast.every(ratio => ratio >= 4.5), `${label} wish date contrast: ${JSON.stringify(theme)}`);
        await assertNoHorizontalOverflow(page, `${label} ${route}`);
        if (authenticated && route === "wishlist") {
          const layout = await page.evaluate(() => {
            const rect = selector => document.querySelector(selector).getBoundingClientRect();
            return { width: rect("#wishlistContent").width, addTop: rect("#wishlistToggle").top, tabsTop: rect("#wishTabs").top, firstTop: rect(".wish-card").top, heights: [...document.querySelectorAll("#wishlistToggle, #wishTabs button")].map(el => el.getBoundingClientRect().height) };
          });
          assert.ok(layout.width <= 961, `${label} wish list exceeded reading width`);
          assert.ok(layout.heights.every(height => height >= 44), `${label} touch targets shrank`);
          if (viewport.width < 700) {
            assert.ok(Math.abs(layout.addTop - layout.tabsTop) <= 1, `${label} add and filters did not share a row: ${JSON.stringify(layout)}`);
            assert.ok(layout.firstTop - layout.addTop <= 60, `${label} first card too far below controls`);
          }
          await page.click("#wishlistToggle");
          await page.waitForSelector("#wishlistForm:not([hidden])");
          if (viewport.width < 700) await assertMobileViewportContracts(page, `${label} expanded wish form`);
          else await assertNoHorizontalOverflow(page, `${label} expanded wish form`);
          await page.click("#wishlistToggle");
          await page.click('[data-wish-view="done"]');
          await page.waitForSelector("#wishlistList .wishlist-empty");
          await page.click('[data-wish-view="open"]');
        }
        if (process.env.LIST_UI_SCREENSHOTS) await page.screenshot({ path: `${process.env.LIST_UI_SCREENSHOTS}/${label}-${route}-${dark ? "dark" : "light"}-${authenticated ? "session" : "guest"}.png`, fullPage: true });
      }
    }
  }
  assert.deepEqual(errors, [], `${label} list page runtime errors`);
  await context.close();
}

async function testDesktopPageRails(viewport, label) {
  const context = await browser.newContext({ viewport, serviceWorkers: "block" });
  const page = await context.newPage();
  await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".topbar");
  await page.click('[data-primary-nav-id="wishlist"]');
  await page.waitForSelector("#wishlistPage:not([hidden])");
  await page.click('[data-primary-nav-id="weekend"]');
  await page.waitForSelector("#weekendPage:not([hidden])");

  const rails = await page.evaluate(() => {
    for (const selector of [
      "#wishlistPage",
      "#wishlistContent",
      "#shoppingContent",
      "#weekendPage",
      "#weekendComposer",
      "#weekendList",
    ]) {
      document.querySelector(selector)?.removeAttribute("hidden");
    }

    const main = document.querySelector("main");
    const mainStyle = getComputedStyle(main);
    const mainRect = main.getBoundingClientRect();
    const contentRail = mainRect.width - parseFloat(mainStyle.paddingLeft) - parseFloat(mainStyle.paddingRight);
    const widthOf = (selector) => document.querySelector(selector)?.getBoundingClientRect().width || 0;
    const leftOf = (selector) => document.querySelector(selector)?.getBoundingClientRect().left || 0;

    return {
      contentRail,
      wishlistHeader: widthOf(".wishlist-page-header"),
      wishlistContent: widthOf("#wishlistContent"),
      shoppingContent: widthOf("#shoppingContent"),
      wishlistTabsLeft: leftOf(".wishlist-module-tabs"),
      wishlistHeaderLeft: leftOf(".wishlist-page-header"),
      weekendHeader: widthOf(".weekend-page-header"),
      weekendComposer: widthOf(".weekend-composer"),
      weekendList: widthOf(".weekend-list"),
    };
  });

  assert.ok(rails.contentRail > 960, `${label} desktop content rail did not expand: ${JSON.stringify(rails)}`);
  for (const [name, width] of Object.entries(rails).filter(([key]) => [
    "wishlistHeader",
    "wishlistContent",
    "shoppingContent",
    "weekendHeader",
    "weekendComposer",
    "weekendList",
  ].includes(key))) {
    assert.ok(
      Math.abs(width - (name.startsWith("weekend") ? rails.contentRail : 960)) <= 1,
      `${label} ${name} does not align to the shared desktop rail: ${JSON.stringify(rails)}`
    );
  }
  assert.ok(
    Math.abs(rails.wishlistTabsLeft - rails.wishlistHeaderLeft) <= 1,
    `${label} wishlist module tabs are not aligned to the page rail: ${JSON.stringify(rails)}`
  );
  await assertNoHorizontalOverflow(page, `${label} desktop page rails`);
  await context.close();
}

async function testDiaryDetail(viewport, label) {
  const context = await browser.newContext({ viewport, serviceWorkers: "block" });
  const page = await context.newPage();
  await page.goto(`${baseUrl}/tests/diary-detail-visual.html`, { waitUntil: "load" });
  await page.waitForSelector("#photoDialog[open]");
  await assertNoHorizontalOverflow(page, `${label} diary detail`);

  const state = await page.evaluate(() => {
    const dialog = document.querySelector("#photoDialog");
    const article = dialog.querySelector("article");
    const comments = dialog.querySelector(".photo-comments");
    const image = dialog.querySelector("#dialogImage");
    const dialogRect = dialog.getBoundingClientRect();
    const imageRect = image.getBoundingClientRect();
    return {
      dialogHeight: dialogRect.height,
      dialogWidth: dialogRect.width,
      imageWidth: imageRect.width,
      imageHeight: imageRect.height,
      articleScrollHeight: article.scrollHeight,
      articleClientHeight: article.clientHeight,
      commentsHeight: comments.getBoundingClientRect().height,
    };
  });
  assert.ok(state.dialogWidth <= viewport.width + 1, `${label} diary dialog width overflow`);
  assert.ok(state.dialogHeight <= viewport.height + 1, `${label} diary dialog height overflow`);
  assert.ok(state.imageWidth > 0 && state.imageHeight > 0, `${label} diary image is blank`);
  assert.ok(state.commentsHeight > 100, `${label} comments must remain reachable`);

  const scrollTarget = viewport.width >= 900 ? "#photoDialog > article" : "#photoDialog";
  await page.locator(scrollTarget).evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  await page.waitForTimeout(50);
  const canReachEnd = await page.locator(scrollTarget).evaluate(
    (element) => element.scrollTop + element.clientHeight >= element.scrollHeight - 2
  );
  assert.ok(canReachEnd, `${label} long diary cannot scroll to the end`);
  await context.close();
}

async function testWeekendLayout(viewport, label) {
  const context = await browser.newContext({ viewport, serviceWorkers: "block", reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto(`${baseUrl}/tests/weekend-visual.html`, { waitUntil: "load" });
  await assertNoHorizontalOverflow(page, `${label} weekend layout`);
  await page.screenshot({ path: join(root, "tests", `weekend-layout-${label}.png`), fullPage: true });

  const cards = await page.locator(".weekend-card").evaluateAll((elements) =>
    elements.map((card) => {
      const main = card.querySelector(".weekend-card-main");
      const date = card.querySelector(".weekend-date");
      const body = card.querySelector(".weekend-card-body");
      const stateControl = card.querySelector(".weekend-state-control");
      const openControl = card.querySelector(".weekend-state-control.is-open");
      const stamp = card.querySelector(".weekend-state-control.is-complete, .weekend-state-stamp");
      const cardRect = card.getBoundingClientRect();
      const mainRect = main.getBoundingClientRect();
      const dateRect = date.getBoundingClientRect();
      const bodyRect = body.getBoundingClientRect();
      const stateControlRect = stateControl?.getBoundingClientRect();
      const stampRect = stamp?.getBoundingClientRect();
      return {
        cardDisplay: getComputedStyle(card).display,
        cardWidth: Math.round(cardRect.width),
        cardHeight: Math.round(cardRect.height),
        mainWidth: Math.round(mainRect.width),
        datePosition: getComputedStyle(date).position,
        dateWidth: Math.round(dateRect.width),
        bodyWidth: Math.round(bodyRect.width),
        stateControlWidth: stateControlRect ? Math.round(stateControlRect.width) : 0,
        stateControlHeight: stateControlRect ? Math.round(stateControlRect.height) : 0,
        stateControlText: openControl?.textContent.trim() || "",
        hasOpenControl: Boolean(openControl),
        stateControlBottom: stateControlRect ? Math.round(stateControlRect.bottom) : 0,
        stateControlRight: stateControlRect ? Math.round(stateControlRect.right) : 0,
        stampWidth: stampRect ? Math.round(stampRect.width) : 0,
        stampHeight: stampRect ? Math.round(stampRect.height) : 0,
        stampTop: stampRect ? Math.round(stampRect.top) : 0,
        stampRight: stampRect ? Math.round(stampRect.right) : 0,
        cardTop: Math.round(cardRect.top),
        cardBottom: Math.round(cardRect.bottom),
        cardRight: Math.round(cardRect.right),
      };
    })
  );
  assert.equal(cards.length, 3, `${label} weekend fixture is incomplete`);
  for (const card of cards) {
    assert.equal(card.cardDisplay, "block", `${label} weekend card inherited the legacy grid: ${JSON.stringify(card)}`);
    assert.equal(card.datePosition, "static", `${label} weekend date inherited legacy absolute positioning: ${JSON.stringify(card)}`);
    assert.ok(Math.abs(card.cardWidth - card.mainWidth) <= 1, `${label} weekend card main does not fill its card: ${JSON.stringify(card)}`);
    assert.ok(card.bodyWidth >= 130, `${label} weekend card body is squeezed: ${JSON.stringify(card)}`);
    assert.ok(card.stateControlWidth >= 44 && card.stateControlHeight >= 44, `${label} weekend completion target is too small: ${JSON.stringify(card)}`);
  }
  const openCards = cards.filter((card) => card.hasOpenControl);
  assert.equal(openCards.length, 1, `${label} open weekend card is missing its action circle`);
  assert.equal(openCards[0].stateControlText, "", `${label} open weekend action should be an empty circle: ${JSON.stringify(openCards[0])}`);
  assert.ok(openCards[0].stateControlWidth >= 44 && openCards[0].stateControlHeight >= 44, `${label} open weekend action circle is too small: ${JSON.stringify(openCards[0])}`);
  assert.ok(openCards[0].stateControlBottom > openCards[0].cardTop + openCards[0].cardHeight / 2, `${label} open weekend action circle is not placed at the lower edge: ${JSON.stringify(openCards[0])}`);
  assert.ok(openCards[0].stateControlRight < openCards[0].cardRight, `${label} open weekend action circle is not inset from the right edge: ${JSON.stringify(openCards[0])}`);
  assert.ok(cards[0].cardHeight <= (viewport.width <= 700 ? 300 : 240), `${label} simple weekend card is too tall: ${JSON.stringify(cards[0])}`);
  assert.ok(cards[0].dateWidth <= (viewport.width <= 700 ? 64 : 88), `${label} weekend date tile is oversized: ${JSON.stringify(cards[0])}`);
  const completedCards = cards.filter((card) => card.stampWidth > 0);
  assert.equal(completedCards.length, 2, `${label} completed weekend cards are missing their stamp`);
  for (const card of completedCards) {
    const minStampSize = viewport.width <= 700 ? 60 : 72;
    assert.ok(card.stampWidth >= minStampSize && card.stampHeight >= minStampSize, `${label} completion stamp is too small: ${JSON.stringify(card)}`);
    assert.ok(card.stampTop < card.cardTop, `${label} completion stamp does not rise above the card corner: ${JSON.stringify(card)}`);
    assert.ok(card.stampRight > card.cardRight, `${label} completion stamp does not reach beyond the card corner: ${JSON.stringify(card)}`);
  }
  await page.addStyleTag({ content: "html { font-size: 125%; }" });
  await assertNoHorizontalOverflow(page, `${label} weekend layout with larger text`);
  await context.close();
}

async function testComponentStates(viewport, label) {
  const context = await browser.newContext({ viewport, serviceWorkers: "block" });
  const page = await context.newPage();
  await page.goto(`${baseUrl}/tests/component-regression.html`, { waitUntil: "load" });
  await assertNoHorizontalOverflow(page, `${label} component states`);

  const wishlistColumns = await page.locator(".wishlist-list").evaluate(
    (list) => getComputedStyle(list).gridTemplateColumns.split(" ").filter(Boolean).length
  );
  assert.equal(wishlistColumns, 1, `${label} wishlist must use one row per item`);
  const wishCards = await page.locator(".wish-card").evaluateAll((cards) =>
    cards.map((card) => ({
      height: Math.round(card.getBoundingClientRect().height),
      width: Math.round(card.getBoundingClientRect().width),
      imageHeight: Math.round(card.querySelector(".wish-card-image-button").getBoundingClientRect().height),
      imageWidth: Math.round(card.querySelector(".wish-card-image-button").getBoundingClientRect().width),
      actionsBottom: Math.round(card.querySelector(".wish-card-tools").getBoundingClientRect().bottom),
      cardBottom: Math.round(card.getBoundingClientRect().bottom),
    }))
  );
  assert.equal(wishCards.length, 2, `${label} wish fixture is incomplete`);
  assert.ok(
    Math.abs(wishCards[0].imageHeight - wishCards[1].imageHeight) <= 1,
    `${label} wishlist image regions have different heights`
  );
  const maxImageSize = viewport.width <= 700 ? 104 : 140;
  const maxCardHeight = viewport.width <= 700 ? 320 : 280;
  const receipt = await page.locator(".wish-completion-note").boundingBox();
  assert.ok(receipt && receipt.height >= 24, `${label} completion receipt is collapsed`);
  for (const card of wishCards) {
    assert.ok(card.imageWidth <= maxImageSize, `${label} wishlist image is too wide: ${JSON.stringify(card)}`);
    assert.ok(card.imageHeight <= maxImageSize, `${label} wishlist image is too tall: ${JSON.stringify(card)}`);
    assert.ok(card.height <= maxCardHeight, `${label} wishlist row is too tall: ${JSON.stringify(card)}`);
    assert.ok(
      card.actionsBottom <= card.cardBottom + 1,
      `${label} wishlist actions overlap card boundary: ${JSON.stringify(card)}`
    );
  }

  const weekendPreview = await page.locator(".weekend-scenes button").evaluateAll((buttons) => {
    const visible = buttons.filter((button) => getComputedStyle(button).display !== "none");
    return {
      visible: visible.length,
      rows: new Set(visible.map((button) => Math.round(button.getBoundingClientRect().top))).size,
      lastOverlay: visible.length ? getComputedStyle(visible.at(-1), "::after").content : "",
    };
  });
  assert.equal(weekendPreview.visible, viewport.width <= 700 ? 6 : 8, `${label} weekend preview is not two rows`);
  assert.equal(weekendPreview.rows, 2, `${label} weekend preview row count is incorrect`);
  assert.match(weekendPreview.lastOverlay, /查看全部/, `${label} weekend preview has no open-all cue`);

  const previewLimit = viewport.width <= 700 ? 6 : 8;
  await page.locator(".weekend-scenes button").nth(previewLimit - 1).click();
  const albumWindow = await page.locator("#weekendAlbumDialog").evaluate((dialog) => ({
    open: dialog.open,
    photos: dialog.querySelectorAll("[data-weekend-album-image]").length,
    title: dialog.querySelector("#weekendAlbumTitle")?.textContent || "",
    overflow: dialog.scrollWidth > dialog.clientWidth,
  }));
  const unchangedPreview = await page.locator(".weekend-scenes button").evaluateAll((buttons) => ({
    visible: buttons.filter((button) => getComputedStyle(button).display !== "none").length,
    opened: document.body.dataset.weekendGalleryOpened || "",
  }));
  assert.equal(albumWindow.open, true, `${label} weekend album window did not open`);
  assert.equal(albumWindow.photos, 10, `${label} weekend album window is missing images`);
  assert.match(albumWindow.title, /公园里慢慢走一圈/, `${label} weekend album title is incorrect`);
  assert.equal(albumWindow.overflow, false, `${label} weekend album window overflows horizontally`);
  assert.equal(unchangedPreview.visible, previewLimit, `${label} weekend card expanded in place`);
  assert.equal(unchangedPreview.opened, "", `${label} first weekend click opened the lightbox`);
  await page.locator("[data-weekend-album-image]").first().click();
  assert.equal(
    await page.locator("body").getAttribute("data-weekend-gallery-opened"),
    "true",
    `${label} weekend album image did not open the lightbox`
  );
  assert.equal(
    await page.locator("#weekendAlbumDialog").getAttribute("open"),
    null,
    `${label} album window stayed open behind the lightbox`
  );

  const toolbar = await page.locator(".secret-album-toolbar").boundingBox();
  assert.ok(toolbar && toolbar.width > 0 && toolbar.height > 0, `${label} secret selection toolbar is missing`);
  assert.ok(toolbar && toolbar.width <= viewport.width, `${label} secret selection toolbar overflows`);
  await context.close();
}

async function testSecretAppendLinkPaste(viewport, label) {
  const context = await browser.newContext({ viewport, serviceWorkers: "block" });
  const page = await context.newPage();
  await page.goto(`${baseUrl}/tests/component-regression.html`, { waitUntil: "load" });
  const result = await page.evaluate(async () => {
    const { bindSecretAlbumActions } = await import("../modules/secret-gallery-view.js");
    const host = document.createElement("div");
    host.innerHTML = `
      <form data-secret-append-form>
        <textarea data-secret-append-links></textarea>
        <input data-secret-append-files type="file" />
      </form>`;
    document.body.append(host);
    const calls = [];
    bindSecretAlbumActions({
      container: host,
      handlers: {
        getClipboardFiles: () => [],
        append: (payload) => calls.push({ linksText: payload.linksText || "", hasForm: payload.form === host.querySelector("[data-secret-append-form]") }),
      },
    });
    const plainClipboard = new DataTransfer();
    plainClipboard.setData("text/plain", "https://example.com/secret-image.png");
    const plainEvent = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(plainEvent, "clipboardData", { value: plainClipboard });
    host.querySelector("[data-secret-append-form]").dispatchEvent(plainEvent);

    const richClipboard = new DataTransfer();
    richClipboard.setData("text/plain", "https://example.com/image-page");
    richClipboard.setData(
      "text/html",
      '<a href="https://example.com/image-page"><img src="https://cdn.example.com/secret-image.jpg?width=1200&amp;quality=90"></a>'
    );
    const richEvent = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(richEvent, "clipboardData", { value: richClipboard });
    host.querySelector("[data-secret-append-form]").dispatchEvent(richEvent);
    host.remove();
    return {
      plainPrevented: plainEvent.defaultPrevented,
      richPrevented: richEvent.defaultPrevented,
      calls,
    };
  });
  assert.equal(result.plainPrevented, true, `${label} plain secret URL paste was not handled`);
  assert.equal(result.richPrevented, true, `${label} rich secret image paste was not handled`);
  assert.deepEqual(result.calls, [
    { linksText: "https://example.com/secret-image.png", hasForm: true },
    { linksText: "https://cdn.example.com/secret-image.jpg?width=1200&quality=90", hasForm: true },
  ], `${label} secret URL paste did not choose the actual image source`);
  await context.close();
}

const pseudoSession = {
  access_token: "local-regression-token",
  expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  user: {
    id: "local-regression-user",
    email: "luna@life-vlog.local",
    user_metadata: { username: "luna", login_username: "luna" },
  },
};

async function installPseudoSession(page, { corruptCaches = false } = {}) {
  await page.addInitScript(({ session, corrupt }) => {
    localStorage.setItem("life-vlog-cloudflare-auth", JSON.stringify(session));
    localStorage.setItem(
      "life-vlog-recipes:luna",
      corrupt ? "{" : JSON.stringify([{ id: "cached-recipe", name: "本地菜谱", ingredients: [], steps: [] }])
    );
    localStorage.setItem(
      "life-vlog-weekend-plans:luna",
      corrupt ? "{" : JSON.stringify([{ id: "cached-weekend", title: "本地周末", date: "2030-01-01", images: [] }])
    );
  }, { session: pseudoSession, corrupt: corruptCaches });
}

async function openNotificationFixture({ notifications = [], notificationDelayMs = 0, notificationFailureCount = 0, notificationFailureMode = "server" } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Tokyo" });
  const fixture = createCloudflareApiFixture({ notifications, notificationDelayMs, notificationFailureCount, notificationFailureMode, moodDiaries: [{ id: "fixture-notif-mood", user_id: "local-regression-user", diary_date: today, mood: "happy", content: "", tags: [] }] });
  await fixture.install(context);
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await installPseudoSession(page);
  await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#appSplash[hidden]", { state: "attached", timeout: 30000 });
  await page.waitForSelector("#notificationButton:not([hidden])", { state: "visible", timeout: 30000 });
  return { context, fixture, page, pageErrors };
}

async function testNotificationPanel() {
  const notification = {
    notification_id: "fixture-notification",
    user_id: "local-regression-user",
    type: "thanks",
    actor_username: "Fixture User",
    body: "谢谢你的记录",
    is_read: false,
    created_at: "2030-01-02T00:00:00.000Z",
  };
  const slow = await openNotificationFixture({ notifications: [notification], notificationDelayMs: 1400 });
  try {
    const startedAt = Date.now();
    await slow.page.click("#notificationButton");
    await slow.page.waitForSelector("#notificationDialog[open]", { state: "visible" });
    assert.ok(Date.now() - startedAt < 500, "notification dialog waited for the network before opening");
    await slow.page.waitForSelector('[data-notification-state="loading"]', { state: "visible" });
    await slow.page.click("#closeNotificationDialog");
    await slow.page.waitForFunction(() => !document.querySelector("#notificationDialog")?.open);
    await slow.page.waitForFunction(() => document.activeElement?.id === "notificationButton");
    await slow.page.waitForTimeout(1700);
    assert.equal(await slow.page.locator("#notificationDialog").isVisible(), false, "notification dialog reopened after being closed during loading");
    assert.ok(
      slow.fixture.requests.filter(({ method, path }) => method === "POST" && path === "/api/rpc/get_my_notifications").length <= 1,
      "notification click started a duplicate request while loading"
    );
    assert.deepEqual(slow.pageErrors, [], `slow notification page errors: ${slow.pageErrors.join("\n")}`);
  } finally { await slow.context.close(); }

  const success = await openNotificationFixture({ notifications: [notification] });
  try {
    await success.page.waitForFunction(() => performance.getEntriesByName("remote-sync-complete").length > 0);
    const before = success.fixture.requests.filter(({ method, path }) => method === "POST" && path === "/api/rpc/get_my_notifications").length;
    await success.page.locator("#notificationButton").evaluate((button) => {
      button.click();
      button.click();
    });
    await success.page.waitForSelector('[data-notification-id="fixture-notification"]', { state: "visible" });
    await success.page.locator("#notificationBadge").waitFor({ state: "hidden" });
    const after = success.fixture.requests.filter(({ method, path }) => method === "POST" && path === "/api/rpc/get_my_notifications").length;
    assert.ok(after <= before + 1, "repeated notification clicks were not deduplicated");
    assert.equal(success.fixture.writes.some(({ path, action }) => path === "/api/table/notifications" && action === "update"), true, "notification read state was not persisted");
    await success.page.click('[data-notification-id="fixture-notification"]');
    await success.page.waitForSelector("#thanksDialog[open]", { state: "visible" });
    await success.page.waitForFunction(() => !location.search.includes("page=thanks"));
    await success.page.waitForFunction(() => !document.querySelector("#notificationDialog")?.open);
    assert.deepEqual(success.pageErrors, [], `successful notification page errors: ${success.pageErrors.join("\n")}`);
  } finally { await success.context.close(); }

  const retry = await openNotificationFixture({ notificationDelayMs: 900, notificationFailureCount: 1, notificationFailureMode: "offline" });
  try {
    await retry.page.click("#notificationButton");
    await retry.page.waitForSelector('[data-notification-state="error"]', { state: "visible", timeout: 10000 });
    await retry.page.click("[data-notification-retry]");
    await retry.page.waitForSelector('[data-notification-state="empty"]', { state: "visible", timeout: 10000 });
    assert.ok(
      retry.fixture.requests.filter(({ method, path }) => method === "POST" && path === "/api/rpc/get_my_notifications").length >= 2,
      "notification retry did not issue a second request"
    );
    assert.deepEqual(retry.pageErrors, [], `retry notification page errors: ${retry.pageErrors.join("\n")}`);
  } finally { await retry.context.close(); }
}

async function testWeekendCompletionUploadAssembly() {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  const pageErrors = [];
  const fixture = createCloudflareApiFixture();
  await fixture.install(context);
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.addInitScript(() => {
    const nativeFetch = window.fetch.bind(window);
    window.__weekendUploadCalls = [];
    window.fetch = async (input, init) => {
      const requestUrl = typeof input === "string" ? input : input?.url || "";
      if (requestUrl.endsWith("/upload") && init?.body instanceof FormData) {
        const file = init.body.get("file");
        window.__weekendUploadCalls.push({
          fileName: file?.name || "",
          folder: init.body.get("folder") || "",
          name: init.body.get("name") || "",
        });
      }
      return nativeFetch(input, init);
    };
    localStorage.setItem("life-vlog-cloudflare-auth", JSON.stringify({
      access_token: "fixture-weekend-upload-token",
      expires_at: "2099-01-01T00:00:00.000Z",
      user: {
        id: "fixture-user",
        email: "fixture-user@life-vlog.local",
        user_metadata: { username: "fixture-user" },
      },
    }));
  });

  try {
    await page.goto(`${baseUrl}/?page=weekend`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#appSplash[hidden]", { state: "attached", timeout: 30000 });
    await page.waitForSelector('#weekendPage:not([hidden]) [data-weekend-id="fixture-weekend"]', { timeout: 30000 });
    await page.locator('[data-weekend-id="fixture-weekend"] [data-toggle-weekend]').click();
    await page.waitForSelector("#weekendCompletionDialog[open]");
    await page.locator("#weekendCompletionInput").setInputFiles({
      name: "fixture-recap.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
        "base64"
      ),
    });
    await page.waitForSelector("#weekendCompletionPreviews:not([hidden])");
    await page.locator("#weekendCompletionSubmit").click();
    await page.waitForFunction(
      () => !document.querySelector("#weekendCompletionDialog")?.open,
      null,
      { timeout: 30000 }
    );

    const result = await page.evaluate(() => ({
      cards: [...document.querySelectorAll("[data-weekend-id]")].map((card) => ({
        id: card.dataset.weekendId,
        label: card.getAttribute("aria-label") || "",
        done: card.classList.contains("done"),
      })),
      status: document.querySelector("#weekendStatus")?.textContent || "",
      uploads: window.__weekendUploadCalls,
    }));
    assert.deepEqual(pageErrors, [], `weekend completion page errors:\n${pageErrors.join("\n")}`);
    assert.equal(result.uploads.length, 1, `expected one recap upload, got ${JSON.stringify(result.uploads)}`);
    assert.equal(result.uploads[0].folder, "weekend-recap");
    assert.match(result.uploads[0].name, /^fixture-weekend-[0-9]+-1$/);
    assert.match(result.uploads[0].fileName, /^fixture-weekend-[0-9]+-1\.jpg$/);
    assert.ok(result.cards.some((card) => card.done && /已完成/.test(card.label)), `completed weekend card missing: ${JSON.stringify(result)}`);
    assert.match(result.status, /完成回顾已保存/);
  } finally {
    await fixture.dispose(context);
    await context.close();
  }
}

async function testAuthenticatedHomeStartup() {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  const page = await context.newPage();
  const pageErrors = [];
  const scripts = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("request", (request) => {
    if (request.resourceType() === "script" || request.resourceType() === "stylesheet") scripts.push(request.url());
  });
  await installPseudoSession(page, { corruptCaches: true });
  const startedAt = Date.now();
  await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
  try {
  await page.waitForSelector("#appSplash[hidden]", { state: "attached", timeout: 2000 });
  } catch (error) { console.error("Startup page errors:", pageErrors); throw error; }
  const boot = await page.evaluate(() => ({
    busy: document.body.getAttribute("aria-busy"),
    authHidden: document.querySelector("#authCard")?.hidden,
    userMenuHidden: document.querySelector("#userMenu")?.hidden,
    galleryDisabled: document.querySelector('[data-primary-nav-id="gallery"]')?.disabled,
  }));
  assert.ok(Date.now() - startedAt <= 2000, "authenticated home splash exceeded the 2 second budget");
  assert.ok(!scripts.some(url => /gallery-route-/.test(url)), "home must not fetch layout after showing the shell");
  assert.equal(await page.locator("#pullRefreshIndicator").evaluate(el => getComputedStyle(el).position), "fixed", "refresh styling must load before opening settings");
  assert.equal(boot.busy, null, "authenticated home stayed aria-busy");
  assert.equal(boot.authHidden, true, "authenticated home still shows the auth card");
  assert.equal(boot.userMenuHidden, false, "authenticated home did not expose the user menu");
  assert.equal(boot.galleryDisabled, false, "authenticated home gallery navigation is not interactive");
  assert.deepEqual(pageErrors, [], `authenticated home page errors:\n${pageErrors.join("\n")}`);
  assert.equal(
    scripts.some((url) => /(?:recipes|weekend|wardrobe|secret|settings)-route-/.test(url)),
    false,
    `authenticated gallery cold start requested page route chunks: ${scripts.join("\n")}`
  );
  await context.close();
}

async function testAuthenticatedDeepLink(pageName) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  const page = await context.newPage();
  const pageErrors = [];
  const routeScripts = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("request", (request) => {
    if (request.resourceType() === "script" && request.url().includes(`${pageName}-route-`)) routeScripts.push(request.url());
  });
  await installPseudoSession(page, { corruptCaches: true });
  await page.goto(`${baseUrl}/?page=${pageName}`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(`#${pageName}Page:not([hidden])`, { state: "attached", timeout: 5000 });
  await page.waitForFunction((route) => document.querySelector(`#${route}Page`)?.hidden === false, pageName, { timeout: 5000 });
  assert.equal(await page.locator("#appSplash").isHidden(), true, `${pageName} deep link left splash visible`);
  assert.equal(await page.locator("body").getAttribute("aria-busy"), null, `${pageName} deep link left body busy`);
  assert.equal(routeScripts.length, 1, `${pageName} route chunk was loaded ${routeScripts.length} times`);
  assert.deepEqual(pageErrors, [], `${pageName} deep link page errors:\n${pageErrors.join("\n")}`);
  const cacheKeys = await page.evaluate((route) => Object.keys(localStorage).filter((key) => key.startsWith(`life-vlog-${route === "recipes" ? "recipes" : "weekend-plans"}:`)), pageName);
  assert.deepEqual(cacheKeys, [`life-vlog-${pageName === "recipes" ? "recipes" : "weekend-plans"}:luna`], `${pageName} cache scope was not user-specific`);
  await context.close();
}

async function testOfflineShell() {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "allow" });
  const page = await context.newPage();
  await page.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
  await page.waitForSelector("#appSplash[hidden]", { state: "attached", timeout: 30000 });
  await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistrations()).some((registration) => registration.active), null, { timeout: 30000 });
  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded", timeout: 15000 });
  await page.waitForSelector(".topbar", { timeout: 15000 });
  await page.waitForSelector("#appSplash[hidden]", { state: "attached", timeout: 15000 });
  assert.equal(await page.locator(".topbar").count(), 1, "offline shell did not restore the topbar");
  assert.equal(await page.locator("#appSplash").isHidden(), true, "offline shell left the splash visible");
  await context.close();
}

try {
  for (const width of [375, 390, 430]) await testMobileAlbumAndMoodScroll({ width, height: 844 });
  for (const width of [375, 390, 430, 768, 1024, 1440]) await testMobileDensity({ width, height: width < 700 ? 844 : 900 }, `density-${width}`);
  await testListThemeAndLayout({ width: 390, height: 844 }, "list-mobile");
  await testListThemeAndLayout({ width: 1440, height: 900 }, "list-desktop");
  await testAuthenticatedHomeStartup();
  await testAuthenticatedDeepLink("recipes");
  await testAuthenticatedDeepLink("weekend");
  await testWeekendCompletionUploadAssembly();
  await testPrimaryNavigationPreferences({ width: 375, height: 812 }, "primary-small-mobile");
  await testPrimaryNavigationPreferences({ width: 390, height: 844 }, "primary-mobile");
  await testPrimaryNavigationPreferences({ width: 430, height: 932 }, "primary-large-mobile");
  await testPrimaryNavigationPreferences({ width: 844, height: 390 }, "primary-landscape");
  await testPrimaryNavigationPreferences({ width: 768, height: 1024 }, "primary-tablet");
  await testPrimaryNavigationPreferences({ width: 1440, height: 900 }, "primary-desktop");
  await testHomeShell({ width: 1440, height: 900 }, "desktop");
  await testHomeShell({ width: 390, height: 844 }, "mobile");
  await testHomeShell({ width: 375, height: 812 }, "small-mobile-reduced-motion", "reduce");
  await testHomeShell({ width: 430, height: 932 }, "large-mobile");
  await testHomeShell({ width: 844, height: 390 }, "mobile-landscape");
  await testNavigationAndAuth({ width: 390, height: 844 }, "mobile");
  await testNavigationAndAuth({ width: 1440, height: 900 }, "desktop");
  await testDiaryFeedLayout({ width: 390, height: 844 }, "mobile");
  await testDiaryFeedLayout({ width: 1440, height: 900 }, "desktop");
  await testGlobalLevelDialogEvents({ width: 390, height: 844 }, "mobile");
  await testGlobalLevelDialogEvents({ width: 1440, height: 900 }, "desktop");
  await testNotificationPanel();
  await testDesktopPageRails({ width: 1440, height: 900 }, "desktop");
  await testDiaryDetail({ width: 1440, height: 900 }, "desktop");
  await testDiaryDetail({ width: 390, height: 844 }, "mobile");
  await testWeekendLayout({ width: 1440, height: 900 }, "desktop");
  await testWeekendLayout({ width: 390, height: 844 }, "mobile");
  await testWeekendLayout({ width: 375, height: 812 }, "small-mobile");
  await testWeekendLayout({ width: 844, height: 390 }, "mobile-landscape");
  await testComponentStates({ width: 1440, height: 900 }, "desktop");
  await testComponentStates({ width: 390, height: 844 }, "mobile");
  await testSecretAppendLinkPaste({ width: 1440, height: 900 }, "desktop");
  await testSecretAppendLinkPaste({ width: 390, height: 844 }, "mobile");
  await testOfflineShell();
  console.log("Browser regression checks passed for desktop and mobile.");
} finally {
  await browser.close();
  await new Promise((resolveClose) => server.close(resolveClose));
}
