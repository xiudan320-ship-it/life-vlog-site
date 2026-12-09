import {
  DEFAULT_LIBRARY_CATEGORY,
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
  buildLibraryCategoryChipsMarkup,
  buildLibraryChapterItemsMarkup,
  buildLibraryEditorMarkup,
  buildLibraryInlineImagesMarkup,
  buildLibraryReaderMarkup,
  buildLibraryShelfMarkup,
} from "./library-view.js";

const DRAFT_STORAGE_PREFIX = "life-vlog-library-draft-v1:";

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
  let mobileTocOpen = false;
  let mode = "read"; // "read" | "edit"
  let mobileView = "shelf"; // "shelf" | "detail"
  let editorLayout = "split"; // "split" | "write"
  let mobileTab = "write"; // "write" | "preview"
  let activeCategory = "全部";
  let searchQuery = "";
  let draft = null;
  let isLoading = false;
  let isSaving = false;
  let isUploadingImage = false;
  let importTarget = "new"; // "new" | "editor"

  function getDraftStorageKey() {
    const userId = state.session?.user?.id || "guest";
    return `${DRAFT_STORAGE_PREFIX}${userId}`;
  }

  function persistDraft() {
    if (!draft) return;
    try {
      globalThis.localStorage?.setItem(getDraftStorageKey(), JSON.stringify(draft));
    } catch {
      // Ignore storage quota issues.
    }
  }

  function clearPersistedDraft() {
    try {
      globalThis.localStorage?.removeItem(getDraftStorageKey());
    } catch {
      // Ignore storage failures.
    }
  }

  function readPersistedDraft() {
    try {
      const raw = globalThis.localStorage?.getItem(getDraftStorageKey());
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function setStatus(message = "", isError = false) {
    if (!els.libraryStatus) return;
    els.libraryStatus.textContent = message;
    els.libraryStatus.classList.toggle("is-error", Boolean(isError));
  }

  function updateCountSubtitle() {
    if (!els.librarySubtitle) return;
    els.librarySubtitle.textContent = `粘贴文字、上传文档与段落插图 · 共 ${documents.length} 篇藏书`;
  }

  function getActiveDocument() {
    return documents.find((doc) => doc.id === activeId) || null;
  }

  function renderShelf() {
    if (els.libraryCategories) {
      els.libraryCategories.innerHTML = buildLibraryCategoryChipsMarkup(activeCategory);
    }
    const filtered = filterLibraryDocuments(documents, {
      query: searchQuery,
      category: activeCategory,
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
    shell.classList.toggle("is-mobile-detail", mobileView === "detail" || mode === "edit");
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
        isSaving,
        isUploadingImage,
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
      mobileTocOpen,
    });
  }

  function refreshLivePreview() {
    if (mode !== "edit" || !draft) return;
    const previewTitle = els.libraryMain?.querySelector("#libraryPreviewTitle");
    const previewBody = els.libraryMain?.querySelector("#libraryPreviewBody");
    const imagesList = els.libraryMain?.querySelector("#libraryImagesList");
    const imageCount = els.libraryMain?.querySelector("#libraryImageCount");
    const chaptersRail = els.libraryMain?.querySelector("#libraryEditorChaptersRail");
    const chaptersList = els.libraryMain?.querySelector("#libraryEditorChaptersList");
    const chapterCount = els.libraryMain?.querySelector("#libraryEditorChapterCount");
    const editorShell = els.libraryMain?.querySelector(".library-editor-shell");
    const inlineImages = extractInlineImages(draft.content);
    const chapters = extractLibraryChapters(draft.content);
    const showChapterRail = (draft.category || DEFAULT_LIBRARY_CATEGORY) === "小说" || chapters.length > 0;

    if (previewTitle) previewTitle.textContent = draft.title || "未命名文章";
    if (previewBody) previewBody.innerHTML = renderLibraryArticleHtml(draft.content);
    if (imageCount) imageCount.textContent = String(inlineImages.length);
    if (imagesList) imagesList.innerHTML = buildLibraryInlineImagesMarkup(inlineImages);
    if (chapterCount) chapterCount.textContent = String(chapters.length);
    if (chaptersList) chaptersList.innerHTML = buildLibraryChapterItemsMarkup(chapters, activeChapterIndex);
    if (chaptersRail) chaptersRail.hidden = !showChapterRail;
    if (editorShell) editorShell.classList.toggle("has-chapter-rail", showChapterRail);
  }

  function bindEditorInputs() {
    const titleInput = els.libraryMain?.querySelector("#libraryTitleInput");
    const categorySelect = els.libraryMain?.querySelector("#libraryCategorySelect");
    const contentInput = els.libraryMain?.querySelector("#libraryContentInput");

    titleInput?.addEventListener("input", () => {
      if (!draft) return;
      draft.title = titleInput.value;
      persistDraft();
      const previewTitle = els.libraryMain?.querySelector("#libraryPreviewTitle");
      if (previewTitle) previewTitle.textContent = draft.title || "未命名文章";
    });

    categorySelect?.addEventListener("change", () => {
      if (!draft) return;
      draft.category = categorySelect.value || DEFAULT_LIBRARY_CATEGORY;
      persistDraft();
      refreshLivePreview();
    });

    contentInput?.addEventListener("input", () => {
      if (!draft) return;
      draft.content = contentInput.value;
      persistDraft();
      refreshLivePreview();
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

  function openNewEditor({ title = "", content = "", category = DEFAULT_LIBRARY_CATEGORY, sourceFilename = "" } = {}) {
    draft = {
      id: "",
      title,
      category,
      content,
      images: [],
      source_filename: sourceFilename,
      is_pinned: false,
    };
    mode = "edit";
    mobileView = "detail";
    mobileTab = "write";
    setStatus("");
    persistDraft();
    renderMainPane();
    els.libraryMain?.querySelector("#libraryContentInput")?.focus();
  }

  function openEditForActive() {
    const activeDoc = getActiveDocument();
    if (!activeDoc) {
      openNewEditor();
      return;
    }
    draft = {
      id: activeDoc.id,
      title: activeDoc.title || "",
      category: activeDoc.category || DEFAULT_LIBRARY_CATEGORY,
      content: activeDoc.content || "",
      images: Array.isArray(activeDoc.images) ? activeDoc.images.map((item) => ({ ...item })) : [],
      source_filename: activeDoc.source_filename || "",
      is_pinned: Boolean(activeDoc.is_pinned),
    };
    mode = "edit";
    mobileView = "detail";
    mobileTab = "write";
    setStatus("");
    persistDraft();
    renderMainPane();
  }

  async function uploadAndInsertImage(file) {
    if (!draft || !file || isUploadingImage) return;
    const textarea = els.libraryMain?.querySelector("#libraryContentInput");
    const selectionStart = textarea?.selectionStart ?? draft.content.length;
    const selectionEnd = textarea?.selectionEnd ?? selectionStart;

    isUploadingImage = true;
    setStatus("正在压缩并上传插图…");
    renderMainPane();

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

      draft.images = [...(draft.images || []), { url: imageUrl, path: imagePath }];
      const token = formatImageToken({ url: imageUrl, caption: "", layout: "wide" });
      const inserted = insertTextAtCursor(draft.content, selectionStart, selectionEnd, token, { block: true });
      draft.content = inserted.content;
      persistDraft();
      setStatus("插图已插入段落之间，可在下方补充图注或调整宽度。");
      isUploadingImage = false;
      renderMainPane();

      const nextTextarea = els.libraryMain?.querySelector("#libraryContentInput");
      if (nextTextarea) {
        nextTextarea.focus();
        nextTextarea.setSelectionRange(inserted.cursor, inserted.cursor);
      }
    } catch (error) {
      isUploadingImage = false;
      setStatus(`插图上传失败：${error.message}`, true);
      renderMainPane();
    }
  }

  async function handleDocumentFileSelected(file) {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedDocument(file.name, text);
      if (importTarget === "editor" && mode === "edit" && draft) {
        if (!draft.title.trim()) draft.title = parsed.title;
        draft.content = draft.content.trim()
          ? `${draft.content.trimEnd()}\n\n${parsed.content}`
          : parsed.content;
        draft.source_filename = parsed.sourceFilename;
        persistDraft();
        renderMainPane();
        setStatus(`已导入「${file.name}」到当前编辑区。`);
      } else {
        openNewEditor({
          title: parsed.title,
          content: parsed.content,
          sourceFilename: parsed.sourceFilename,
        });
        setStatus(`已导入「${file.name}」，可继续编辑、插图并保存。`);
      }
    } catch (error) {
      setStatus(`文档读取失败：${error.message}`, true);
    }
  }

  async function saveDraft() {
    if (!draft || isSaving || !state.session?.user?.id) return;
    const title = String(draft.title || "").trim() || "未命名文章";
    const content = String(draft.content || "").trim();
    if (!content) {
      setStatus("请先粘贴文字、导入文档或插入图片再保存。", true);
      return;
    }

    isSaving = true;
    setStatus("正在保存文章…");
    renderMainPane();

    const now = new Date().toISOString();
    const existing = draft.id ? documents.find((item) => item.id === draft.id) : null;
    const recordId = draft.id || crypto.randomUUID();
    const normalizedImages = normalizeStoredImages(draft.images, content);
    const record = {
      id: recordId,
      user_id: state.session.user.id,
      title,
      category: draft.category || DEFAULT_LIBRARY_CATEGORY,
      content,
      images: normalizedImages,
      source_filename: draft.source_filename || "",
      is_pinned: Boolean(draft.is_pinned),
      created_at: existing?.created_at || now,
      updated_at: now,
    };

    try {
      const { error } = await libraryRepository.saveDocument(record);
      if (error) throw error;
      loadVersion += 1;

      // Clean up any R2 images removed during editing.
      if (existing && Array.isArray(existing.images)) {
        const nextPaths = new Set(normalizedImages.map((img) => img.path).filter(Boolean));
        const removedPaths = existing.images
          .map((img) => img?.path)
          .filter((path) => path && !nextPaths.has(path));
        await Promise.allSettled(removedPaths.map((path) => imageService.deleteR2Object(path)));
      }

      documents = [record, ...documents.filter((item) => item.id !== recordId)];
      activeId = recordId;
      mode = "read";
      draft = null;
      isSaving = false;
      clearPersistedDraft();
      renderShelf();
      renderMainPane();
      setStatus("文章已保存。");
      showToast?.("已保存到个人图书馆");
    } catch (error) {
      isSaving = false;
      setStatus(`保存失败：${error.message}`, true);
      renderMainPane();
    }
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
      setStatus(updated.is_pinned ? "已置顶到书架顶部。" : "已取消置顶。");
    } catch (error) {
      setStatus(`置顶更新失败：${error.message}`, true);
    }
  }

  async function deleteActiveDocument() {
    const activeDoc = getActiveDocument();
    if (!activeDoc) return;
    const confirmed = confirmAction
      ? await confirmAction({
          title: "删除这篇文章？",
          message: `确定永久删除「${activeDoc.title || "未命名文章"}」及文中上传的插图吗？此操作不可撤销。`,
          confirmText: "删除文章",
          danger: true,
        })
      : globalThis.confirm?.(`确定删除「${activeDoc.title || "未命名文章"}」吗？`);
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
      activeId = filterLibraryDocuments(documents, { query: searchQuery, category: activeCategory })[0]?.id || "";
      mobileView = "shelf";
      renderShelf();
      renderMainPane();
      setStatus("文章已删除。");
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
    link.download = `${(activeDoc.title || "library-article").replace(/[\\/:*?"<>|]/g, "_")}.md`;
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
      if (target && textarea) {
        textarea.focus();
        textarea.setSelectionRange(target.offset, target.offset);
      }
      const previewHeading = els.libraryMain?.querySelector(`#libraryPreviewBody #library-chapter-${index}`);
      previewHeading?.scrollIntoView({ behavior: "smooth", block: "start" });
      refreshLivePreview();
      return;
    }

    mobileTocOpen = false;
    mobileView = "detail";
    renderShelf();
    renderMainPane();
    const heading = els.libraryMain?.querySelector(`#library-chapter-${index}`);
    heading?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function addNewChapter() {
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
    persistDraft();
    renderMainPane();
    const textarea = els.libraryMain?.querySelector("#libraryContentInput");
    if (textarea) {
      textarea.focus();
      textarea.setSelectionRange(inserted.cursor, inserted.cursor);
    }
  }

  function applyFormatSnippet(kind) {
    if (!draft) return;
    const textarea = els.libraryMain?.querySelector("#libraryContentInput");
    const start = textarea?.selectionStart ?? draft.content.length;
    const end = textarea?.selectionEnd ?? start;
    const snippets = {
      heading: "## 小标题",
      quote: "> 引用一段喜欢的句子",
      rule: "---",
    };
    const snippet = snippets[kind];
    if (!snippet) return;
    const inserted = insertTextAtCursor(draft.content, start, end, snippet, { block: true });
    draft.content = inserted.content;
    if (textarea) {
      textarea.value = inserted.content;
      textarea.focus();
      textarea.setSelectionRange(inserted.cursor, inserted.cursor);
    }
    persistDraft();
    refreshLivePreview();
  }

  function resetForUser(userId) {
    loadedUserId = userId || "";
    documents = [];
    activeId = "";
    draft = null;
    mode = "read";
    mobileView = "shelf";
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
    isLoading = true;
    if (els.libraryLoading) els.libraryLoading.hidden = false;
    setStatus("");

    try {
      const { data, error } = await libraryRepository.listDocuments();
      if (error) throw error;
      if ((state.session?.user?.id || "") !== requestUserId || requestVersion !== loadVersion) return;
      documents = Array.isArray(data) ? data : [];
      const sorted = filterLibraryDocuments(documents, { query: searchQuery, category: activeCategory });
      if (!activeId || !documents.some((doc) => doc.id === activeId)) {
        activeId = sorted[0]?.id || "";
      }

      const savedDraft = readPersistedDraft();
      if (savedDraft && savedDraft.content && !draft && mode === "read" && !documents.length) {
        draft = savedDraft;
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
      if (requestVersion === loadVersion) {
        isLoading = false;
        if (els.libraryLoading) els.libraryLoading.hidden = true;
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
    els.libraryDialog.showModal();
    void loadDocuments();
  }

  function bindEvents() {
    els.librarySearch?.addEventListener("input", () => {
      searchQuery = els.librarySearch.value || "";
      renderShelf();
    });

    els.libraryCategories?.addEventListener("click", (event) => {
      const button = event.target.closest("[data-library-category]");
      if (!button) return;
      activeCategory = button.dataset.libraryCategory || "全部";
      renderShelf();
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
      activeId = card.dataset.libraryDocId || "";
      activeChapterIndex = -1;
      mobileTocOpen = false;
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

    els.libraryMain?.addEventListener("click", (event) => {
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
        else if (action === "toggle-mobile-toc") {
          mobileTocOpen = !mobileTocOpen;
          renderMainPane();
        } else if (action === "upload") {
          importTarget = "new";
          els.libraryDocFileInput?.click();
        } else if (action === "import-into-editor") {
          importTarget = "editor";
          els.libraryDocFileInput?.click();
        } else if (action === "edit") openEditForActive();
        else if (action === "cancel-edit") {
          mode = "read";
          draft = null;
          clearPersistedDraft();
          setStatus("");
          renderMainPane();
        } else if (action === "save") void saveDraft();
        else if (action === "toggle-pin") void togglePinActive();
        else if (action === "export") exportActiveMarkdown();
        else if (action === "delete") void deleteActiveDocument();
        else if (action === "insert-image") els.libraryImageFileInput?.click();
        else if (action === "back-shelf") {
          mobileView = "shelf";
          syncShellClasses();
        }
        return;
      }

      const formatBtn = event.target.closest("[data-library-format]");
      if (formatBtn) {
        applyFormatSnippet(formatBtn.dataset.libraryFormat);
        return;
      }

      const layoutBtn = event.target.closest("[data-library-layout]");
      if (layoutBtn) {
        editorLayout = layoutBtn.dataset.libraryLayout === "write" ? "write" : "split";
        renderMainPane();
        return;
      }

      const mobileTabBtn = event.target.closest("[data-library-mobile-tab]");
      if (mobileTabBtn) {
        mobileTab = mobileTabBtn.dataset.libraryMobileTab === "preview" ? "preview" : "write";
        renderMainPane();
        return;
      }

      const imgLayoutBtn = event.target.closest("[data-library-image-layout]");
      if (imgLayoutBtn && draft) {
        const index = Number(imgLayoutBtn.dataset.libraryImageLayout);
        const layout = imgLayoutBtn.dataset.layout === "compact" ? "compact" : "wide";
        draft.content = updateInlineImageAt(draft.content, index, { layout });
        const textarea = els.libraryMain?.querySelector("#libraryContentInput");
        if (textarea) textarea.value = draft.content;
        persistDraft();
        refreshLivePreview();
        return;
      }

      const imgRemoveBtn = event.target.closest("[data-library-image-remove]");
      if (imgRemoveBtn && draft) {
        const index = Number(imgRemoveBtn.dataset.libraryImageRemove);
        draft.content = removeInlineImageAt(draft.content, index);
        const textarea = els.libraryMain?.querySelector("#libraryContentInput");
        if (textarea) textarea.value = draft.content;
        persistDraft();
        refreshLivePreview();
        return;
      }

      const lightboxBtn = event.target.closest("[data-library-lightbox-src]");
      if (lightboxBtn) {
        openLightbox(lightboxBtn.dataset.libraryLightboxSrc, lightboxBtn.dataset.libraryLightboxCaption || "");
      }
    });

    els.libraryMain?.addEventListener("input", (event) => {
      const captionInput = event.target.closest("[data-library-image-caption]");
      if (!captionInput || !draft) return;
      const index = Number(captionInput.dataset.libraryImageCaption);
      draft.content = updateInlineImageAt(draft.content, index, { caption: captionInput.value });
      const textarea = els.libraryMain?.querySelector("#libraryContentInput");
      if (textarea) textarea.value = draft.content;
      persistDraft();
      const previewBody = els.libraryMain?.querySelector("#libraryPreviewBody");
      if (previewBody) previewBody.innerHTML = renderLibraryArticleHtml(draft.content);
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
  };
}
