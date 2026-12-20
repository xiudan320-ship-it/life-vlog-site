import { createAppSplashController } from "./app-splash-controller.js";
import { createAppStartupController } from "./app-startup-controller.js";
import { parseRoute } from "./app-route-domain.js";
import { createPwaInstallController } from "./pwa-install-controller.js";
import { createPwaUpdateController } from "./pwa-update-controller.js";

/**
 * Start the already-assembled application shell. Splash, PWA lifecycle, and
 * startup sequencing live here so the controller graph stays independent of
 * browser boot policy.
 */
export function startAppRuntime(runtime) {
  const {
    elements,
    appSessionController,
    healthMonitor,
    performanceMonitor,
    performanceDiagnosticsView,
    restoreCloudflareSessionBackup,
    registerAppShellWorker,
    updateDiarySearchUi,
    renderFoodWheel,
    initializeFeedObserver,
    initializePullToRefresh,
    applyMobileFeedLayout,
    applyMobileSecretLayout,
    syncMobileComposerPlacement,
    setActivePage,
    switchPage,
    setGlobalStatus,
    showMiniToast,
  } = runtime;
  const appSplashController = createAppSplashController({
    documentTarget: document,
    windowTarget: window,
  });
  const pwaInstallController = createPwaInstallController({
    getElements: () => ({
      button: document.querySelector("#installAppButton"),
      hint: document.querySelector("#installAppHint"),
    }),
  });
  const pwaUpdateController = createPwaUpdateController({
    showToast: (...args) => showMiniToast?.(...args),
  });

  updateDiarySearchUi();
  renderFoodWheel();
  initializeFeedObserver();
  initializePullToRefresh();
  applyMobileFeedLayout();
  applyMobileSecretLayout();
  syncMobileComposerPlacement();

  const startupController = createAppStartupController({
    restoreCloudflareSessionBackup,
    initializeLocalSession: () => appSessionController.initializeLocalSession(),
    synchronizeRemoteSession: () => appSessionController.synchronizeRemoteSession(),
    completeSplash: () => appSplashController.complete(),
    performanceMonitor,
    initializePerformance: () => {
      healthMonitor.setStartupStage("performance");
      return performanceMonitor.initialize();
    },
    reportError: (error) => {
      healthMonitor.recordError("startup", error);
      healthMonitor.setStartupStage("failed");
      setGlobalStatus(`应用启动失败：${error?.message || "请刷新后重试"}`);
      showMiniToast("应用启动失败，请刷新重试", { kind: "error" });
    },
  });
  performanceDiagnosticsView.render();
  pwaInstallController.initialize();
  void pwaUpdateController.initialize().then((registered) => {
    if (!registered) registerAppShellWorker();
  });
  const initialRoute = parseRoute(window.location);
  setActivePage?.(initialRoute.page);
  let userScrolledDuringBoot = false;
  const markUserScroll = () => {
    userScrolledDuringBoot = true;
  };
  window.addEventListener("wheel", markUserScroll, { passive: true, once: true });
  window.addEventListener("touchstart", markUserScroll, { passive: true, once: true });

  function scrollToToolDockOnStartup() {
    if (userScrolledDuringBoot) return;
    if (initialRoute.page !== "gallery") return;
    if (window.location.hash && window.location.hash !== "#gallery") return;
    const dock = elements?.toolDock || document.querySelector(".tool-dock");
    if (!dock) return;
    const topbarHeight = document.querySelector(".topbar")?.getBoundingClientRect().height || 64;
    const rect = dock.getBoundingClientRect();
    if (!rect.height) return;
    const top = Math.max(0, (window.scrollY || 0) + rect.top - topbarHeight - 12);
    window.scrollTo({ top, behavior: "instant" });
  }

  if (initialRoute.page === "gallery" && !window.location.hash && "scrollRestoration" in history) {
    history.scrollRestoration = "manual";
  }

  void startupController.start({
    prepareBeforeSplash: initialRoute.page === "gallery",
    activateInitialRoute: () => switchPage(initialRoute.page, { historyMode: "replace", focusHeading: false }),
  }).then((ready) => {
    if (!ready) return;
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        scrollToToolDockOnStartup();
      });
    });
    window.setTimeout(() => {
      if (!userScrolledDuringBoot && (window.scrollY || 0) < 20) {
        scrollToToolDockOnStartup();
      }
    }, 180);
  });
}
