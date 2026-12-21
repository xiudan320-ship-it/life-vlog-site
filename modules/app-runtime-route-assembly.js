import { bindAppEvents } from "./app-event-bindings.js";
import { collectRouteElements } from "./app-elements.js";
import { createAppRouteContext, createRouteControllerOptionsLoader } from "./app-route-context.js";
import { createNavigationState, createSessionState } from "./app-state.js";
import { createAppNavigationController } from "./app-navigation-controller.js";
import { createAppSessionController } from "./app-session-controller.js";
import { createPrimaryNavigationController } from "./primary-navigation-controller.js";
import { createRouteLoader } from "./route-loader.js";
import { createLazyControllerProxy } from "./lazy-controller.js";
import { createTodayMoodController } from "./today-mood-controller.js";

export function createPageControllerRegistry() {
  const pageControllers = {};
  const secretController = createLazyControllerProxy(pageControllers, "secret");
  const wardrobeController = createLazyControllerProxy(pageControllers, "wardrobe");
  const recipeController = createLazyControllerProxy(pageControllers, "recipe");
  const wishlistController = createLazyControllerProxy(pageControllers, "wishlist");
  const shoppingController = createLazyControllerProxy(pageControllers, "shopping");
  const wishlistHubController = createLazyControllerProxy(pageControllers, "wishlistHub");
  const weekendController = createLazyControllerProxy(pageControllers, "weekend");
  const familySettingsController = createLazyControllerProxy(pageControllers, "familySettings");
  const settingsShellController = createLazyControllerProxy(pageControllers, "settingsShell");
  const offlineSettingsController = createLazyControllerProxy(pageControllers, "offlineSettings");
  const dataSafetyController = createLazyControllerProxy(pageControllers, "dataSafety");
  const callLoaded = (controller, method, ...args) => (
    controller.isLoaded ? controller.get()[method]?.(...args) : undefined
  );

  return Object.freeze({
    pageControllers,
    secretController,
    wardrobeController,
    recipeController,
    wishlistController,
    shoppingController,
    wishlistHubController,
    weekendController,
    familySettingsController,
    settingsShellController,
    offlineSettingsController,
    dataSafetyController,
    callLoaded,
  });
}
export const pageControllerRegistry = createPageControllerRegistry();
export const {
  pageControllers,
  secretController,
  wardrobeController,
  recipeController,
  wishlistController,
  shoppingController,
  wishlistHubController,
  weekendController,
  familySettingsController,
  settingsShellController,
  offlineSettingsController,
  dataSafetyController,
  callLoaded,
} = pageControllerRegistry;

export function createRuntimeRouteEntry({
  elements,
  documentTarget = document,
  performanceMonitor,
  healthMonitor,
  state,
  services,
  config,
  baseCore,
  shell,
  account,
  media,
  feature,
  pages,
}) {
  const synchronizeAccountData = async (...args) => {
    const result = await account.actions.synchronizeAccountData?.(...args);
    await pages.pageControllers.moodDiary?.refreshContext?.();
    return result;
  };
  const core = Object.freeze({
    ...baseCore,
    ...shell.actions,
    ...account.actions,
    ...media.actions,
    ...feature.diaryComposerActions,
    ...feature.foodWheelActions,
    ...feature.pushActions,
    ...feature.anniversaryActions,
    ...feature.gratitudeActions,
    ...feature.offlineCacheActions,
    uploadImageFile: services.assetController.uploadImageFile,
    copyUrlToR2: services.assetController.copyUrlToR2,
    deleteR2Object: services.assetController.deleteR2Object,
    compressImage: services.assetController.compressImage,
    uploadToR2: services.assetController.uploadToR2,
    cleanupStoredImagePaths: services.assetController.cleanupStoredImagePaths,
    synchronizeAccountData,
    renderOfflineSettingsSummary: (...args) => pages.offlineSettingsController.ensureCacheManagementUi(...args),
    performanceDiagnostics: shell.performanceDiagnosticsView,
  });
  const controllers = {
    toolDock: shell.toolDockController,
    library: shell.libraryController,
    profilePreferences: account.profilePreferencesController,
    secretPin: account.secretPinController,
    photoViewer: media.photoViewerController,
    photoDetail: media.photoDetailController,
    secret: pages.secretController,
    diaryFeed: shell.diaryFeedController,
    diaryComposer: feature.diaryComposerController,
    foodWheel: feature.foodWheelController,
    anniversary: feature.anniversaryController,
    recipe: pages.recipeController,
    wishlist: pages.wishlistController,
    wishlistHub: pages.wishlistHubController,
    weekend: pages.weekendController,
    gratitude: feature.gratitudeController,
    familySettings: pages.familySettingsController,
    settingsShell: pages.settingsShellController,
    social: shell.socialController,
    auth: feature.authController,
    offlineCache: feature.offlineCacheController,
    offlineSettings: pages.offlineSettingsController,
    layoutSettings: shell.layoutSettingsController,
    gamification: account.gamificationController,
    push: feature.pushController,
    textScale: shell.textScaleController,
    performanceDiagnostics: shell.performanceDiagnosticsView,
  };
  return createAppRouteRuntime({
    elements,
    documentTarget,
    performanceMonitor,
    healthMonitor,
    state,
    services,
    config,
    core,
    feature,
    pages,
    controllers,
  });
}

/**
 * Assemble route-scoped controller options, navigation, session, and event
 * binding. The controller graph supplies domain actions; this module owns the
 * route boundary that connects them to lazy page controllers.
 */

export function createAppRouteRuntime({
  elements,
  documentTarget = document,
  performanceMonitor,
  healthMonitor,
  state,
  services,
  config,
  core,
  feature,
  pages,
  controllers,
}) {
  const {
    secretRepository,
    secretDataService,
    wardrobeRepository,
    householdRepository,
    diaryRepository,
    mediaCacheService,
    cloudflareBackend,
  } = services;
  const {
    secretActions,
    recipeActions,
    wishlistActions,
    weekendActions,
    dataSafetyActions,
    trashActions,
    diaryComposerActions,
    authActions,
    offlineCacheActions,
    foodWheelActions,
    pushActions,
    anniversaryActions,
    gratitudeActions,
    familySettingsState,
    dataSafetyState,
  } = feature;
  const {
    secretController,
    recipeController,
    wishlistController,
    shoppingController,
    wishlistHubController,
    weekendController,
    familySettingsController,
    settingsShellController,
    offlineSettingsController,
    callLoaded,
  } = pages;
  const pageControllerMap = pages.pageControllers;
  const {
    vlogMode,
    secretState,
    getSecretDefaultFolderId,
    setSecretDefaultFolderId,
    getSortedPhotos,
    getDisplayTitle,
    getPlainNote,
    isMissingCloudSchema,
    openPhoto,
    showPhotoDialogPreservingScroll,
    renderDialogMedia,
    fitSecretViewerImage,
    refreshDiaryViewerToolbar,
    refreshSecretViewerToolbar,
    resetSecretImageZoom,
    setSecretViewerStatus,
    updateSecretToolbarTop,
    getAuthorName,
    getAuthorAvatar,
    uploadImageFile,
    slugify,
    copyUrlToR2,
    deleteR2Object,
    confirmAction,
    awardExperience,
    normalizeUuid,
    escapeHtml,
    getSessionDisplayName,
    renderOverview,
    renderFoodWheel,
    renderSettingsToolOrderPanel,
    refreshPushSettings,
    openSettingsChildDialog,
    reopenSettingsAfterChildDialog,
    renderSettingsSummary,
    renderOfflineSettingsSummary,
    loadFamilyLevelProfiles,
    loadPhotos,
    synchronizeWeekendPlans,
    loadGratitudeNotes,
    loadFamilyContext,
    getPhotoImages,
    getAppCacheStats,
    normalizeSecretImages,
    formatDate,
    formatFileSize,
    openWishImage,
    openWeekendImageGallery,
    getClipboardImageUrl,
    getLocalDateKey,
    setGlobalStatus,
    setSecretStatus,
    showMiniToast,
    dismissMiniToast,
    isMobileViewport,
    renderWeekendReminderNotice,
    renderFeedRefreshNotice,
    updateFeedLoader,
    applyMobileSecretLayout,
    closeMobileDiaryPage,
    getExperienceLevel,
    isAdminAccount,
    isSecretUnlocked,
    loadExperience,
    markSecretLeft,
    openSecretPinDialog,
    setUploadExpanded,
    saveConfig,
    openRandomMemory,
    updateNetworkStatus,
    loadHomeName,
    updateDiaryBackTopButton,
    getSessionDisplayName: getEventSessionDisplayName,
  } = core;
  let appNavigationController = null;
  let todayMoodControllerPromise = null;
  let moodEntryOverlayPromise = null;
  const loadMoodEntryOverlay = () => {
    moodEntryOverlayPromise ||= todayMoodControllerPromise.then(async (todayMoodController) => {
      const { createMoodEntryOverlayController } = await import("./mood-entry-overlay-controller.js");
      return createMoodEntryOverlayController({
        elements,
        domain: todayMoodController.getMoodDomain(),
        repository: todayMoodController.getRepository(),
        getSession: () => state.session,
        getFamilyMembers: () => state.familyMembers,
        getAuthorName,
        getAuthorAvatar,
        showToast: showMiniToast,
        confirmAction,
        getTodayKey: todayMoodController.getTodayKey,
        onReturnHome: todayMoodController.returnHome,
        onMutation: async (payload) => {
          todayMoodController.applyMutation(payload);
          const [moodResult] = await Promise.allSettled([
            pageControllerMap.moodDiary?.handleMutation?.(payload),
            pageControllerMap.todayMood?.refresh?.({ forceMonth: true, forceDay: true }),
          ]);
          if (moodResult.status === "rejected") throw moodResult.reason;
          if (moodResult.value === false) throw new Error("本月汇总同步失败，可稍后重试");
          return moodResult.value;
        },
        windowTarget: documentTarget.defaultView,
      });
    }).catch((error) => {
      moodEntryOverlayPromise = null;
      throw error;
    });
    return moodEntryOverlayPromise;
  };
  const moodEntryOverlayController = Object.freeze({
    open: async (...args) => (await loadMoodEntryOverlay()).open(...args),
    close: async (...args) => (await loadMoodEntryOverlay()).close(...args),
    dispatch: async (...args) => (await loadMoodEntryOverlay()).dispatch(...args),
  });
  pageControllerMap.moodEntryOverlay = moodEntryOverlayController;
  todayMoodControllerPromise = Promise.resolve().then(() => {
    const controller = createTodayMoodController({
      elements,
      state,
      getAuthorName,
      switchPage: (...args) => appNavigationController?.switchPage(...args) ?? false,
      overlayController: moodEntryOverlayController,
      windowTarget: documentTarget.defaultView,
    });
    pageControllerMap.todayMood = controller;
    controller.render();
    return controller;
  });
  const {
    createClient: createCloudflareClient,
    request: cloudflareRequest,
  } = cloudflareBackend;
  const {
    renderCachedSecretItems,
    saveSecretItemsCache,
    renderCachedPhotoFeed,
    loadCacheCapacityMb,
    saveCacheCapacityMb,
    scheduleOfflineMediaCache,
    loadMediaCachePolicy,
    saveMediaCachePolicy,
    collectSecretOfflineMediaUrls,
    collectDiaryOfflineMediaUrls,
    cacheOfflineMedia,
    clearAppCache: clearOfflineCache,
    refreshCacheInfo,
    getAppCacheStats: getFeatureCacheStats,
  } = offlineCacheActions;
  const {
    renderGratitudeNotes,
    openThanksDialog,
    closeThanksDialog,
    setSelectedThanksColor,
  } = gratitudeActions;
  const {
    renderRecipes,
    renderWishes,
    renderShopping,
    renderWeekendPlans,
  } = {
    renderRecipes: (...args) => callLoaded(recipeController, "render", ...args),
    renderWishes: (...args) => callLoaded(wishlistController, "render", ...args),
    renderShopping: (...args) => callLoaded(shoppingController, "render", ...args),
    renderWeekendPlans: (...args) => callLoaded(weekendController, "render", ...args),
  };
  const {
    renderAnniversaries,
    loadAnniversaries,
  } = anniversaryActions;
  const {
    renderCloudBackups,
    renderTrashItems,
    runOfflineDiagnostics,
    renderUploadCenter,
  } = dataSafetyActions;
  const {
    createTrashItem,
    rollbackTrashItem,
    confirmWishDeletion,
    loadTrashItems,
    restoreTrashItem,
    permanentlyDeleteTrashItem,
    getTrashOwnershipLabel,
  } = trashActions;
  const {
    getQueuedDiaryUploads,
    isDiaryUploadQueueProcessing: isQueueProcessing,
    removeQueuedDiaryUpload,
    processDiaryUploadQueue,
    setUploadExpanded: setDiaryUploadExpanded,
  } = diaryComposerActions;
  const {
    ensurePushSettingsPage,
    openPushDestination,
    refreshPushSettings: refreshPushSettingsFromController,
    syncExistingPushSubscription,
  } = pushActions;
  const {
    applyMobileFeedLayout,
    applyMobileSecretLayout: applyMobileSecretLayoutFromController,
    syncMobileComposerPlacement,
  } = core;
  const {
    getImageFilesFromClipboard,
  } = secretActions;
  const primaryNavigationController = createPrimaryNavigationController({
    root: elements.mainNav,
    getSettingsRoot: () => elements.settingsDialog,
    preferenceStore: services.preferenceStore,
    preferenceKey: config.primaryNavigationKey,
    getSession: () => state.session,
    getActivePage: () => state.activePage,
    getActiveFilter: () => state.activeFilter,
    routeAction: (item) => {
      if (item.route === "gallery") {
        setDiaryUploadExpanded(false);
        vlogMode.close();
      }
      const navigation = appNavigationController?.switchPage(item.route) ?? false;
      if (item.route === "recipes") {
        return Promise.resolve(navigation).then((opened) => {
          if (opened) elements.recipesPage?.scrollIntoView({ behavior: "smooth", block: "start" });
          return opened;
        });
      }
      return navigation;
    },
    modeActions: {
      vlog: () => vlogMode.open(),
    },
    dialogActions: {
      thanks: () => openThanksDialog?.(),
    },
  });
  controllers.primaryNavigation = primaryNavigationController;
  const routeControllerOptionsContext = {
    elements,
    state,
    services,
    config,
    core,
    feature,
    pages,
    secretState,
    secretRepository,
    assetController: services.assetController,
    albumImageLimit: config.albumImageLimit,
    allFolderId: config.secretAllFolderId,
    favoritesFolderId: config.secretFavoritesFolderId,
    mobileDialogBreakpoint: config.mobileDialogBreakpoint,
    getSecretDefaultFolderId,
    setSecretDefaultFolderId,
    saveSecretItemsCache,
    renderCachedSecretItems,
    setGlobalStatus,
    setSecretStatus,
    showMiniToast,
    dismissMiniToast,
    isMobileViewport,
    getSortedPhotos,
    getDisplayTitle,
    getPlainNote,
    isMissingCloudSchema,
    openPhoto,
    createTrashItem,
    rollbackTrashItem,
    showPhotoDialogPreservingScroll,
    renderDialogMedia,
    fitSecretViewerImage,
    refreshDiaryViewerToolbar,
    refreshSecretViewerToolbar,
    resetSecretImageZoom,
    setSecretViewerStatus,
    updateSecretToolbarTop,
    wardrobeRepository,
    getSession: () => state.session,
    getFamilyMembers: () => state.familyMembers.map((member) => ({ ...member, username: getAuthorName(member.user_id) })),
    getFamilyInfo: () => state.familyInfo,
    onMoodMutation: () => pageControllerMap.todayMood?.refresh(),
    moodEntryOverlayController,
    getAuthorName,
    getAuthorAvatar,
    uploadImageFile,
    slugify,
    copyUrlToR2,
    deleteR2Object,
    confirmAction,
    awardExperience,
    normalizeUuid,
    escapeHtml,
    recipesKey: config.recipesKey,
    householdRepository,
    getSessionDisplayName,
    getRecipes: () => state.recipes,
    setRecipes: (items) => { state.recipes = items; },
    canSync: () => state.cloudSyncAvailable,
    canManageItem: core.canManageItem,
    getClipboardFiles: getImageFilesFromClipboard,
    getClipboardImageUrl,
    compressImage: core.compressImage,
    uploadToR2: core.uploadToR2,
    renderFoodWheel,
    getDatabase: () => state.cloudDb,
    getWishes: () => state.wishes,
    setWishes: (items) => { state.wishes = items; },
    getActiveWishView: () => state.activeWishView,
    setActiveWishView: (view) => { state.activeWishView = view; },
    getDataState: () => state.accountDataState,
    extractImageUrls: core.extractImageUrls,
    cleanupStoredImagePaths: core.cleanupStoredImagePaths,
    formatFileSize,
    openWishImage,
    confirmWishDeletion,
    showToast: showMiniToast,
    getShoppingItems: () => state.shoppingItems,
    setShoppingItems: (items) => { state.shoppingItems = items; },
    getActiveShoppingFilter: () => state.activeShoppingFilter,
    setActiveShoppingFilter: (filter) => {
      state.activeShoppingFilter = ["open", "done"].includes(filter) ? filter : "open";
    },
    weekendKey: config.weekendKey,
    getWeekendPlans: () => state.weekendPlans,
    setWeekendPlans: (items) => { state.weekendPlans = items; },
    weekendCanSync: () => state.weekendCloudAvailable,
    formatDate,
    renderReminder: renderWeekendReminderNotice,
    openWeekendImageGallery,
    familySettingsState,
    r2UploadEndpoint: config.r2UploadEndpoint,
    renderAvatarMarkup: core.renderAvatarMarkup,
    renderSettingsToolOrderPanel,
    refreshPushSettings: refreshPushSettingsFromController,
    renderCloudBackups,
    renderTrashItems,
    runOfflineDiagnostics,
    renderUploadCenter,
    renderSettingsSummary,
    renderOfflineSettingsSummary,
    refreshCacheInfo,
    loadFamilyLevelProfiles,
    loadPhotos,
    synchronizeWeekendPlans,
    synchronizeAnniversaries: anniversaryActions.synchronizeAnniversaries,
    loadGratitudeNotes,
    renderRecipes,
    renderWishes,
    renderWeekendPlans,
    renderAnniversaries,
    loadFamilyContext,
    defaultDiaryCacheMb: config.defaultDiaryCacheMb,
    defaultSecretCacheMb: config.defaultSecretCacheMb,
    minCacheMb: config.minCacheMb,
    maxCacheMb: config.maxCacheMb,
    secretMediaCacheName: config.secretMediaCacheName,
    diaryMediaCacheName: config.diaryMediaCacheName,
    secretItemsCacheKey: config.secretItemsCacheKey,
    photoFeedCacheKey: config.photoFeedCacheKey,
    mediaCacheService,
    clearOfflineCache,
    getUserId: () => state.session?.user?.id,
    loadCacheCapacityMb,
    saveCacheCapacityMb,
    scheduleOfflineMediaCache,
    loadMediaCachePolicy,
    saveMediaCachePolicy,
    collectSecretOfflineMediaUrls,
    collectDiaryOfflineMediaUrls,
    cacheOfflineMedia,
    openSettingsChildDialog,
    reopenSettingsAfterChildDialog,
    dataSafetyState,
    cloudflareRequest,
    getLocalDateKey,
    loadTrashItems,
    restoreTrashItem,
    permanentlyDeleteTrashItem,
    getTrashOwnershipLabel,
    diaryRepository,
    normalizeSecretImages,
    getQueuedDiaryUploads,
    isDiaryUploadQueueProcessing: isQueueProcessing,
    removeQueuedDiaryUpload,
    processDiaryUploadQueue,
    getPhotoImages,
    getAppCacheStats: getFeatureCacheStats,
    secretController,
    recipeController,
    wishlistController,
    weekendController,
    dataSafetyController: pages.dataSafetyController,
    callLoaded,
  };
  const getControllerOptions = createRouteControllerOptionsLoader(routeControllerOptionsContext);

  const appNavigationState = createNavigationState({
    getActivePage: () => state.activePage,
    setActivePage: (value) => { state.activePage = value; },
    getActiveFilter: () => state.activeFilter,
    getActiveSecretAlbumId: () => state.activeSecretAlbumId,
    setActiveSecretAlbumId: (value) => { state.activeSecretAlbumId = value; },
    getActiveSecretFolderId: () => state.activeSecretFolderId,
    setActiveSecretFolderId: (value) => { state.activeSecretFolderId = value; },
    getSecretSelectionMode: () => state.secretSelectionMode,
    setSecretSelectionMode: (value) => { state.secretSelectionMode = value; },
    getSelectedSecretImageIndexes: () => state.selectedSecretImageIndexes,
    getSession: () => state.session,
    getCloudDb: () => state.cloudDb,
    getPendingNewPhotos: () => state.pendingNewPhotos,
    getSecretItems: () => state.secretItems,
    getLastSecretSyncAt: () => state.lastSecretSyncAt,
    getFilteredPhotoCount: () => state.filteredPhotoCount,
    getPhotos: () => state.photos,
    getWishes: () => state.wishes,
    getRecipes: () => state.recipes,
    getActiveDialogPhoto: () => state.activeDialogPhoto,
    getAccountDataState: () => state.accountDataState,
    getWeekendCloudAvailable: () => state.weekendCloudAvailable,
  });
  const routeLoader = createRouteLoader();
  const routeContext = createAppRouteContext({
    elements,
    documentTarget,
    collectRouteElements,
    bindRouteEvents: (page) => appEventBindings?.bindRouteEvents?.(page),
    performanceMonitor,
    health: healthMonitor,
    getControllerOptions,
  });
  appNavigationController = createAppNavigationController({
    elements,
    state: appNavigationState,
    vlogMode,
    primaryNavigationController,
    controllers: pageControllerMap,
    actions: {
      applyMobileSecretLayout: applyMobileSecretLayoutFromController,
      closeMobileDiaryPage,
      getExperienceLevel,
      getPhotoImages,
      getSecretDefaultFolderId,
      isAdminAccount: core.isAdminAccount,
      isSecretUnlocked: core.isSecretUnlocked,
      loadExperience,
      loadSecretItems: (...args) => secretDataService.load(...args),
      markSecretLeft,
      openPhoto,
      openSecretPinDialog,
      renderCachedSecretItems,
      renderFeedRefreshNotice,
      renderGallery: core.renderGallery,
      stopGalleryMotionPreview: core.stopMotionFeedPreview,
      resumeGalleryMotionPreview: core.resumeMotionFeedPreview,
      renderGratitudeNotes,
      renderRecipes,
      renderSecretGallery: (...args) => callLoaded(secretController, "renderSecretGallery", ...args),
      renderWeekendPlans,
      renderWeekendReminderNotice,
      performanceDiagnostics: core.performanceDiagnostics,
      ensurePushSettingsPage,
      renderPrimaryNavigationSettings: () => primaryNavigationController.renderSettings(),
      setGlobalStatus,
      setUploadExpanded: setDiaryUploadExpanded,
      updateFeedLoader,
    },
    routeLoader,
    routeContext,
  });

  const appSessionState = createSessionState({
    getCloudDb: () => state.cloudDb, setCloudDb: (value) => { state.cloudDb = value; },
    getSession: () => state.session, setSession: (value) => { state.session = value; },
    getSyncedUserId: () => state.syncedUserId, setSyncedUserId: (value) => { state.syncedUserId = value; },
    getAccountProfile: () => state.accountProfile, setAccountProfile: (value) => { state.accountProfile = value; },
    getActiveVipLevel: () => state.activeVipLevel, setActiveVipLevel: (value) => { state.activeVipLevel = value; },
    getRecipes: () => state.recipes, setRecipes: (value) => { state.recipes = value; },
    getWishes: () => state.wishes, setWishes: (value) => { state.wishes = value; },
    getShoppingItems: () => state.shoppingItems, setShoppingItems: (value) => { state.shoppingItems = value; },
    getWeekendPlans: () => state.weekendPlans, setWeekendPlans: (value) => { state.weekendPlans = value; },
    getAnniversaries: () => state.anniversaries, setAnniversaries: (value) => { state.anniversaries = value; },
    getAccountDataState: () => state.accountDataState, setAccountDataState: (value) => { state.accountDataState = value; },
    getActivePage: () => state.activePage,
    getCloudSyncAvailable: () => state.cloudSyncAvailable, setCloudSyncAvailable: (value) => { state.cloudSyncAvailable = value; },
    getWeekendCloudAvailable: () => state.weekendCloudAvailable, setWeekendCloudAvailable: (value) => { state.weekendCloudAvailable = value; },
    getAnniversaryCloudAvailable: () => state.anniversaryCloudAvailable, setAnniversaryCloudAvailable: (value) => { state.anniversaryCloudAvailable = value; },
    getPhotoFlagsCloudAvailable: () => state.photoFlagsCloudAvailable, setPhotoFlagsCloudAvailable: (value) => { state.photoFlagsCloudAvailable = value; },
    getSecretCloudAvailable: () => state.secretCloudAvailable, setSecretCloudAvailable: (value) => { state.secretCloudAvailable = value; },
    getFoodOptionsCloudAvailable: () => state.foodOptionsCloudAvailable, setFoodOptionsCloudAvailable: (value) => { state.foodOptionsCloudAvailable = value; },
    getProfilePreferencesCloudAvailable: () => state.profilePreferencesCloudAvailable, setProfilePreferencesCloudAvailable: (value) => { state.profilePreferencesCloudAvailable = value; },
    getThanksColorCloudAvailable: () => state.thanksColorCloudAvailable, setThanksColorCloudAvailable: (value) => { state.thanksColorCloudAvailable = value; },
    getGratitudeNotes: () => state.gratitudeNotes, setGratitudeNotes: (value) => { state.gratitudeNotes = value; },
    getSecretItems: () => state.secretItems, setSecretItems: (value) => { state.secretItems = value; },
    getPhotos: () => state.photos, setPhotos: (value) => { state.photos = value; },
    getPendingNewPhotos: () => state.pendingNewPhotos, setPendingNewPhotos: (value) => { state.pendingNewPhotos = value; },
    getPhotoCommentPreviewMap: () => state.photoCommentPreviewMap, setPhotoCommentPreviewMap: (value) => { state.photoCommentPreviewMap = value; },
    getGalleryRenderSignature: () => state.galleryRenderSignature, setGalleryRenderSignature: (value) => { state.galleryRenderSignature = value; },
    getFamilyLevelProfiles: () => state.familyLevelProfiles, setFamilyLevelProfiles: (value) => { state.familyLevelProfiles = value; },
    getSecretFolders: () => state.secretFolders, setSecretFolders: (value) => { state.secretFolders = value; },
    getSecretDefaultFolderId: () => state.secretDefaultFolderId, setSecretDefaultFolderId: (value) => { state.secretDefaultFolderId = value; },
    getSecretAlbumContextMenu: () => state.secretAlbumContextMenu, setSecretAlbumContextMenu: (value) => { state.secretAlbumContextMenu = value; },
    getNotifications: () => state.notifications, setNotifications: (value) => { state.notifications = value; },
    getCommentReplyToId: () => state.commentReplyToId, setCommentReplyToId: (value) => { state.commentReplyToId = value; },
    getFamilyInfo: () => state.familyInfo, setFamilyInfo: (value) => { state.familyInfo = value; },
    getFamilyMembers: () => state.familyMembers, setFamilyMembers: (value) => { state.familyMembers = value; },
    getFamilyInvitations: () => state.familyInvitations, setFamilyInvitations: (value) => { state.familyInvitations = value; },
    getFamilyMemberMap: () => state.familyMemberMap, setFamilyMemberMap: (value) => { state.familyMemberMap = value; },
    getPhotoComments: () => state.photoComments, setPhotoComments: (value) => { state.photoComments = value; },
    getActiveDialogPhoto: () => state.activeDialogPhoto, setActiveDialogPhoto: (value) => { state.activeDialogPhoto = value; },
    getCloudSyncInFlight: () => state.cloudSyncInFlight, setCloudSyncInFlight: (value) => { state.cloudSyncInFlight = value; },
  });
  const {
    auth: authController,
    secretPin: secretPinController,
  } = controllers;
  const appLifecycleController = core.appLifecycleController;
  const appSessionController = createAppSessionController({
    elements,
    state: appSessionState,
    health: healthMonitor,
    defaults: {
      homeName: config.homeName,
      accountProfile: config.defaultAccountProfile,
    },
    vlogMode,
    photoFavorites: services.photoFavorites,
    controllers: {
      auth: authController,
      wardrobe: wardrobeController,
      recipe: recipeController,
      wishlist: wishlistController,
      shopping: shoppingController,
      weekend: weekendController,
      secretPin: secretPinController,
      lifecycle: appLifecycleController,
    },
    backend: { createClient: createCloudflareClient },
    actions: {
      applyFamilyTagline: core.applyFamilyTagline,
      applyHomeName: core.applyHomeName,
      applyMobileFeedLayout,
      applyMobileSecretLayout: applyMobileSecretLayoutFromController,
      applyTheme: core.applyTheme,
      applyTextScale: core.applyTextScale,
      applyToolDockOrder: core.applyToolDockOrder,
      closeSecretAlbumContextMenu: (...args) => callLoaded(secretController, "closeSecretAlbumContextMenu", ...args),
      closeSecretFolderContextMenu: (...args) => callLoaded(secretController, "closeSecretFolderContextMenu", ...args),
      applyPrimaryNavigation: (...args) => primaryNavigationController.applyForUser(...args),
      getSessionDisplayName,
      loadAnniversaries,
      loadCachedAvatarUrl: core.loadCachedAvatarUrl,
      loadFamilyTagline: core.loadFamilyTagline,
      loadHomeName,
      loadMobileFeedLayout: core.loadMobileFeedLayout,
      loadMobileSecretLayout: core.loadMobileSecretLayout,
      loadNotifications: core.loadNotifications,
      loadPhotos,
      loadRechargeTotal: core.loadRechargeTotal,
      loadThanksColor: core.loadThanksColor,
      loadTheme: core.loadTheme,
      loadTextScale: core.loadTextScale,
      openPushDestination,
      processDiaryUploadQueue,
      resetAdminStorage: () => callLoaded(settingsShellController, "resetAdminStorage"),
      renderAccountAvatar: core.renderAccountAvatar,
      renderAnniversaries,
      renderCachedPhotoFeed,
      renderGallery: core.renderGallery,
      resetLibrary: () => core.resetLibrary?.(),
      renderExperience: core.renderExperience,
      renderFoodWheel,
      renderGratitudeNotes,
      closeThanksDialog,
      renderNotifications: core.renderNotifications,
      renderOverview,
      renderCachedTodayMood: async () => (await todayMoodControllerPromise).start(),
      renderRecipes,
      renderSettingsSummary,
      renderShopping,
      renderTopLevelBadge: core.renderTopLevelBadge,
      renderVipCenter: core.renderVipCenter,
      renderWeekendPlans,
      renderWishes,
      setGlobalStatus,
      setHint: core.setHint,
      setSelectedThanksColor,
      switchPage: (...args) => appNavigationController.switchPage(...args),
      syncExistingPushSubscription,
      syncMobileComposerPlacement,
      synchronizeAccountData: core.synchronizeAccountData,
    },
  });

  let appEventBindings = null;
  appEventBindings = bindAppEvents({
    elements,
    state: secretState,
    pageSize: config.pageSize,
    controllers,
    vlogMode,
    core: {
      saveConfig,
      switchPage: (...args) => appNavigationController.switchPage(...args),
      openRandomMemory,
      updateNetworkStatus,
      showMiniToast,
      ensurePushSettingsPage,
      renderPrimaryNavigationSettings: () => primaryNavigationController.renderSettings(),
      loadHomeName,
      getSessionDisplayName: getEventSessionDisplayName,
      updateDiaryBackTopButton,
      isMobileViewport,
      routeLoader,
      pageControllers: pageControllerMap,
      getControllerOptions,
      performanceDiagnostics: core.performanceDiagnostics,
      outlet: routeContext.outlet,
      collect: routeContext.collect,
      bindRouteEvents: routeContext.bindRouteEvents,
    },
  });

  return Object.freeze({
    getControllerOptions,
    routeLoader,
    appNavigationController,
    appSessionController,
    primaryNavigationController,
    appEventBindings,
  });
}
