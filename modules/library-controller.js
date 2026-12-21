import {
  buildMarkdownExport,
  buildNextChapterSnippet,
  extractInlineImages,
  extractLibraryChapters,
  filterLibraryDocuments,
  formatImageToken,
  insertTextAtCursor,
  normalizeStoredImages,
  parseImportedDocument,
  removeInlineImageAt,
  renderLibraryArticleHtml,
  updateInlineImageAt,
} from "./library-domain.js";
import {
  buildLibraryChapterItemsMarkup,
  buildLibraryEditorMarkup,
  buildLibraryInlineImagesMarkup,
  buildLibraryReaderMarkup,
  buildLibraryShelfMarkup,
} from "./library-view.js";

const DRAFT_STORAGE_PREFIX = "life-vlog-library-draft-v1:";
const READER_PREF_KEY = "life-vlog-library-reader-pref-v1";
const AUTOSAVE_DELAY_MS = 1200;
const NOVEL_CATEGORY = "小说";
const PAPER_ORDER = ["sage", "paper", "night"];

function formatClockTime(date = new Date()) {
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function createLibraryController({
  elements,
  state,
  libraryRepository,
  imageService,
  confirmAction,
  showToast,
}) {
  const els = elements;
  let documents = [];
  let loadedUserId = "";
  let loadVersion = 0;
  let activeId = "";
  let activeChapterIndex = -1;
  let mode = "read"; // "read" | "edit"
  let mobileView = "shelf"; // "shelf" | "detail"
  let editorLayout = "split"; // "split" | "write"
  let mobileTab = "write"; // "write" | "preview"
  let sidebarCollapsed = false;
  let mobileChromeOpen = false;
  let tocSheetOpen = false;
  let fontBarOpen = false;
  let progressPercent = 0;
  let searchQuery = "";
  let draft = null;
  let isDirty = false;
  let isSaving = false;
  let saveQueued = false;
  let isUploadingImage = false;
  let autosaveTimer = null;
  let autosaveLabel = "已开启自动存档";
  let autosaveState = "idle";
  let importTarget = "new";
  let scrollSyncSource = "";
  let scrollSyncTimer = null;

  function loadReaderPrefs() {
    const isDarkTheme = document?.body?.classList?.contains("theme-dark");
    try {
      const saved = JSON.parse(globalThis.localStorage?.getItem(READER_PREF_KEY) || "null");
      return {
        paper: PAPER_ORDER.includes(saved?.paper) ? saved.paper : (isDarkTheme ? "night" : "sage"),
        fontSize: Number.isFinite(saved?.fontSize) ? Math.max(15, Math.min(26, saved.fontSize)) : 19,
      };
    } catch {
      return { paper: isDarkTheme ? "night" : "sage", fontSize: 19 };
    }
  }

  let readerPrefs = loadReaderPrefs();

  function saveReaderPrefs() {
    try {
      globalThis.localStorage?.setItem(READER_PREF_KEY, JSON.stringify(readerPrefs));
    } catch {
      // Ignore storage errors.
    }
  }

  function getDraftStorageKey() {
    const userId = state.session?.user?.id || "guest";
    return `${DRAFT_STORAGE_PREFIX}${userId}`;
  }

  function persistDraftLocal() {}

  function clearPersistedDraftLocal() {
    try {
      globalThis.localStorage?.removeItem(getDraftStorageKey());
    } catch {
      // Ignore storage errors.
    }
  }

  function setStatus(message = "", isError = false) {
    if (!els.libraryStatus) return;
    els.libraryStatus.textContent = message;
    els.libraryStatus.classList.toggle("is-error", Boolean(isError));
  }

  function setAutosaveBadge(label, nextState = "idle") {
    autosaveLabel = label;
    autosaveState = nextState;
    const badge = els.libraryMain?.querySelector("#libraryAutosaveBadge");
    if (!badge) return;
    badge.textContent = label;
    badge.classList.toggle("is-saved", nextState === "saved");
    badge.classList.toggle("is-error", nextState === "error");
  }

  function updateCountSubtitle() {
    if (!els.librarySubtitle) return;
    els.librarySubtitle.textContent = `仅自己可见 · ${documents.length} 部`;
  }

  function getActiveDocument() {
    return documents.find((doc) => doc.id === activeId) || null;
  }

  function renderShelf() {
    const filtered = filterLibraryDocuments(documents, {
      query: searchQuery,
      category: "全部",
    });
    if (els.libraryShelfList) {
      els.libraryShelfList.innerHTML = buildLibraryShelfMarkup({
        documents: filtered,
        activeId,
        activeChapterIndex,
      });
    }
    updateCountSubtitle();
  }

  function syncShellClasses() {
    const shell = els.libraryShell;
    if (!shell) return;
    shell.classList.toggle("is-edit-mode", mode === "edit");
    shell.classList.toggle("is-sidebar-collapsed", sidebarCollapsed);
    shell.classList.toggle("is-mobile-detail", mobileView === "detail" || mode === "edit");
  }

  function bindReaderEvents() {
    const scrollEl = els.libraryMain?.querySelector("#libraryReaderScroll");
    const slider = els.libraryMain?.querySelector("#libraryProgressSlider");
    const progressText = els.libraryMain?.querySelector("#libraryProgressText");

    let scrollRafPending = false;
    let lastPaintedPercent = progressPercent;
    scrollEl?.addEventListener(
      "scroll",
      () => {
        if (scrollRafPending) return;
        scrollRafPending = true;
        globalThis.requestAnimationFrame?.(() => {
          scrollRafPending = false;
          const maxScroll = scrollEl.scrollHeight - scrollEl.clientHeight;
          const nextPercent =
            maxScroll > 0 ? Math.min(100, Math.max(0, Math.round((scrollEl.scrollTop / maxScroll) * 100))) : 0;
          progressPercent = nextPercent;
          if (nextPercent !== lastPaintedPercent) {
            lastPaintedPercent = nextPercent;
            if (progressText) progressText.textContent = `${nextPercent}%`;
            if (slider) slider.value = String(nextPercent);
          }
        });
      },
      { passive: true },
    );

    slider?.addEventListener("input", () => {
      if (!scrollEl) return;
      const pct = Number(slider.value) || 0;
      progressPercent = pct;
      lastPaintedPercent = pct;
      const maxScroll = scrollEl.scrollHeight - scrollEl.clientHeight;
      if (maxScroll > 0) {
        scrollEl.scrollTop = Math.round((pct / 100) * maxScroll);
      }
      if (progressText) progressText.textContent = `${pct}%`;
    });
  }

  function renderMainPane() {
    syncShellClasses();
    if (!els.libraryMain) return;

    if (mode === "edit" && draft) {
      const inlineImages = extractInlineImages(draft.content);
      const chapters = extractLibraryChapters(draft.content);
      const previewHtml = renderLibraryArticleHtml(draft.content);
      els.libraryMain.innerHTML = buildLibraryEditorMarkup({
        draft,
        previewHtml,
        inlineImages,
        chapters,
        activeChapterIndex,
        editorLayout,
        mobileTab,
        autosaveLabel,
        autosaveState,
      });
      bindEditorInputs();
      return;
    }

    const activeDoc = getActiveDocument();
    const chapters = activeDoc ? extractLibraryChapters(activeDoc.content) : [];
    const readingHtml = activeDoc ? renderLibraryArticleHtml(activeDoc.content) : "";
    els.libraryMain.innerHTML = buildLibraryReaderMarkup({
      doc: activeDoc,
      readingHtml,
      chapters,
      activeChapterIndex,
      paper: readerPrefs.paper,
      fontSize: readerPrefs.fontSize,
      mobileChromeOpen,
      tocSheetOpen,
      fontBarOpen,
      progressPercent,
    });
    bindReaderEvents();
  }

  function refreshEditorFragments({ rebuildImages = true } = {}) {
    if (mode !== "edit" || !draft) return;
    const previewTitle = els.libraryMain?.querySelector("#libraryPreviewTitle");
    const previewBody = els.libraryMain?.querySelector("#libraryPreviewBody");
    const imagesList = els.libraryMain?.querySelector("#libraryImagesList");
    const imageCount = els.libraryMain?.querySelector("#libraryImageCount");
    const chaptersList = els.libraryMain?.querySelector("#libraryEditorChaptersList");
    const chapterCount = els.libraryMain?.querySelector("#libraryEditorChapterCount");
    const inlineImages = extractInlineImages(draft.content);
    const chapters = extractLibraryChapters(draft.content);

    if (previewTitle) previewTitle.textContent = draft.title || "未命名小说";
    if (previewBody) previewBody.innerHTML = renderLibraryArticleHtml(draft.content);
    if (imageCount) imageCount.textContent = String(inlineImages.length);
    if (rebuildImages && imagesList) imagesList.innerHTML = buildLibraryInlineImagesMarkup(inlineImages);
    if (chapterCount) chapterCount.textContent = String(chapters.length);
    if (chaptersList) chaptersList.innerHTML = buildLibraryChapterItemsMarkup(chapters, activeChapterIndex);
  }

  function updateTextareaPreservingScroll(nextContent, nextCursor = null) {
    const textarea = els.libraryMain?.querySelector("#libraryContentInput");
    if (!textarea) return;
    const prevScrollTop = textarea.scrollTop;
    const prevScrollLeft = textarea.scrollLeft;
    textarea.value = nextContent;
    if (typeof nextCursor === "number") {
      textarea.setSelectionRange(nextCursor, nextCursor);
    }
    textarea.scrollTop = prevScrollTop;
    textarea.scrollLeft = prevScrollLeft;
    globalThis.requestAnimationFrame?.(() => {
      textarea.scrollTop = prevScrollTop;
      textarea.scrollLeft = prevScrollLeft;
    });
  }

  function cancelAutosaveTimer() {
    if (autosaveTimer !== null) {
      globalThis.clearTimeout(autosaveTimer);
      autosaveTimer = null;
    }
  }

  function scheduleAutoSave({ immediate = false } = {}) {
    if (!draft) return;
    isDirty = true;
    persistDraftLocal();
    cancelAutosaveTimer();

    if (!String(draft.title || "").trim() && !String(draft.content || "").trim()) {
      setAutosaveBadge("输入文字后将自动存档", "idle");
      return;
    }

    if (immediate) {
      void saveDraftToCloud({ silent: true });
      return;
    }

    setAutosaveBadge("即将自动存档…", "idle");
    autosaveTimer = globalThis.setTimeout(() => {
      autosaveTimer = null;
      void saveDraftToCloud({ silent: true });
    }, AUTOSAVE_DELAY_MS);
  }

  let inFlightSavePromise = null;

  async function flushDraftSave() {
    cancelAutosaveTimer();
    if (inFlightSavePromise) {
      await inFlightSavePromise.catch(() => {});
    }
    if (draft && (isDirty || (!draft.id && (draft.title.trim() || draft.content.trim())))) {
      await saveDraftToCloud({ silent: true });
    }
    if (inFlightSavePromise) {
      await inFlightSavePromise.catch(() => {});
    }
  }

  async function saveDraftToCloud({ silent = false } = {}) {
    if (!draft || !state.session?.user?.id) return false;
    const rawTitle = String(draft.title || "").trim();
    const rawContent = String(draft.content || "").trim();
    if (!rawTitle && !rawContent) return false;

    if (isSaving) {
      saveQueued = true;
      return inFlightSavePromise ? inFlightSavePromise.then(() => saveDraftToCloud({ silent })) : false;
    }

    cancelAutosaveTimer();
    isSaving = true;
    saveQueued = false;
    const saveBtn = els.libraryMain?.querySelector("#librarySaveNowButton");
    if (saveBtn) saveBtn.disabled = true;
    setAutosaveBadge("正在自动存档…", "saving");

    const now = new Date().toISOString();
    const recordId = draft.id || crypto.randomUUID();
    draft.id = recordId;
    const existing = documents.find((item) => item.id === recordId) || null;
    const normalizedImages = normalizeStoredImages(draft.images, draft.content);
    const record = {
      id: recordId,
      user_id: state.session.user.id,
      title: rawTitle || "未命名小说",
      category: NOVEL_CATEGORY,
      content: draft.content,
      images: normalizedImages,
      source_filename: draft.source_filename || "",
      is_pinned: Boolean(draft.is_pinned),
      created_at: existing?.created_at || now,
      updated_at: now,
    };

    const savingUserId = state.session?.user?.id || "";
    const run = (async () => {
    try {
      const { error } = await libraryRepository.saveDocument(record);
      if (error) throw error;
      if ((state.session?.user?.id || "") !== savingUserId) return false;
      loadVersion += 1;

      if (existing && Array.isArray(existing.images)) {
        const nextPaths = new Set(normalizedImages.map((img) => img.path).filter(Boolean));
        const removedPaths = existing.images
          .map((img) => img?.path)
          .filter((path) => path && !nextPaths.has(path));
        await Promise.allSettled(removedPaths.map((path) => imageService.deleteR2Object(path)));
      }

      documents = [record, ...documents.filter((item) => item.id !== recordId)];
      activeId = recordId;
      isDirty = false;
      clearPersistedDraftLocal();
      renderShelf();
      setAutosaveBadge(`已自动存档 ${formatClockTime()}`, "saved");
      if (!silent) showToast?.("已存档");
      return true;
    } catch (error) {
      setAutosaveBadge(`存档失败：${error.message}`, "error");
      setStatus(`存档失败：${error.message}`, true);
      return false;
    } finally {
      isSaving = false;
      const nextSaveBtn = els.libraryMain?.querySelector("#librarySaveNowButton");
      if (nextSaveBtn) nextSaveBtn.disabled = false;
      if (inFlightSavePromise === run) inFlightSavePromise = null;
      if (saveQueued && draft) {
        saveQueued = false;
        void saveDraftToCloud({ silent: true });
      }
    }
    })();
    inFlightSavePromise = run;
    return run;
  }

  function computeTextareaOffsetTop(textarea, charOffset) {
    const style = globalThis.getComputedStyle?.(textarea);
    if (!style || !textarea.clientWidth) return 0;
    const mirror = document.createElement("div");
    mirror.style.position = "absolute";
    mirror.style.visibility = "hidden";
    mirror.style.pointerEvents = "none";
    mirror.style.top = "-99999px";
    mirror.style.left = "-99999px";
    mirror.style.boxSizing = "border-box";
    mirror.style.width = `${textarea.clientWidth}px`;
    mirror.style.font = style.font;
    mirror.style.fontSize = style.fontSize;
    mirror.style.fontFamily = style.fontFamily;
    mirror.style.lineHeight = style.lineHeight;
    mirror.style.letterSpacing = style.letterSpacing;
    mirror.style.padding = style.padding;
    mirror.style.whiteSpace = "pre-wrap";
    mirror.style.wordBreak = style.wordBreak || "break-word";
    mirror.style.overflowWrap = "break-word";
    mirror.textContent = textarea.value.slice(0, charOffset);
    const marker = document.createElement("span");
    marker.textContent = "\u200b";
    mirror.appendChild(marker);
    document.body.appendChild(mirror);
    const top = marker.offsetTop;
    mirror.remove();
    return top;
  }

  function lockScrollSync(source) {
    scrollSyncSource = source;
    if (scrollSyncTimer !== null) globalThis.clearTimeout(scrollSyncTimer);
    scrollSyncTimer = globalThis.setTimeout(() => {
      scrollSyncSource = "";
      scrollSyncTimer = null;
    }, 80);
  }

  function bindEditorInputs() {
    const titleInput = els.libraryMain?.querySelector("#libraryTitleInput");
    const contentInput = els.libraryMain?.querySelector("#libraryContentInput");
    const previewPane = els.libraryMain?.querySelector(".library-editor-preview-pane");

    contentInput?.addEventListener("scroll", () => {
      if (!previewPane || (scrollSyncSource && scrollSyncSource !== "editor")) return;
      const maxEdit = contentInput.scrollHeight - contentInput.clientHeight;
      const maxPreview = previewPane.scrollHeight - previewPane.clientHeight;
      if (maxEdit <= 0 || maxPreview <= 0) return;
      lockScrollSync("editor");
      previewPane.scrollTop = Math.round((contentInput.scrollTop / maxEdit) * maxPreview);
    });

    previewPane?.addEventListener("scroll", () => {
      if (!contentInput || (scrollSyncSource && scrollSyncSource !== "preview")) return;
      const maxPreview = previewPane.scrollHeight - previewPane.clientHeight;
      const maxEdit = contentInput.scrollHeight - contentInput.clientHeight;
      if (maxPreview <= 0 || maxEdit <= 0) return;
      lockScrollSync("preview");
      contentInput.scrollTop = Math.round((previewPane.scrollTop / maxPreview) * maxEdit);
    });

    titleInput?.addEventListener("input", () => {
      if (!draft) return;
      draft.title = titleInput.value;
      const previewTitle = els.libraryMain?.querySelector("#libraryPreviewTitle");
      if (previewTitle) previewTitle.textContent = draft.title || "未命名小说";
      scheduleAutoSave();
    });

    let previewRefreshTimer = 0;
    contentInput?.addEventListener("input", () => {
      if (!draft) return;
      draft.content = contentInput.value;
      window.clearTimeout(previewRefreshTimer);
      previewRefreshTimer = window.setTimeout(() => {
        if (draft) refreshEditorFragments({ rebuildImages: true });
      }, 160);
      scheduleAutoSave();
    });

    contentInput?.addEventListener("paste", (event) => {
      const items = Array.from(event.clipboardData?.items || []);
      const imageItem = items.find((item) => item.type.startsWith("image/"));
      if (!imageItem) return;
      const file = imageItem.getAsFile();
      if (!file) return;
      event.preventDefault();
      void uploadAndInsertImage(file);
    });
  }

  function openNewEditor({ title = "", content = "", sourceFilename = "" } = {}) {
    cancelAutosaveTimer();
    draft = {
      id: "",
      title,
      category: NOVEL_CATEGORY,
      content,
      images: [],
      source_filename: sourceFilename,
      is_pinned: false,
    };
    isDirty = Boolean(title || content);
    mode = "edit";
    mobileView = "detail";
    mobileTab = "write";
    autosaveLabel = isDirty ? "即将自动存档…" : "已开启自动存档";
    autosaveState = "idle";
    setStatus("");
    renderMainPane();
    if (isDirty) scheduleAutoSave({ immediate: true });
    els.libraryMain?.querySelector("#libraryTitleInput")?.focus({ preventScroll: true });
  }

  function openEditForActive() {
    cancelAutosaveTimer();
    const activeDoc = getActiveDocument();
    if (!activeDoc) {
      openNewEditor();
      return;
    }
    draft = {
      id: activeDoc.id,
      title: activeDoc.title || "",
      category: NOVEL_CATEGORY,
      content: activeDoc.content || "",
      images: Array.isArray(activeDoc.images) ? activeDoc.images.map((item) => ({ ...item })) : [],
      source_filename: activeDoc.source_filename || "",
      is_pinned: Boolean(activeDoc.is_pinned),
    };
    isDirty = false;
    mode = "edit";
    mobileView = "detail";
    mobileTab = "write";
    mobileChromeOpen = false;
    tocSheetOpen = false;
    autosaveLabel = "已开启自动存档";
    autosaveState = "saved";
    setStatus("");
    renderMainPane();
  }

  async function uploadBookCover(file) {
    if (!file || isUploadingImage || !state.session?.user?.id) return;
    const coverBtn = els.libraryMain?.querySelector("#libraryUploadCoverBtn");
    isUploadingImage = true;
    if (coverBtn) {
      coverBtn.disabled = true;
      coverBtn.textContent = "上传中…";
    }
    setStatus("正在上传封面…");

    try {
      const compressed = await imageService.compressImage(file, {
        maxSide: 960,
        targetBytes: 420 * 1024,
        jpeg: 0.85,
        minJpeg: 0.65,
      });
      const safeName = (file.name || "library-cover").replace(/\.[^.]+$/, "");
      const uploaded = await imageService.uploadToR2(compressed.blob, safeName, "library");
      const imageUrl = uploaded?.url;
      const imagePath = uploaded?.key ? `r2:${uploaded.key}` : "";
      if (!imageUrl) throw new Error("封面上传后未返回可用地址。");

      const nextCover = { url: imageUrl, path: imagePath, role: "cover" };

      if (mode === "edit" && draft) {
        draft.images = [
          nextCover,
          ...(Array.isArray(draft.images) ? draft.images.filter((item) => item?.role !== "cover") : []),
        ];
        scheduleAutoSave({ immediate: true });
        setStatus("封面已更新并自动存档。");
        showToast?.("封面已更新");
        return;
      }

      const activeDoc = getActiveDocument();
      if (!activeDoc) return;
      const oldCoverPaths = (Array.isArray(activeDoc.images) ? activeDoc.images : [])
        .filter((item) => item?.role === "cover" && item?.path)
        .map((item) => item.path);
      const nextImages = [
        nextCover,
        ...(Array.isArray(activeDoc.images) ? activeDoc.images.filter((item) => item?.role !== "cover") : []),
      ];
      const updated = {
        ...activeDoc,
        images: nextImages,
        updated_at: new Date().toISOString(),
      };
      const { error } = await libraryRepository.saveDocument(updated);
      if (error) throw error;
      loadVersion += 1;
      await Promise.allSettled(oldCoverPaths.map((path) => imageService.deleteR2Object(path)));
      documents = documents.map((item) => (item.id === updated.id ? updated : item));
      renderShelf();
      setStatus("封面已更新。");
      showToast?.("封面已更新");
    } catch (error) {
      setStatus(`封面上传失败：${error.message}`, true);
    } finally {
      isUploadingImage = false;
      const nextBtn = els.libraryMain?.querySelector("#libraryUploadCoverBtn");
      if (nextBtn) {
        nextBtn.disabled = false;
        nextBtn.textContent = "封面";
      }
    }
  }

  async function uploadAndInsertImage(file) {
    if (!draft || !file || isUploadingImage) return;
    const textarea = els.libraryMain?.querySelector("#libraryContentInput");
    const selectionStart = textarea?.selectionStart ?? draft.content.length;
    const selectionEnd = textarea?.selectionEnd ?? selectionStart;
    const insertBtn = els.libraryMain?.querySelector("#libraryInsertImageBtn");

    isUploadingImage = true;
    if (insertBtn) {
      insertBtn.disabled = true;
      insertBtn.textContent = "上传中…";
    }

    try {
      const compressed = await imageService.compressImage(file, {
        maxSide: 1600,
        targetBytes: 900 * 1024,
        jpeg: 0.86,
        minJpeg: 0.65,
      });
      const safeName = (file.name || "library-image").replace(/\.[^.]+$/, "");
      const uploaded = await imageService.uploadToR2(compressed.blob, safeName, "library");
      const imageUrl = uploaded?.url;
      const imagePath = uploaded?.key ? `r2:${uploaded.key}` : "";
      if (!imageUrl) throw new Error("图片上传后未返回可用地址。");
      if (!draft) {
        if (imagePath) void imageService.deleteR2Object(imagePath).catch(() => {});
        return;
      }

      draft.images = [...(draft.images || []), { url: imageUrl, path: imagePath }];
      const token = formatImageToken({ url: imageUrl, caption: "", layout: "wide" });
      const inserted = insertTextAtCursor(draft.content, selectionStart, selectionEnd, token, { block: true });
      draft.content = inserted.content;

      updateTextareaPreservingScroll(draft.content, inserted.cursor);
      refreshEditorFragments({ rebuildImages: true });
      const details = els.libraryMain?.querySelector(".library-images-panel");
      if (details) details.open = true;
      scheduleAutoSave({ immediate: true });
    } catch (error) {
      setStatus(`插图上传失败：${error.message}`, true);
    } finally {
      isUploadingImage = false;
      const nextBtn = els.libraryMain?.querySelector("#libraryInsertImageBtn");
      if (nextBtn) {
        nextBtn.disabled = false;
        nextBtn.textContent = "插图";
      }
    }
  }

  async function handleDocumentFileSelected(file) {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedDocument(file.name, text);
      if (importTarget === "editor" && mode === "edit" && draft) {
        if (!draft.title.trim()) {
          draft.title = parsed.title;
          const titleInput = els.libraryMain?.querySelector("#libraryTitleInput");
          if (titleInput) titleInput.value = draft.title;
        }
        draft.content = draft.content.trim()
          ? `${draft.content.trimEnd()}\n\n${parsed.content}`
          : parsed.content;
        draft.source_filename = parsed.sourceFilename;
        updateTextareaPreservingScroll(draft.content);
        refreshEditorFragments({ rebuildImages: true });
        scheduleAutoSave({ immediate: true });
      } else {
        openNewEditor({
          title: parsed.title,
          content: parsed.content,
          sourceFilename: parsed.sourceFilename,
        });
      }
    } catch (error) {
      setStatus(`文档读取失败：${error.message}`, true);
    }
  }

  async function finishEditingToRead() {
    await flushDraftSave();
    cancelAutosaveTimer();
    mode = "read";
    draft = null;
    isDirty = false;
    mobileChromeOpen = false;
    tocSheetOpen = false;
    setStatus("");
    renderShelf();
    renderMainPane();
  }

  async function togglePinActive() {
    const activeDoc = getActiveDocument();
    if (!activeDoc) return;
    const updated = {
      ...activeDoc,
      is_pinned: !activeDoc.is_pinned,
      updated_at: new Date().toISOString(),
    };
    try {
      const { error } = await libraryRepository.saveDocument(updated);
      if (error) throw error;
      loadVersion += 1;
      documents = documents.map((item) => (item.id === updated.id ? updated : item));
      renderShelf();
      renderMainPane();
    } catch (error) {
      setStatus(`置顶更新失败：${error.message}`, true);
    }
  }

  async function deleteActiveDocument() {
    const activeDoc = getActiveDocument();
    if (!activeDoc) return;
    const confirmed = confirmAction
      ? await confirmAction({
          title: "删除这部小说？",
          message: `确定永久删除「${activeDoc.title || "未命名小说"}」及文中上传的插图吗？此操作不可撤销。`,
          confirmLabel: "删除",
          danger: true,
        })
      : globalThis.confirm?.(`确定删除「${activeDoc.title || "未命名小说"}」吗？`);
    if (!confirmed) return;

    try {
      const { error } = await libraryRepository.removeDocument(activeDoc.id);
      if (error) throw error;
      loadVersion += 1;

      const paths = (Array.isArray(activeDoc.images) ? activeDoc.images : [])
        .map((img) => img?.path)
        .filter(Boolean);
      await Promise.allSettled(paths.map((path) => imageService.deleteR2Object(path)));

      documents = documents.filter((item) => item.id !== activeDoc.id);
      activeId = filterLibraryDocuments(documents, { query: searchQuery, category: "全部" })[0]?.id || "";
      mobileView = "shelf";
      mobileChromeOpen = false;
      tocSheetOpen = false;
      renderShelf();
      renderMainPane();
    } catch (error) {
      setStatus(`删除失败：${error.message}`, true);
    }
  }

  function exportActiveMarkdown() {
    const activeDoc = getActiveDocument();
    if (!activeDoc) return;
    const md = buildMarkdownExport(activeDoc);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${(activeDoc.title || "novel").replace(/[\\/:*?"<>|]/g, "_")}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function openLightbox(src, caption = "") {
    if (!els.libraryLightbox || !els.libraryLightboxImage) return;
    els.libraryLightboxImage.src = src;
    els.libraryLightboxImage.alt = caption || "文章插图";
    if (els.libraryLightboxCaption) {
      els.libraryLightboxCaption.textContent = caption || "";
      els.libraryLightboxCaption.hidden = !caption;
    }
    els.libraryLightbox.hidden = false;
  }

  function closeLightbox() {
    if (!els.libraryLightbox) return;
    els.libraryLightbox.hidden = true;
    if (els.libraryLightboxImage) els.libraryLightboxImage.removeAttribute("src");
  }

  function jumpToChapter(chapterIndex) {
    const index = Number(chapterIndex);
    if (!Number.isFinite(index) || index < 0) return;
    activeChapterIndex = index;

    if (mode === "edit" && draft) {
      const chapters = extractLibraryChapters(draft.content);
      const target = chapters[index];
      const textarea = els.libraryMain?.querySelector("#libraryContentInput");
      const previewPane = els.libraryMain?.querySelector(".library-editor-preview-pane");
      if (target && textarea) {
        lockScrollSync("chapter");
        const targetTop = computeTextareaOffsetTop(textarea, target.offset);
        textarea.focus({ preventScroll: true });
        textarea.setSelectionRange(target.offset, target.offset);
        textarea.scrollTop = Math.max(0, targetTop - 20);
      }
      const previewHeading = els.libraryMain?.querySelector(`#libraryPreviewBody #library-chapter-${index}`);
      if (previewHeading && previewPane) {
        lockScrollSync("chapter");
        const paneRect = previewPane.getBoundingClientRect();
        const headRect = previewHeading.getBoundingClientRect();
        previewPane.scrollTop = Math.max(0, previewPane.scrollTop + (headRect.top - paneRect.top) - 16);
      }
      refreshEditorFragments({ rebuildImages: false });
      return;
    }

    tocSheetOpen = false;
    mobileChromeOpen = false;
    mobileView = "detail";
    renderShelf();
    renderMainPane();
    const heading = els.libraryMain?.querySelector(`#library-chapter-${index}`);
    heading?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function stepChapter(delta) {
    const activeDoc = getActiveDocument();
    if (!activeDoc) return;
    const chapters = extractLibraryChapters(activeDoc.content);
    if (!chapters.length) return;
    const current = activeChapterIndex >= 0 ? activeChapterIndex : 0;
    const next = Math.max(0, Math.min(chapters.length - 1, current + delta));
    jumpToChapter(next);
  }

  function addNewChapter() {
    tocSheetOpen = false;
    mobileChromeOpen = false;
    if (mode !== "edit") {
      openEditForActive();
    }
    if (!draft) return;
    const snippet = buildNextChapterSnippet(draft.content);
    const endPos = draft.content.length;
    const inserted = insertTextAtCursor(draft.content, endPos, endPos, snippet, { block: true });
    draft.content = inserted.content;
    const chapters = extractLibraryChapters(draft.content);
    activeChapterIndex = Math.max(0, chapters.length - 1);

    const textarea = els.libraryMain?.querySelector("#libraryContentInput");
    if (textarea) {
      textarea.value = draft.content;
      textarea.focus({ preventScroll: true });
      textarea.setSelectionRange(inserted.cursor, inserted.cursor);
      textarea.scrollTop = textarea.scrollHeight;
    }
    refreshEditorFragments({ rebuildImages: false });
    scheduleAutoSave();
  }

  function resetForUser(userId) {
    cancelAutosaveTimer();
    loadedUserId = userId || "";
    documents = [];
    activeId = "";
    activeChapterIndex = -1;
    draft = null;
    isDirty = false;
    mode = "read";
    mobileView = "shelf";
    mobileChromeOpen = false;
    tocSheetOpen = false;
    if (els.libraryShelfList) els.libraryShelfList.innerHTML = "";
    if (els.libraryMain) els.libraryMain.innerHTML = "";
  }

  async function loadDocuments() {
    const requestUserId = state.session?.user?.id || "";
    if (!requestUserId || !state.cloudDb) return;
    if (loadedUserId && loadedUserId !== requestUserId) {
      resetForUser(requestUserId);
    }
    loadedUserId = requestUserId;
    const requestVersion = ++loadVersion;
    if (els.libraryLoading) els.libraryLoading.hidden = false;
    setStatus("");

    try {
      const { data, error } = await libraryRepository.listDocuments();
      if (error) throw error;
      if ((state.session?.user?.id || "") !== requestUserId || requestVersion !== loadVersion) return;
      documents = Array.isArray(data) ? data : [];
      const sorted = filterLibraryDocuments(documents, { query: searchQuery, category: "全部" });
      if (!activeId || !documents.some((doc) => doc.id === activeId)) {
        activeId = sorted[0]?.id || "";
      }
      renderShelf();
      if (mode !== "edit") {
        renderMainPane();
      }
    } catch (error) {
      if (requestVersion === loadVersion) {
        setStatus(`图书馆加载失败：${error.message}`, true);
      }
    } finally {
      if (requestVersion === loadVersion && els.libraryLoading) {
        els.libraryLoading.hidden = true;
      }
    }
  }

  function openLibrary() {
    const currentUserId = state.session?.user?.id || "";
    if (!currentUserId || !els.libraryDialog) return;
    if (loadedUserId !== currentUserId) {
      resetForUser(currentUserId);
    }
    mode = "read";
    mobileView = "shelf";
    mobileChromeOpen = false;
    tocSheetOpen = false;
    els.libraryDialog.showModal();
    void loadDocuments();
  }

  function bindEvents() {
    els.librarySidebarToggle?.addEventListener("click", () => {
      sidebarCollapsed = !sidebarCollapsed;
      syncShellClasses();
    });

    els.librarySearch?.addEventListener("input", () => {
      searchQuery = els.librarySearch.value || "";
      renderShelf();
    });

    els.libraryDialog?.addEventListener("touchstart", (event) => {
      event.stopPropagation();
    }, { passive: true });
    els.libraryDialog?.addEventListener("touchmove", (event) => {
      event.stopPropagation();
    }, { passive: true });

    els.libraryDialog?.addEventListener("close", () => {
      if (draft && isDirty) {
        void saveDraftToCloud({ silent: true });
      }
    });

    els.libraryShelfList?.addEventListener("click", (event) => {
      const chapterBtn = event.target.closest("[data-library-jump-chapter]");
      if (chapterBtn) {
        jumpToChapter(chapterBtn.dataset.libraryJumpChapter);
        return;
      }
      const addChapterBtn = event.target.closest("[data-library-action='add-chapter']");
      if (addChapterBtn) {
        addNewChapter();
        return;
      }
      const card = event.target.closest("[data-library-doc-id]");
      if (!card) return;
      const nextDocId = card.dataset.libraryDocId || "";
      if (mode === "edit" && draft) {
        void flushDraftSave().then(() => {
          draft = null;
          isDirty = false;
          activeId = nextDocId;
          activeChapterIndex = -1;
          progressPercent = 0;
          mobileChromeOpen = false;
          tocSheetOpen = false;
          mode = "read";
          mobileView = "detail";
          setStatus("");
          renderShelf();
          renderMainPane();
        });
        return;
      }
      activeId = nextDocId;
      activeChapterIndex = -1;
      progressPercent = 0;
      mobileChromeOpen = false;
      tocSheetOpen = false;
      mode = "read";
      mobileView = "detail";
      setStatus("");
      renderShelf();
      renderMainPane();
    });

    els.libraryNewButton?.addEventListener("click", () => {
      openNewEditor();
    });

    els.libraryUploadButton?.addEventListener("click", () => {
      importTarget = "new";
      els.libraryDocFileInput?.click();
    });

    els.libraryDocFileInput?.addEventListener("change", () => {
      const file = els.libraryDocFileInput.files?.[0];
      els.libraryDocFileInput.value = "";
      if (file) void handleDocumentFileSelected(file);
    });

    els.libraryImageFileInput?.addEventListener("change", () => {
      const file = els.libraryImageFileInput.files?.[0];
      els.libraryImageFileInput.value = "";
      if (file) void uploadAndInsertImage(file);
    });

    els.libraryCoverFileInput?.addEventListener("change", () => {
      const file = els.libraryCoverFileInput.files?.[0];
      els.libraryCoverFileInput.value = "";
      if (file) void uploadBookCover(file);
    });

    els.libraryMain?.addEventListener("click", (event) => {
      if (event.target.id === "libraryTocBackdrop") {
        tocSheetOpen = false;
        renderMainPane();
        return;
      }

      const chapterBtn = event.target.closest("[data-library-jump-chapter]");
      if (chapterBtn) {
        jumpToChapter(chapterBtn.dataset.libraryJumpChapter);
        return;
      }

      const actionBtn = event.target.closest("[data-library-action]");
      if (actionBtn) {
        const action = actionBtn.dataset.libraryAction;
        if (action === "new") openNewEditor();
        else if (action === "add-chapter") addNewChapter();
        else if (action === "open-toc") {
          tocSheetOpen = true;
          mobileChromeOpen = false;
          renderMainPane();
        } else if (action === "close-toc") {
          tocSheetOpen = false;
          renderMainPane();
        } else if (action === "prev-chapter") stepChapter(-1);
        else if (action === "next-chapter") stepChapter(1);
        else if (action === "cycle-paper") {
          const nextIdx = (PAPER_ORDER.indexOf(readerPrefs.paper) + 1) % PAPER_ORDER.length;
          readerPrefs.paper = PAPER_ORDER[nextIdx];
          saveReaderPrefs();
          renderMainPane();
        } else if (action === "toggle-font-bar") {
          fontBarOpen = !fontBarOpen;
          renderMainPane();
        } else if (action === "font-dec") {
          readerPrefs.fontSize = Math.max(15, readerPrefs.fontSize - 1);
          saveReaderPrefs();
          renderMainPane();
        } else if (action === "font-inc") {
          readerPrefs.fontSize = Math.min(26, readerPrefs.fontSize + 1);
          saveReaderPrefs();
          renderMainPane();
        } else if (action === "upload") {
          importTarget = "new";
          els.libraryDocFileInput?.click();
        } else if (action === "import-into-editor") {
          importTarget = "editor";
          els.libraryDocFileInput?.click();
        } else if (action === "edit") openEditForActive();
        else if (action === "finish-edit") void finishEditingToRead();
        else if (action === "save-now") void saveDraftToCloud({ silent: false });
        else if (action === "toggle-pin") void togglePinActive();
        else if (action === "export") exportActiveMarkdown();
        else if (action === "delete") void deleteActiveDocument();
        else if (action === "insert-image") els.libraryImageFileInput?.click();
        else if (action === "upload-cover") els.libraryCoverFileInput?.click();
        else if (action === "back-shelf") {
          mobileView = "shelf";
          mobileChromeOpen = false;
          tocSheetOpen = false;
          syncShellClasses();
        }
        return;
      }

      const layoutBtn = event.target.closest("[data-library-layout]");
      if (layoutBtn) {
        editorLayout = layoutBtn.dataset.libraryLayout === "write" ? "write" : "split";
        const shell = els.libraryMain?.querySelector(".library-editor-shell");
        if (shell) {
          shell.classList.toggle("is-layout-split", editorLayout === "split");
          shell.classList.toggle("is-layout-write", editorLayout === "write");
        }
        els.libraryMain?.querySelectorAll("[data-library-layout]").forEach((btn) => {
          btn.classList.toggle("is-active", btn.dataset.libraryLayout === editorLayout);
        });
        return;
      }

      const mobileTabBtn = event.target.closest("[data-library-mobile-tab]");
      if (mobileTabBtn) {
        mobileTab = mobileTabBtn.dataset.libraryMobileTab === "preview" ? "preview" : "write";
        const shell = els.libraryMain?.querySelector(".library-editor-shell");
        if (shell) {
          shell.classList.toggle("is-mobile-write", mobileTab === "write");
          shell.classList.toggle("is-mobile-preview", mobileTab === "preview");
        }
        els.libraryMain?.querySelectorAll("[data-library-mobile-tab]").forEach((btn) => {
          btn.classList.toggle("is-active", btn.dataset.libraryMobileTab === mobileTab);
        });
        return;
      }

      const imgLayoutBtn = event.target.closest("[data-library-image-layout]");
      if (imgLayoutBtn && draft) {
        const index = Number(imgLayoutBtn.dataset.libraryImageLayout);
        const layout = imgLayoutBtn.dataset.layout === "compact" ? "compact" : "wide";
        draft.content = updateInlineImageAt(draft.content, index, { layout });
        updateTextareaPreservingScroll(draft.content);
        refreshEditorFragments({ rebuildImages: true });
        scheduleAutoSave();
        return;
      }

      const imgRemoveBtn = event.target.closest("[data-library-image-remove]");
      if (imgRemoveBtn && draft) {
        const index = Number(imgRemoveBtn.dataset.libraryImageRemove);
        draft.content = removeInlineImageAt(draft.content, index);
        updateTextareaPreservingScroll(draft.content);
        refreshEditorFragments({ rebuildImages: true });
        scheduleAutoSave();
        return;
      }

      const lightboxBtn = event.target.closest("[data-library-lightbox-src]");
      if (lightboxBtn) {
        openLightbox(lightboxBtn.dataset.libraryLightboxSrc, lightboxBtn.dataset.libraryLightboxCaption || "");
        return;
      }

      // Tap reading body on mobile to toggle clean overlay top/bottom chrome
      if (mode === "read" && event.target.closest("[data-library-tap-surface='reader']")) {
        if (globalThis.innerWidth <= 920) {
          mobileChromeOpen = !mobileChromeOpen;
          if (!mobileChromeOpen) fontBarOpen = false;
          const wrap = els.libraryMain?.querySelector("#libraryReaderWrap");
          wrap?.classList.toggle("is-chrome-open", mobileChromeOpen);
        }
      }
    });

    els.libraryMain?.addEventListener("input", (event) => {
      const captionInput = event.target.closest("[data-library-image-caption]");
      if (!captionInput || !draft) return;
      const index = Number(captionInput.dataset.libraryImageCaption);
      draft.content = updateInlineImageAt(draft.content, index, { caption: captionInput.value });
      updateTextareaPreservingScroll(draft.content);
      refreshEditorFragments({ rebuildImages: false });
      scheduleAutoSave();
    });

    els.libraryLightboxClose?.addEventListener("click", closeLightbox);
    els.libraryLightbox?.addEventListener("click", (event) => {
      if (event.target === els.libraryLightbox) closeLightbox();
    });
  }

  bindEvents();

  return {
    loadLibrary: loadDocuments,
    openLibrary,
    resetForUser,
  };
}
