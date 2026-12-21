import { bindPullRefresh } from "./pull-refresh-controller.js";
import { createPullRefreshView } from "./pull-refresh-view.js";
import {
  getDiaryFilterOptions,
  filterDiaryPhotos,
  isDiaryWithinDays,
  normalizeDiarySearchText,
  sortDiaryEntries,
} from "./diary-domain.js";
import { normalizeDiaryMediaImages } from "./diary-media-domain.js";
import {
  getDiaryGalleryEmptyState,
  destroyMotionFeedVideos,
  renderDiaryGalleryCards,
  resumeMotionFeedVideos,
  stopMotionFeedVideos,
} from "./diary-gallery-view.js";
import {
  getDiaryMediaType,
  parseDiaryStoredImages,
  stripDiaryMediaMetadata,
} from "./media-metadata.js";
import { retryFeedImage } from "./diary-gallery-view.js";
import { escapeHtml, formatDate, formatDateTime } from "./ui-formatters.js";
import { renderListIcon } from "./list-icons.js";

export function createDiaryFeedController({
  elements,
  state,
  constants,
  demoPhotos,
  diaryRepository,
  notificationRepository,
  photoFavorites,
  isFavoritePhoto,
  renderCachedPhotoFeed,
  savePhotoFeedCache,
  setGlobalStatus,
  updateCloudSyncStatus,
  loadNotifications,
  renderNotifications,
  switchPage,
  getLocalDateKey,
  getPhotoLabel,
  getAuthorName,
  renderAvatarMarkup,
  isAdminAccount,
  isMobileViewport,
  getPhotoOwnerId,
  getDisplayTitle,
  openPhoto,
  deletePhoto,
  openEditPhoto,
  adminUpdatePhotoCategory,
  renderMobileDiaryPage,
  isMissingCloudSchema,
  resolveStoredAssetUrl,
  getR2PublicAssetUrl,
  r2PublicUrl = "",
  r2UploadEndpoint = "",
  syncPrimaryNavigation = () => {},
}) {
  const els = elements;
  const {
    todayPostsSeenKey,
    photoCommentPreviewLimit,
    pageSize,
  } = constants;
  let pendingGalleryViewportAnchor = null;
  let commentPreviewRevision = 0;
  let photosLoadGeneration = 0;
  let photosLoadUserId = null;

  async function loadPhotosInternal(requestGeneration, requestUserId) {
    if (!state.cloudDb) {
      state.photoFeedStatus = "ready";
      state.photos = demoPhotos;
      renderGallery();
      return;
    }

    const { data, error } = await diaryRepository.list({
      includePrivate: Boolean(requestUserId),
    });
    const currentUserId = state.session?.user?.id || "";
    if (requestGeneration !== photosLoadGeneration || currentUserId !== requestUserId) {
      return false;
    }

    if (error) {
      if (!navigator.onLine || /failed to fetch|network/i.test(error.message || "")) {
        renderCachedPhotoFeed(currentUserId || "public");
        state.photoFeedStatus = "cached";
        setGlobalStatus("当前离线，正在显示本机缓存。");
      } else {
        state.photoFeedStatus = "error";
        setGlobalStatus(`读取日记失败：${error.message}`);
        if (!state.photos.length) state.photos = [];
      }
      state.photoFlagsCloudAvailable = false;
      if (state.session) photoFavorites.markError();
    } else {
      state.photoFeedStatus = "ready";
      setGlobalStatus("");
      state.photos = data || [];
      state.pendingNewPhotos = [];
      state.dismissedFeedRefreshIds = new Set();
      state.showingCachedFeed = false;
      if (state.session) {
        state.photoFlagsCloudAvailable = true;
        await Promise.all([
          photoFavorites.synchronize(),
          loadPhotoCommentPreviews(),
        ]);
        if (requestGeneration !== photosLoadGeneration || (state.session?.user?.id || "") !== requestUserId) {
          return false;
        }
      } else {
        state.photoCommentPreviewMap = new Map();
      }
      savePhotoFeedCache(currentUserId || "public");
    }
    updateDiarySearchSuggestions();

    state.visiblePhotoCount = Math.min(
      Math.max(pageSize, state.visiblePhotoCount || pageSize),
      Math.max(pageSize, state.photos.length)
    );
    renderFeedRefreshNotice();
    renderGallery();
    if (state.cloudSyncAvailable) updateCloudSyncStatus();
    return !error;
  }

  async function loadPhotos() {
    const requestUserId = state.session?.user?.id || "";
    if (state.photosLoadPromise && photosLoadUserId === requestUserId) return state.photosLoadPromise;
    const requestGeneration = ++photosLoadGeneration;
    photosLoadUserId = requestUserId;
    state.photoFeedStatus = "loading";
    els.gallery?.setAttribute("aria-busy", "true");
    const promise = loadPhotosInternal(requestGeneration, requestUserId).finally(() => {
      if (state.photosLoadPromise === promise) {
        state.photosLoadPromise = null;
        photosLoadUserId = null;
        els.gallery?.removeAttribute("aria-busy");
      }
    });
    state.photosLoadPromise = promise;
    return promise;
  }
  
  async function loadPhotoCommentPreviews() {
    if (!state.cloudDb || !state.session) return;
    const session = state.session;
    const revision = ++commentPreviewRevision;
    const { data, error } = await diaryRepository.listCommentPreviews(300);
    if (error || session !== state.session || revision !== commentPreviewRevision) return;
    const previews = new Map();
    (data || []).forEach((comment) => {
      const photoId = comment.photo_id;
      if (!photoId) return;
      const list = previews.get(photoId) || [];
      if (list.length >= photoCommentPreviewLimit) return;
      list.push(comment);
      previews.set(photoId, list);
    });
    state.photoCommentPreviewMap = previews;
  }

  function addPhotoCommentPreview(comment) {
    commentPreviewRevision += 1;
    const existing = state.photoCommentPreviewMap.get(comment.photo_id) || [];
    const recent = [comment, ...existing.filter(({ id }) => id !== comment.id)]
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, photoCommentPreviewLimit);
    state.photoCommentPreviewMap.set(comment.photo_id, recent);
    savePhotoFeedCache(state.session.user.id);
    if (state.activePage === "gallery") renderGallery("", { preserveViewportAnchor: true });
  }
  
  function getLocalDateKeyFromValue(value) {
    if (!value) return "";
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  }
  
  function isPhotoPublishedToday(photo) {
    return getLocalDateKeyFromValue(photo?.created_at) === getLocalDateKey();
  }
  
  function getTodayPostsSeenStorageKey(dateKey = getLocalDateKey()) {
    const userId = state.session?.user?.id || "guest";
    return `${todayPostsSeenKey}:${userId}:${dateKey}`;
  }
  
  function loadTodaySeenPostIds() {
    try {
      const parsed = JSON.parse(localStorage.getItem(getTodayPostsSeenStorageKey()) || "[]");
      return new Set(Array.isArray(parsed) ? parsed.map(String) : []);
    } catch {
      return new Set();
    }
  }
  
  function saveTodaySeenPostIds(ids) {
    localStorage.setItem(
      getTodayPostsSeenStorageKey(),
      JSON.stringify([...new Set([...ids].map(String))])
    );
  }
  
  function getSortedPhotos(photoList = state.photos) {
    return sortDiaryEntries(photoList);
  }
  
  function getTodayPublishedPhotos() {
    const currentUserId = String(state.session?.user?.id || "");
    return getSortedPhotos(state.photos).filter(
      (photo) => photo.category !== "VLOG" && isPhotoPublishedToday(photo) && String(photo?.user_id || "") !== currentUserId
    );
  }
  
  function getUpcomingWeekendPlans() {
    const today = new Date(`${getLocalDateKey()}T00:00:00`);
    return state.weekendPlans
      .filter((plan) => !plan.done && plan.date)
      .map((plan) => {
        const target = new Date(`${plan.date}T00:00:00`);
        return { plan, days: Math.round((target - today) / 86400000) };
      })
      .filter(({ days }) => days >= 0 && days <= 2)
      .sort((a, b) => a.days - b.days || String(a.plan.title).localeCompare(String(b.plan.title)));
  }
  
  function getWeekendReminderDismissKey() {
    return `life-vlog-weekend-reminder:${state.session?.user?.id || "guest"}:${getLocalDateKey()}`;
  }
  
  function renderWeekendReminderNotice() {
    if (!els.weekendReminderNotice) return;
    const upcoming = state.session ? getUpcomingWeekendPlans() : [];
    const dismissed = localStorage.getItem(getWeekendReminderDismissKey()) === "1";
    if (!upcoming.length || dismissed || state.activePage !== "gallery") {
      els.weekendReminderNotice.hidden = true;
      els.weekendReminderNotice.innerHTML = "";
      return;
    }
    const nearest = upcoming[0];
    const timing = nearest.days === 0 ? "就是今天" : nearest.days === 1 ? "明天" : "后天";
    els.weekendReminderNotice.hidden = false;
    els.weekendReminderNotice.innerHTML = `
      <div>
        <span>Weekend</span>
        <strong>${escapeHtml(timing)}：${escapeHtml(nearest.plan.title || "周末计划")}</strong>
        <p>${upcoming.length > 1 ? `还有 ${upcoming.length - 1} 个临近安排` : escapeHtml(nearest.plan.location || "记得提前准备一下")}</p>
      </div>
      <div>
        <button class="today-posts-primary" type="button" data-open-weekend-reminder>查看计划</button>
        <button type="button" data-dismiss-weekend-reminder>今天不再提醒</button>
      </div>
    `;
    els.weekendReminderNotice.querySelector("[data-open-weekend-reminder]")?.addEventListener("click", () => switchPage("weekend"));
    els.weekendReminderNotice.querySelector("[data-dismiss-weekend-reminder]")?.addEventListener("click", () => {
      localStorage.setItem(getWeekendReminderDismissKey(), "1");
      renderWeekendReminderNotice();
    });
  }
  
  function markTodayPostsViewed(ids) {
    const seen = loadTodaySeenPostIds();
    ids.filter(Boolean).forEach((id) => seen.add(String(id)));
    saveTodaySeenPostIds(seen);
  }
  
  async function acknowledgeViewedDiary(photoId) {
    const id = String(photoId || "");
    if (!id) return;
  
    markTodayPostsViewed([id]);
    state.pendingNewPhotos = state.pendingNewPhotos.filter((photo) => String(photo?.id || "") !== id);
    state.dismissedFeedRefreshIds.add(id);
    renderFeedRefreshNotice();
    updateTodayPostsNotice();
  
    let changed = false;
    state.notifications.forEach((item) => {
      if (item.type === "diary" && String(item.photo_id || "") === id && !item.is_read) {
        item.is_read = true;
        item.just_seen = false;
        changed = true;
      }
    });
    if (changed) renderNotifications();
  
    if (state.cloudDb && state.session && changed) {
      await notificationRepository.markDiaryRead(state.session.user.id, id);
    }
  
    if ("serviceWorker" in navigator) {
      const registration = await navigator.serviceWorker.ready.catch(() => null);
      const visibleNotifications = await Promise.resolve(registration?.getNotifications?.() || []).catch(() => []);
      (visibleNotifications || []).forEach((notification) => {
        if (String(notification?.data?.photoId || "") === id) notification.close();
      });
    }
  }
  
  function renderFeedRefreshNotice() {
    if (!els.feedRefreshNotice) return;
    if (state.activePage !== "gallery" || !state.pendingNewPhotos.length) {
      els.feedRefreshNotice.hidden = true;
      els.feedRefreshNotice.innerHTML = "";
      return;
    }
  
    const latest = state.pendingNewPhotos[0];
    els.feedRefreshNotice.hidden = false;
    els.feedRefreshNotice.innerHTML = `
      <div>
        <span>New diary</span>
        <strong>有 ${state.pendingNewPhotos.length} 篇新日记</strong>
        <p>最新：${escapeHtml(getPhotoLabel(latest))} · ${escapeHtml(getAuthorName(latest.user_id))}</p>
      </div>
      <div>
        <button class="today-posts-primary" type="button" data-refresh-feed>点击查看</button>
        <button type="button" data-dismiss-feed-refresh>稍后</button>
      </div>
    `;
    els.feedRefreshNotice
      .querySelector("[data-refresh-feed]")
      ?.addEventListener("click", refreshFeedForNewPhotos);
    els.feedRefreshNotice
      .querySelector("[data-dismiss-feed-refresh]")
      ?.addEventListener("click", () => {
        state.pendingNewPhotos.forEach((photo) => {
          if (photo.id) state.dismissedFeedRefreshIds.add(photo.id);
        });
        state.pendingNewPhotos = [];
        renderFeedRefreshNotice();
      });
  }
  
  async function checkForNewPhotos() {
    if (!state.cloudDb || !state.session || state.feedRefreshCheckInFlight) return;
    if (state.showingCachedFeed) return;
    state.feedRefreshCheckInFlight = true;
    try {
      const currentIds = new Set(state.photos.map((photo) => photo.id).filter(Boolean));
      const { data, error } = await diaryRepository.listRecent(
        "id,user_id,title,category,taken_at,created_at",
        12
      );
      if (error) return;
      state.pendingNewPhotos = (data || []).filter(
        (photo) =>
          photo.id &&
          photo.category !== "VLOG" &&
          String(photo.user_id || "") !== String(state.session.user.id) &&
          !currentIds.has(photo.id) &&
          !state.dismissedFeedRefreshIds.has(photo.id)
      );
      renderFeedRefreshNotice();
    } finally {
      state.feedRefreshCheckInFlight = false;
    }
  }
  
  async function refreshFeedForNewPhotos() {
    const targetId = state.pendingNewPhotos[0]?.id || "";
    state.pendingNewPhotos = [];
    renderFeedRefreshNotice();
    state.activeFilter = "全部";
    updateFilterChips();
    await loadPhotos();
    requestAnimationFrame(() => {
      const target = targetId ? els.gallery.querySelector(`[data-photo-id="${targetId}"]`) : null;
      (target || els.gallery)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }
  
  function updateTodayPostsNotice() {
    if (!els.todayPostsNotice) return;
    if (state.activePage !== "gallery") {
      els.todayPostsNotice.hidden = true;
      return;
    }
    const todayPhotos = getTodayPublishedPhotos();
    const seen = loadTodaySeenPostIds();
    const unseen = todayPhotos.filter((photo) => photo.id && !seen.has(String(photo.id)));
    if (!unseen.length) {
      els.todayPostsNotice.hidden = true;
      els.todayPostsNotice.innerHTML = "";
      return;
    }
    const latest = unseen[0];
    els.todayPostsNotice.hidden = false;
    els.todayPostsNotice.innerHTML = `
      <div>
        <span>今日新帖</span>
        <strong>今天有 ${unseen.length} 篇新日记</strong>
        <p>最新：${escapeHtml(getPhotoLabel(latest))} · ${escapeHtml(getAuthorName(latest.user_id))}</p>
      </div>
      <div>
        <button class="today-posts-primary" type="button" data-view-today-posts>查看今天</button>
        <button type="button" data-dismiss-today-posts>知道了</button>
      </div>
    `;
    els.todayPostsNotice
      .querySelector("[data-view-today-posts]")
      ?.addEventListener("click", showTodayPosts);
    els.todayPostsNotice
      .querySelector("[data-dismiss-today-posts]")
      ?.addEventListener("click", () => {
        markTodayPostsViewed(unseen.map((photo) => photo.id));
        updateTodayPostsNotice();
      });
  }
  
  function updateFilterChips() {
    const container = els.diaryFilterChips;
    const options = getDiaryFilterOptions(state.photos, {
      isFavorite: isFavoritePhoto,
      isWithinSevenDays: isPhotoWithinSevenDays,
    });
    const optionValues = new Set(options.map((option) => option.value));
    if (state.activeFilter !== "VLOG" && !optionValues.has(state.activeFilter)) {
      const previousFilter = state.activeFilter;
      state.activeFilter = "全部";
      if (previousFilter && previousFilter !== "全部") {
        setGlobalStatus("当前分类暂无可见日记，已显示全部。");
      }
    }
    if (container) {
      const existing = [...container.querySelectorAll(".chip")];
      const sameOptions = existing.length === options.length && existing.every((button, index) => button.dataset.filter === options[index].value);
      let focusValue = document.activeElement?.closest?.(".chip")?.dataset.filter || "";
      if (!sameOptions) {
        container.innerHTML = options.map((option) => `
          <button class="chip${option.value === "featured7" ? " feature-chip" : ""}${option.value === "favorites" ? " favorite-chip" : ""}" data-filter="${escapeHtml(option.value)}" type="button" aria-pressed="${String(option.value === state.activeFilter)}" aria-label="${escapeHtml(`${option.label}，${option.count}篇`)}">${escapeHtml(option.label)} ${option.count}</button>
        `).join("");
        if (focusValue) {
          [...container.querySelectorAll(".chip")]
            .find((button) => button.dataset.filter === focusValue)
            ?.focus();
        }
      }
      container.querySelectorAll(".chip").forEach((item, index) => {
        const option = options[index];
        item.textContent = `${option.label} ${option.count}`;
        item.classList.toggle("active", item.dataset.filter === state.activeFilter);
        item.setAttribute("aria-pressed", String(item.dataset.filter === state.activeFilter));
        item.setAttribute("aria-label", `${option.label}，${option.count}篇`);
      });
      els.chips = container.querySelectorAll(".chip");
    } else {
      els.chips.forEach((item) => {
        item.classList.toggle("active", item.dataset.filter === state.activeFilter);
        item.setAttribute("aria-pressed", String(item.dataset.filter === state.activeFilter));
      });
    }
    syncPrimaryNavigation();
  }
  
  function showTodayPosts() {
    const todayPhotos = getTodayPublishedPhotos();
    if (!todayPhotos.length) return;
    const targetId = todayPhotos[0].id;
    state.activeFilter = "全部";
    updateFilterChips();
    const targetIndex = getSortedPhotos(state.photos).findIndex((photo) => photo.id === targetId);
    state.visiblePhotoCount = Math.max(pageSize, targetIndex + 1);
    markTodayPostsViewed(todayPhotos.map((photo) => photo.id));
    renderGallery();
    requestAnimationFrame(() => {
      const target = targetId
        ? els.gallery.querySelector(`[data-photo-id="${targetId}"]`)
        : null;
      (target || els.gallery)?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }
  
  function renderPhotoCommentPreview(photoId, visibleIndex) {
    const comments = state.photoCommentPreviewMap.get(photoId) || [];
    if (!comments.length) return "";
    const totalText =
      comments.length >= photoCommentPreviewLimit ? `最近 ${comments.length} 条留言` : `${comments.length} 条留言`;
    return `
      <section class="photo-card-comments">
        <header>
          <span>${totalText}</span>
          <button type="button" data-open-comments-index="${visibleIndex}">回复</button>
        </header>
        ${comments
          .map(
            (comment) => `
              <article>
                ${renderAvatarMarkup(comment.user_id, "photo-card-comment-avatar")}
                <div>
                  <strong>${escapeHtml(getAuthorName(comment.user_id))}</strong>
                  <p>${escapeHtml(comment.body)}</p>
                </div>
              </article>
            `
          )
          .join("")}
      </section>
    `;
  }
  
  function captureGalleryViewportAnchor() {
    if (pendingGalleryViewportAnchor) return pendingGalleryViewportAnchor;
    const cards = [...(els.gallery?.querySelectorAll(".photo-card") || [])];
    const card = cards.find((entry) => {
      const rect = entry.getBoundingClientRect();
      return rect.bottom > 0 && rect.top < window.innerHeight;
    });
    const anchor = card
      ? { photoId: card.dataset.photoId || "", top: card.getBoundingClientRect().top, scrollY: window.scrollY }
      : { scrollY: window.scrollY };
    return anchor;
  }

  function restoreGalleryViewportAnchor(anchor, deferUntilSettingsClose = false) {
    if (!anchor) return;
    if (deferUntilSettingsClose || els.settingsDialog?.open) {
      pendingGalleryViewportAnchor = anchor;
      return;
    }
    const restore = () => {
      const card = [...(els.gallery?.querySelectorAll(".photo-card") || [])]
        .find((entry) => entry.dataset.photoId === anchor.photoId);
      const currentScroll = window.scrollY || window.pageYOffset || 0;
      const target = card
        ? Math.max(0, currentScroll + card.getBoundingClientRect().top - anchor.top)
        : anchor.scrollY;
      if (!Number.isFinite(target)) return;
      window.scrollTo({ top: target, behavior: "instant" });
    };
    window.requestAnimationFrame(() => {
      restore();
      window.setTimeout(restore, 80);
    });
  }

  function restorePendingGalleryViewportAnchor() {
    const anchor = pendingGalleryViewportAnchor;
    pendingGalleryViewportAnchor = null;
    restoreGalleryViewportAnchor(anchor);
  }

  function renderGallery(updatedPhotoId = "", {
    preserveViewportAnchor = false,
    deferViewportAnchorRestore = false,
    viewportAnchor: suppliedViewportAnchor = null,
  } = {}) {
    const viewportAnchor = preserveViewportAnchor
      ? suppliedViewportAnchor || captureGalleryViewportAnchor()
      : null;
    if (deferViewportAnchorRestore && viewportAnchor) pendingGalleryViewportAnchor = viewportAnchor;
    updateFilterChips();
    updateTodayPostsNotice();
    const sortedPhotos = getSortedPhotos(state.photos);
    const filtered = filterDiaryPhotos(sortedPhotos, {
      filter: state.activeFilter,
      query: state.diarySearchQuery,
      isFavorite: isFavoritePhoto,
      isWithinSevenDays: isPhotoWithinSevenDays,
      getSearchText: getPhotoSearchText,
    });
  
    state.filteredPhotoCount = filtered.length;
    state.visiblePhotoCount = Math.min(
      Math.max(pageSize, state.visiblePhotoCount),
      Math.max(pageSize, state.filteredPhotoCount)
    );
    const visible = filtered.slice(0, state.visiblePhotoCount);
    const nextSignature = JSON.stringify({
      filter: state.activeFilter,
      search: state.diarySearchQuery,
      layout: document.body.dataset.mobileFeedLayout || "",
      mobileViewport: isMobileViewport(),
      visible: state.visiblePhotoCount,
      signedIn: Boolean(state.session),
      currentUserId: state.session?.user?.id || "",
      admin: Boolean(isAdminAccount?.()),
      sourceStatus: state.photoFeedStatus,
      favoriteStatus: photoFavorites.status,
      hasCachedData: Boolean(state.photos.length || state.showingCachedFeed),
      favorites: photoFavorites.sortedIds(),
      photos: visible.map((photo) => [photo.id, photo.updated_at, photo.category, photo.is_featured, photo.is_pinned, getPhotoImages(photo).length]),
      comments: visible.map((photo) => (state.photoCommentPreviewMap.get(photo.id) || []).map((comment) => [comment.id, comment.updated_at, comment.body])),
    });
    if (nextSignature === state.galleryRenderSignature && els.gallery.childElementCount) {
      updateFeedLoader(state.filteredPhotoCount);
      resumeMotionFeedVideos(els.gallery);
      return;
    }
    if (!visible.length) {
      destroyMotionFeedVideos(els.gallery);
      const empty = getDiaryGalleryEmptyState({
        search: state.diarySearchQuery,
        filter: state.activeFilter,
        signedIn: Boolean(state.session),
        favoriteStatus: photoFavorites.status,
        sourceStatus: state.photoFeedStatus,
        hasCachedData: Boolean(state.photos.length || state.showingCachedFeed),
      });
      const action = empty.action
        ? `<button class="empty-action" type="button" data-diary-empty-action="${escapeHtml(empty.action)}">${escapeHtml(empty.actionLabel || "继续")}</button>`
        : "";
      els.gallery.innerHTML = `<div class="empty"${empty.loading ? " data-favorite-sync-loading role=\"status\"" : ""}><p>${escapeHtml(empty.message)}</p>${action}</div>`;
      const emptyAction = els.gallery.querySelector("[data-diary-empty-action]");
      emptyAction?.addEventListener("click", () => {
        const actionName = emptyAction.dataset.diaryEmptyAction;
        if (actionName === "retry") void loadPhotos();
        if (actionName === "clear-search") {
          state.diarySearchQuery = "";
          updateDiarySearchUi();
          renderGallery();
          if (els.diarySearchPanel?.hidden) els.diarySearchToggle?.click();
          else els.diarySearchInput?.focus();
        }
        if (actionName === "reset-filter") {
          state.activeFilter = "全部";
          updateFilterChips();
          renderGallery();
        }
        if (actionName === "open-composer") {
          els.uploadToggle?.click();
          els.composer?.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
      state.galleryRenderSignature = nextSignature;
      updateFeedLoader(0);
      return;
    }
  
    renderDiaryGalleryCards({
      container: els.gallery,
      photos: visible,
      signedIn: Boolean(state.session),
      currentUserId: state.session?.user?.id || "",
      admin: isAdminAccount(),
      mobile: isMobileViewport(),
      getPhotoOwnerId,
      getDisplayTitle,
      getPhotoImages,
      getPlainNote,
      getAuthorName,
      renderAvatar: renderAvatarMarkup,
      renderCommentPreview: renderPhotoCommentPreview,
      isFavorite: isFavoritePhoto,
      feedLayout: document.body.dataset.mobileFeedLayout || "double",
      handlers: {
        open: openPhoto,
        delete: deletePhoto,
        favorite: togglePhotoFavorite,
        flag: togglePhotoFlag,
        edit: openEditPhoto,
         adminCategory: adminUpdatePhotoCategory,
         retry: (photoIndex, imageIndex) => retryFeedImage(els.gallery, photoIndex, imageIndex),
      },
      updatedPhotoId,
    });
    state.galleryRenderSignature = nextSignature;
    observeGalleryMasonry();
    layoutGalleryMasonry();
    restoreGalleryViewportAnchor(viewportAnchor, deferViewportAnchorRestore);
    warmUpcomingFeedImages(filtered, visible.length);
    updateFeedLoader(filtered.length);
  }
  
  function layoutGalleryMasonry() {
    if (!els.gallery || els.gallery.hidden) return;
    const cards = [...els.gallery.querySelectorAll(".photo-card")];
    if (!cards.length) return;
    const styles = window.getComputedStyle(els.gallery);
    const columnCount = styles.gridTemplateColumns.split(" ").filter(Boolean).length;
    if (columnCount < 2) {
      cards.forEach((card) => card.style.removeProperty("--masonry-span"));
      return;
    }
    const rowHeight = Number.parseFloat(styles.getPropertyValue("grid-auto-rows")) || 8;
    const gap = Number.parseFloat(styles.getPropertyValue("row-gap")) || 24;
    window.requestAnimationFrame(() => {
      cards.forEach((card) => {
        const height = card.getBoundingClientRect().height;
        const span = Math.max(1, Math.ceil((height + gap) / (rowHeight + gap)));
        card.style.setProperty("--masonry-span", String(span));
      });
    });
  }
  
  function scheduleGalleryMasonryLayout() {
    window.clearTimeout(state.galleryMasonryTimer);
    state.galleryMasonryTimer = window.setTimeout(layoutGalleryMasonry, 60);
  }
  
  let pullRefreshInitialized = false;
  function initializePullToRefresh() {
    if (pullRefreshInitialized) return;
    const target = document.querySelector("main");
    if (!target) return;
    pullRefreshInitialized = true;
    bindPullRefresh({
      target,
      canStart: () => isMobileViewport() && state.activePage === "gallery" && window.scrollY <= 2 && !state.mobileDiaryPhoto,
      refresh: async () => {
        const [loaded] = await Promise.all([loadPhotos(), loadNotifications()]);
        return loaded;
      },
      view: createPullRefreshView(),
    });
  }
  function observeGalleryMasonry() {
    state.galleryMasonryObserver?.disconnect();
    if (!("ResizeObserver" in window) || !els.gallery) return;
    state.galleryMasonryObserver = new ResizeObserver(scheduleGalleryMasonryLayout);
    els.gallery.querySelectorAll(".photo-card").forEach((card) => {
      state.galleryMasonryObserver.observe(card);
    });
  }
  
  function getPhotoSearchText(photo) {
    return [
      getDisplayTitle(photo),
      getPlainNote(photo),
      photo.category,
      photo.taken_at,
      photo.created_at,
      formatDate(photo.taken_at),
      formatDateTime(photo.created_at),
      getAuthorName(photo.user_id),
    ]
      .map(normalizeDiarySearchText)
      .join(" ");
  }
  
  function updateDiarySearchSuggestions() {
    const list = document.querySelector("#diarySearchSuggestions");
    if (!list) return;
    const values = new Set();
    state.photos.forEach((photo) => {
      const title = getDisplayTitle(photo);
      if (title) values.add(title);
      if (photo.category) values.add(photo.category);
      const date = formatDate(photo.taken_at || photo.created_at);
      if (date) values.add(date);
    });
    list.innerHTML = [...values].slice(0, 100).map((value) => `<option value="${escapeHtml(value)}"></option>`).join("");
  }
  
  function updateDiarySearchUi() {
    if (els.diarySearchInput && els.diarySearchInput.value !== state.diarySearchQuery) {
      els.diarySearchInput.value = state.diarySearchQuery;
    }
    if (els.clearDiarySearch) {
      els.clearDiarySearch.hidden = !state.diarySearchQuery;
    }
    if (els.diarySearchToggle) {
      els.diarySearchToggle.dataset.searchActive = String(Boolean(state.diarySearchQuery));
      els.diarySearchToggle.setAttribute("aria-label", state.diarySearchQuery ? `搜索日记，当前筛选：${state.diarySearchQuery}` : "搜索日记");
    }
  }
  
  function isPhotoWithinSevenDays(photo) {
    return isDiaryWithinDays(photo, 7);
  }
  
  async function togglePhotoFlag(photo, field, { adminUnpin = false } = {}) {
    const photoOwnerId = getPhotoOwnerId(photo);
    const canAdminUnpin = Boolean(
      adminUnpin &&
        field === "is_pinned" &&
        state.session &&
        isAdminAccount() &&
        photo?.is_pinned
    );
    if (
      !state.cloudDb ||
      !state.session ||
      !photo ||
      (photoOwnerId && photoOwnerId !== state.session.user.id && !canAdminUnpin)
    ) return;
    const label = field === "is_pinned" ? "置顶" : "精选";
    const nextValue = canAdminUnpin ? false : !Boolean(photo[field]);
    setGlobalStatus(`正在更新${label}状态...`);
  
    const result = canAdminUnpin
      ? await diaryRepository.updateAdminUnpin(photo.id, {
          select: "id,is_featured,is_pinned",
          single: true,
        })
      : await diaryRepository.updateOwned(
          photo.id,
          { [field]: nextValue },
          { select: "id,is_featured,is_pinned", single: true }
        );
    const { data, error } = result;
  
    if (error) {
      setGlobalStatus(
        isMissingCloudSchema(error)
          ? `请先部署最新版 Cloudflare D1 结构，再使用${label}功能。`
          : `${label}更新失败：${error.message}`
      );
      return;
    }
  
    Object.assign(photo, data || { is_pinned: false });
    setGlobalStatus(nextValue ? `已设为${label}。` : `已取消${label}。`);
    renderGallery(photo.id);
    if (state.mobileDiaryPhoto?.id === photo.id && !state.mobileDiaryPage?.hidden) {
      renderMobileDiaryPage();
    }
  }
  
  async function togglePhotoFavorite(photo, button) {
    if (!state.session || !photo) {
      setGlobalStatus("登录后可以收藏日记。");
      return;
    }
  
    if (!photo.id) return;
    if (button) button.disabled = true;
    const { favorite: nextFavorite, error } = await photoFavorites.toggle(photo.id);
  
    if (error) {
      if (button) button.disabled = false;
      setGlobalStatus(
        isMissingCloudSchema(error)
          ? "收藏表尚未启用，请先部署最新版 Cloudflare D1 结构。"
          : `收藏更新失败：${error.message}`
      );
      return;
    }
  
    if (button) button.disabled = false;
    if (button) {
      button.classList.toggle("active", nextFavorite);
      button.classList.toggle("is-active", nextFavorite);
      button.setAttribute("aria-pressed", String(nextFavorite));
      button.innerHTML = button.hasAttribute("data-mobile-diary-favorite")
        ? `<span class="mobile-diary-action-mark" aria-hidden="true">${renderListIcon("heart")}</span><span>${nextFavorite ? "已收藏" : "收藏"}</span>`
        : `${renderListIcon("heart", "ui-icon-inline")} ${nextFavorite ? "已收藏" : "收藏"}`;
    }
    setGlobalStatus(nextFavorite ? "已收藏。" : "已取消收藏。");
    renderGallery(photo.id);
  }
  
  function warmUpcomingFeedImages(filteredPhotos, startIndex) {
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (isMobileViewport() || connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType || "")) return;
    const upcoming = filteredPhotos.slice(startIndex, startIndex + pageSize);
    if (!upcoming.length) return;
  
    const preload = () => {
      upcoming.forEach((photo) => {
        const image = getPhotoImages(photo)[0];
        const source = image?.thumbnail_url || image?.image_url;
        if (!source) return;
        const preloader = new Image();
        preloader.decoding = "async";
        preloader.src = source;
      });
    };
  
    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(preload, { timeout: 1200 });
      return;
    }
  
    window.setTimeout(preload, 80);
  }
  
  function getPhotoImages(photo) {
    const storedImages = parseDiaryStoredImages(photo.note);
    const primary = {
      type: photo.type || (photo.motion_url ? "live" : photo.video_url ? "video" : "image"),
      image_url: photo.image_url,
      image_path: photo.image_path || "",
      width: photo.width ?? null,
      height: photo.height ?? null,
      thumbnail_url: photo.thumbnail_url || "",
      thumbnail_path: photo.thumbnail_path || "",
      motion_url: photo.motion_url || "",
      motion_path: photo.motion_path || "",
      motion_type: photo.motion_type || "",
      video_url: photo.video_url || "",
      video_path: photo.video_path || "",
      video_type: photo.video_type || "",
      poster_url: photo.poster_url || photo.image_url || "",
      poster_path: photo.poster_path || photo.image_path || "",
    };
    const images = storedImages.length ? storedImages : [primary];
    return normalizeDiaryMediaImages(images, {
      publicUrl: r2PublicUrl,
      getR2PublicAssetUrl,
      resolveStoredAssetUrl,
      workerEndpoint: r2UploadEndpoint,
    });
  }
  
  function getPlainNote(photo) {
    return stripDiaryMediaMetadata(photo.note || "");
  }
  
  function updateFeedLoader(totalItems) {
    if (!els.feedLoader) return;
    els.feedLoader.hidden = state.activePage !== "gallery" || totalItems === 0;
    if (els.feedLoader.hidden) return;
  
    const hasMore = state.visiblePhotoCount < totalItems;
    els.feedLoader.classList.toggle("complete", !hasMore);
    els.feedLoaderText.textContent = hasMore
      ? `继续下滑加载 · ${Math.min(state.visiblePhotoCount, totalItems)} / ${totalItems}`
      : `已经到底了 · 共 ${totalItems} 篇`;
  }
  
  function initializeFeedObserver() {
    if (!els.feedLoader || state.feedObserver) return;
    state.feedObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (
          !entry?.isIntersecting ||
          state.feedLoading ||
          state.activePage !== "gallery" ||
          state.visiblePhotoCount >= state.filteredPhotoCount
        ) {
          return;
        }
  
        state.feedLoading = true;
        els.feedLoader.classList.add("loading");
        state.visiblePhotoCount = Math.min(
          state.visiblePhotoCount + pageSize,
          state.filteredPhotoCount
        );
        renderGallery();
        state.feedLoading = false;
        els.feedLoader.classList.remove("loading");
      },
      { rootMargin: "1200px 0px 900px", threshold: 0.01 }
    );
    state.feedObserver.observe(els.feedLoader);
  }
  
  
  return {
    loadPhotos,
    loadPhotoCommentPreviews,
    addPhotoCommentPreview,
    getLocalDateKeyFromValue,
    isPhotoPublishedToday,
    getTodayPostsSeenStorageKey,
    loadTodaySeenPostIds,
    saveTodaySeenPostIds,
    getSortedPhotos,
    getTodayPublishedPhotos,
    getUpcomingWeekendPlans,
    getWeekendReminderDismissKey,
    renderWeekendReminderNotice,
    markTodayPostsViewed,
    acknowledgeViewedDiary,
    renderFeedRefreshNotice,
    checkForNewPhotos,
    refreshFeedForNewPhotos,
    updateTodayPostsNotice,
    updateFilterChips,
    showTodayPosts,
    renderPhotoCommentPreview,
    renderGallery,
    captureGalleryViewportAnchor,
    restorePendingGalleryViewportAnchor,
    layoutGalleryMasonry,
    scheduleGalleryMasonryLayout,
    initializePullToRefresh,
    observeGalleryMasonry,
    getPhotoSearchText,
    updateDiarySearchSuggestions,
    updateDiarySearchUi,
    isPhotoWithinSevenDays,
    togglePhotoFlag,
    togglePhotoFavorite,
    warmUpcomingFeedImages,
    getPhotoImages,
    getPlainNote,
    updateFeedLoader,
    initializeFeedObserver,
    stopMotionFeedPreview: () => stopMotionFeedVideos(els.gallery),
    resumeMotionFeedPreview: () => resumeMotionFeedVideos(els.gallery),
  };
}
