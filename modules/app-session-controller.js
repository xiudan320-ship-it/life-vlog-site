import { getInitial } from "./ui-formatters.js";
import { getVipLevel, getVipLevelByRecharge } from "./vip-center.js";

export function createAppSessionController({
  elements,
  state,
  defaults,
  vlogMode,
  photoFavorites,
  controllers,
  backend,
  actions,
  locationTarget = location,
  documentTarget = document,
  health = null,
}) {
  const els = elements;
  let localSessionReady = false;
  let lastAdminStorageIdentity = "";

  function ensureArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function renderLoaded(controller, method) {
    if (!controller?.isLoaded) return;
    controller.get()?.[method]?.();
  }

  function updateAuthUI({ activatePage = true } = {}) {
    const signedIn = Boolean(state.session);
    const adminStorageIdentity = signedIn ? String(state.session.user.id || "") : "";
    if (adminStorageIdentity !== lastAdminStorageIdentity) {
      lastAdminStorageIdentity = adminStorageIdentity;
      actions.resetAdminStorage?.();
    }
    const needsAccountSync = Boolean(signedIn && state.session.user.id !== state.syncedUserId);
    if (!signedIn) vlogMode.close();
    const displayName = signedIn ? actions.getSessionDisplayName() : "";
    if (signedIn && !state.accountProfile.avatarUrl) {
      state.accountProfile.avatarUrl = actions.loadCachedAvatarUrl(state.session.user.id);
    }
    const localHomeName = signedIn ? actions.loadHomeName(state.session.user.id) : defaults.homeName;
    actions.applyHomeName(localHomeName, {
      persist: false,
      userId: signedIn ? state.session.user.id : null,
    });
    actions.applyFamilyTagline(actions.loadFamilyTagline(), { persist: false });
    actions.applyTheme(actions.loadTheme(signedIn ? state.session.user.id : null), {
      persist: false,
      userId: signedIn ? state.session.user.id : null,
    });
    actions.applyTextScale(actions.loadTextScale(signedIn ? state.session.user.id : "guest"));
    actions.applyMobileFeedLayout(actions.loadMobileFeedLayout(signedIn ? state.session.user.id : "guest"));
    actions.applyMobileSecretLayout(actions.loadMobileSecretLayout(signedIn ? state.session.user.id : "guest"));
    const rechargeTotal = signedIn ? actions.loadRechargeTotal(displayName) : 0;
    state.activeVipLevel = signedIn ? getVipLevelByRecharge(rechargeTotal)?.level || 0 : 0;
    const vip = signedIn && state.activeVipLevel > 0;
    documentTarget.body.classList.toggle("signed-in", signedIn);
    documentTarget.body.classList.toggle("vip-member", vip);
    documentTarget.body.dataset.vipLevel = String(state.activeVipLevel);
    els.composer.hidden = !signedIn;
    els.anniversarySection.hidden = !signedIn;
    els.anniversaryOpen.hidden = !signedIn;
    els.memoryButton.hidden = !signedIn;
    if (els.libraryOpen) els.libraryOpen.hidden = !signedIn;
    if (!signedIn && els.libraryDialog?.open) els.libraryDialog.close();
    if (els.secretOpen) els.secretOpen.hidden = !signedIn;
    if (!signedIn) actions.closeThanksDialog?.();
    if (els.thanksOpen) els.thanksOpen.hidden = !signedIn;
    if (els.thanksForm) els.thanksForm.hidden = !signedIn;
    actions.applyToolDockOrder(signedIn ? state.session.user.id : "guest");
    els.authCard.hidden = signedIn;
    els.userMenu.hidden = !signedIn;
    els.notificationButton.hidden = !signedIn;
    els.loginButton.hidden = signedIn;
    els.signupButton.hidden = signedIn;
    els.usernameInput.hidden = signedIn;
    els.passwordInput.hidden = signedIn;
    if (els.inviteCodeInput) els.inviteCodeInput.hidden = signedIn;
    if (!signedIn) controllers.auth?.resetUi?.();
    els.userPopover.hidden = true;
    els.profileName.textContent = displayName;
    els.avatarInitial.textContent = getInitial(displayName);
    actions.renderAccountAvatar(state.accountProfile.avatarUrl, displayName);
    actions.renderSettingsSummary();
    if (signedIn) {
      if (els.thanksForm) {
        actions.setSelectedThanksColor(state.accountProfile.thanksColor || actions.loadThanksColor(state.session.user.id));
      }
      actions.renderExperience(displayName);
    }
    els.vipBadge.hidden = !signedIn;
    els.vipPopoverBadge.hidden = !signedIn;
    els.vipPopoverBadge.textContent = vip
      ? `${localHomeName} ${getVipLevel(state.activeVipLevel).label}`
      : `开通 ${localHomeName} VIP`;
    if (signedIn) actions.renderTopLevelBadge();
    actions.renderVipCenter();
    state.recipes = signedIn && !needsAccountSync ? ensureArray(state.recipes) : [];
    state.wishes = signedIn && !needsAccountSync ? ensureArray(state.wishes) : [];
    state.shoppingItems = signedIn && !needsAccountSync ? ensureArray(state.shoppingItems) : [];
    state.weekendPlans = signedIn ? ensureArray(state.weekendPlans) : [];
    state.anniversaries = signedIn ? ensureArray(state.anniversaries) : [];
    if (needsAccountSync) photoFavorites.reset("loading");
    else if (!signedIn) photoFavorites.reset();
    state.accountDataState = needsAccountSync ? "loading" : signedIn ? state.accountDataState : "idle";
    actions.renderOverview();
    renderLoaded(controllers.recipe, "render");
    renderLoaded(controllers.wishlist, "render");
    renderLoaded(controllers.shopping, "render");
    renderLoaded(controllers.weekend, "render");
    actions.renderAnniversaries();
    if (els.thanksBoard) actions.renderGratitudeNotes();
    actions.renderFoodWheel();
    actions.applyPrimaryNavigation?.(signedIn ? state.session.user.id : "guest");
    if (activatePage) actions.switchPage(state.activePage);
    actions.setHint(signedIn ? "" : "输入用户名和密码登录。注册新账号需要 xiudan320 给的邀请码。");
    actions.setGlobalStatus("");

    if (!signedIn) {
      resetSignedOutState();
      actions.renderNotifications();
      actions.renderSettingsSummary();
      actions.applyHomeName(defaults.homeName);
      return;
    }

  }

  function resetSignedOutState() {
    state.cloudSyncAvailable = false;
    state.weekendCloudAvailable = false;
    state.anniversaryCloudAvailable = false;
    state.photoFlagsCloudAvailable = false;
    state.secretCloudAvailable = false;
    state.foodOptionsCloudAvailable = false;
    state.profilePreferencesCloudAvailable = false;
    state.thanksColorCloudAvailable = false;
    state.photos = [];
    state.pendingNewPhotos = [];
    state.photoCommentPreviewMap = new Map();
    state.galleryRenderSignature = "";
    state.familyLevelProfiles = [];
    state.gratitudeNotes = [];
    state.secretItems = [];
    state.secretFolders = [];
    state.secretDefaultFolderId = "";
    actions.closeSecretFolderContextMenu();
    actions.closeSecretAlbumContextMenu();
    state.secretAlbumContextMenu = null;
    state.notifications = [];
    state.commentReplyToId = null;
    state.familyInfo = null;
    state.familyMembers = [];
    state.familyInvitations = [];
    state.familyMemberMap = new Map();
    controllers.wardrobe?.get?.()?.clear?.();
    actions.resetLibrary?.();
    state.photoComments = [];
    state.activeDialogPhoto = null;
    state.cloudSyncInFlight = null;
    state.accountDataState = "idle";
    state.syncedUserId = "";
    state.accountProfile = {
      ...defaults.accountProfile,
      foodOptions: [...defaults.accountProfile.foodOptions],
    };
  }

  async function initializeLocalSession() {
    health?.setStartupStage("local-session");
    els.setupToggle.hidden = true;
    els.setupPanel.hidden = true;
    state.cloudDb = backend.createClient();

    state.cloudDb.auth.onAuthStateChange((_event, nextSession) => {
      const previousUserId = state.session?.user?.id || "";
      const nextUserId = nextSession?.user?.id || "";
      if (previousUserId !== nextUserId) {
        controllers.secretPin.resetSession();
        resetSignedOutState();
      }
      state.session = nextSession;
      updateAuthUI({ activatePage: localSessionReady });
      const renderedCached = actions.renderCachedPhotoFeed(state.session?.user?.id || "public");
      if (!renderedCached && previousUserId !== nextUserId) {
        actions.renderGallery?.();
      }
      if (localSessionReady) void synchronizeRemoteSession();
    });

    const { data } = await state.cloudDb.auth.getSession();
    state.session = data.session;
    updateAuthUI({ activatePage: false });
    await actions.renderCachedTodayMood?.();
    actions.renderCachedPhotoFeed(state.session?.user?.id || "public");
    actions.syncMobileComposerPlacement();
    controllers.lifecycle.start();
    localSessionReady = true;
    health?.setStartupStage("local-ready");
    return state.session;
  }

  async function synchronizeRemoteSession() {
    health?.setStartupStage("remote-sync");
    const syncTasks = [actions.loadPhotos()];
    if (state.session) {
      syncTasks.push(actions.loadNotifications());
      syncTasks.push(actions.processDiaryUploadQueue());
      syncTasks.push(actions.syncExistingPushSubscription());
      const syncUserId = state.session.user.id;
      if (syncUserId !== state.syncedUserId) {
        syncTasks.push(
          Promise.resolve(actions.synchronizeAccountData()).then((result) => {
            if (state.session?.user?.id === syncUserId && state.accountDataState === "ready") {
              state.syncedUserId = syncUserId;
            }
            return result;
          })
        );
      }
    }
    const results = await Promise.allSettled(syncTasks);
    const rejected = results.find((result) => result.status === "rejected");
    if (rejected) health?.setSync(rejected.reason?.kind || "unknown", rejected.reason?.status);
    else if (state.session && state.accountDataState !== "error") health?.setSync("ok", 200);
    await actions.renderOverview();
    const params = new URLSearchParams(locationTarget.search);
    if (params.has("pushPhoto") || params.has("pushType")) void actions.openPushDestination();
  }

  return { initializeLocalSession, synchronizeRemoteSession, updateAuthUI };
}
