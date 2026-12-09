import {
  LIBRARY_CATEGORIES,
  DEFAULT_LIBRARY_CATEGORY,
  buildLibraryExcerpt,
  countLibraryWords,
  estimateReadMinutes,
  extractInlineImages,
  extractLibraryChapters,
  isSafeImageUrl,
} from "./library-domain.js";
import { escapeHtml, formatCommentTime } from "./ui-formatters.js";

export function buildLibraryCategoryChipsMarkup(activeCategory = "全部") {
  return LIBRARY_CATEGORIES.map((category) => {
    const isActive = category === activeCategory;
    return `<button class="library-chip${isActive ? " is-active" : ""}" type="button" data-library-category="${escapeHtml(category)}" aria-pressed="${isActive ? "true" : "false"}">${escapeHtml(category)}</button>`;
  }).join("");
}

export function buildLibraryChapterItemsMarkup(chapters = [], activeChapterIndex = -1) {
  if (!chapters.length) {
    return `<p class="library-chapter-empty">还没有章节。正文里写「第一章 标题」或点「+ 新建章节」会自动生成目录。</p>`;
  }
  return chapters
    .map((chapter) => {
      const isActive = chapter.index === activeChapterIndex;
      return `<button class="library-chapter-item${isActive ? " is-active" : ""}" type="button" data-library-jump-chapter="${chapter.index}" aria-current="${isActive ? "location" : "false"}">
        <span class="library-chapter-num">${chapter.index + 1}</span>
        <span class="library-chapter-title">${escapeHtml(chapter.title)}</span>
      </button>`;
    })
    .join("");
}

export function buildLibraryShelfMarkup({ documents = [], activeId = "", activeChapterIndex = -1 }) {
  if (!documents.length) {
    return `<div class="library-shelf-empty">
      <strong>书架还是空的</strong>
      <p>点击「新建文章」直接粘贴文字，或上传本地 .md / .txt 文档。</p>
    </div>`;
  }

  return documents
    .map((doc) => {
      const isActive = doc.id === activeId;
      const wordCount = countLibraryWords(doc.content);
      const imgCount = extractInlineImages(doc.content).length;
      const chapters = extractLibraryChapters(doc.content);
      const category = doc.category || DEFAULT_LIBRARY_CATEGORY;
      const excerpt = buildLibraryExcerpt(doc.content, 58);
      const timeLabel = formatCommentTime(doc.updated_at || doc.created_at);
      const showChapters = isActive && (category === "小说" || chapters.length > 0);
      const chapterTreeHtml = showChapters
        ? `<div class="library-shelf-chapters" aria-label="章节目录">
            <div class="library-shelf-chapters-head">
              <span>章节目录（${chapters.length} 章）</span>
              <button class="library-chapter-add-link" type="button" data-library-action="add-chapter">+ 新建章节</button>
            </div>
            <div class="library-chapter-list">${buildLibraryChapterItemsMarkup(chapters, activeChapterIndex)}</div>
          </div>`
        : "";
      return `<div class="library-doc-group">
        <button class="library-doc-card${isActive ? " is-active" : ""}" type="button" data-library-doc-id="${escapeHtml(doc.id)}" aria-current="${isActive ? "true" : "false"}">
          <span class="library-doc-card-head">
            <strong>${escapeHtml(doc.title || "未命名文章")}</strong>
            ${doc.is_pinned ? '<em class="library-pin-badge">置顶</em>' : ""}
          </span>
          <span class="library-doc-card-excerpt">${escapeHtml(excerpt)}</span>
          <span class="library-doc-card-meta">
            <i class="library-tag">${escapeHtml(category)}</i>
            <span>${wordCount.toLocaleString("zh-CN")} 字 · ${escapeHtml(timeLabel)}${chapters.length ? ` · ${chapters.length} 章` : ""}${imgCount ? ` · 含 ${imgCount} 图` : ""}</span>
          </span>
        </button>
        ${chapterTreeHtml}
      </div>`;
    })
    .join("");
}

export function buildLibraryReaderMarkup({
  doc,
  readingHtml,
  chapters = [],
  activeChapterIndex = -1,
  mobileTocOpen = false,
}) {
  if (!doc) {
    return `<div class="library-reader-empty">
      <h3>欢迎来到个人图书馆</h3>
      <p>这里只有你自己能看到。可以直接粘贴整理好的文字或小说章节，也可以上传 .md / .txt / .html 文档，并在任意段落间插入配图。</p>
      <div class="library-reader-empty-actions">
        <button class="library-btn library-btn-primary" type="button" data-library-action="new">+ 新建文章</button>
        <button class="library-btn" type="button" data-library-action="upload">上传文档</button>
      </div>
    </div>`;
  }

  const wordCount = countLibraryWords(doc.content);
  const readMinutes = estimateReadMinutes(wordCount);
  const category = doc.category || DEFAULT_LIBRARY_CATEGORY;
  const timeLabel = formatCommentTime(doc.updated_at || doc.created_at);
  const mobileTocHtml =
    chapters.length && mobileTocOpen
      ? `<nav class="library-mobile-toc" aria-label="章节目录">
          <div class="library-shelf-chapters-head">
            <span>章节目录（${chapters.length} 章）</span>
            <button class="library-chapter-add-link" type="button" data-library-action="toggle-mobile-toc">收起</button>
          </div>
          <div class="library-chapter-list">${buildLibraryChapterItemsMarkup(chapters, activeChapterIndex)}</div>
        </nav>`
      : "";

  return `<div class="library-reader-toolbar">
      <div class="library-reader-meta">
        <button class="library-btn library-mobile-back" type="button" data-library-action="back-shelf">← 书架</button>
        ${chapters.length ? `<button class="library-btn library-mobile-toc-btn" type="button" data-library-action="toggle-mobile-toc">目录 (${chapters.length})</button>` : ""}
        <span class="library-tag is-accent">${escapeHtml(category)}</span>
        <span class="library-meta-text">更新于 ${escapeHtml(timeLabel)} · ${wordCount.toLocaleString("zh-CN")} 字 · 约 ${readMinutes} 分钟阅读</span>
      </div>
      <div class="library-reader-actions">
        ${category === "小说" ? '<button class="library-btn library-btn-accent-soft" type="button" data-library-action="add-chapter">+ 新建章节</button>' : ""}
        <button class="library-btn" type="button" data-library-action="toggle-pin">${doc.is_pinned ? "取消置顶" : "置顶"}</button>
        <button class="library-btn" type="button" data-library-action="export">导出 .md</button>
        <button class="library-btn library-btn-primary" type="button" data-library-action="edit">编辑文章</button>
        <button class="library-btn library-btn-danger" type="button" data-library-action="delete">删除</button>
      </div>
    </div>
    ${mobileTocHtml}
    <article class="library-article">
      <h1 class="library-article-title">${escapeHtml(doc.title || "未命名文章")}</h1>
      <div class="library-article-body">${readingHtml}</div>
    </article>`;
}

export function buildLibraryInlineImagesMarkup(inlineImages = []) {
  if (!inlineImages.length) {
    return `<p class="library-images-empty">还没有插图。在正文点好光标位置后点击「在光标处插入图片」，或直接 Ctrl+V 粘贴剪贴板图片。</p>`;
  }

  return inlineImages
    .map((img) => {
      const safeSrc = isSafeImageUrl(img.url) ? escapeHtml(img.url) : "";
      return `<div class="library-image-item" data-library-image-index="${img.index}">
        <div class="library-image-thumb">
          ${safeSrc ? `<img src="${safeSrc}" alt="${escapeHtml(img.caption || `插图 ${img.index + 1}`)}" loading="lazy" />` : ""}
        </div>
        <div class="library-image-controls">
          <input
            class="library-image-caption-input"
            type="text"
            value="${escapeHtml(img.caption)}"
            placeholder="添加图注（可选，将居中显示在图片下方）"
            data-library-image-caption="${img.index}"
            maxlength="80"
          />
          <div class="library-image-mode-row">
            <button class="library-mini-btn${img.layout === "wide" ? " is-active" : ""}" type="button" data-library-image-layout="${img.index}" data-layout="wide">标准宽图</button>
            <button class="library-mini-btn${img.layout === "compact" ? " is-active" : ""}" type="button" data-library-image-layout="${img.index}" data-layout="compact">适中居中</button>
            <button class="library-mini-btn is-danger" type="button" data-library-image-remove="${img.index}">移除</button>
          </div>
        </div>
      </div>`;
    })
    .join("");
}

export function buildLibraryEditorMarkup({
  draft,
  previewHtml,
  inlineImages = [],
  chapters = [],
  activeChapterIndex = -1,
  editorLayout = "split",
  mobileTab = "write",
  isSaving = false,
  isUploadingImage = false,
}) {
  const categoryOptions = LIBRARY_CATEGORIES.filter((item) => item !== "全部")
    .map((item) => `<option value="${escapeHtml(item)}"${(draft.category || DEFAULT_LIBRARY_CATEGORY) === item ? " selected" : ""}>${escapeHtml(item)}</option>`)
    .join("");
  const showChapterRail = (draft.category || DEFAULT_LIBRARY_CATEGORY) === "小说" || chapters.length > 0;

  return `<div class="library-editor-shell is-layout-${escapeHtml(editorLayout)} is-mobile-${escapeHtml(mobileTab)}${showChapterRail ? " has-chapter-rail" : ""}">
    <div class="library-editor-topbar">
      <div class="library-editor-topbar-left">
        <button class="library-btn" type="button" data-library-action="cancel-edit">← 返回阅读</button>
        <span class="library-editor-hint">仅自己可见 · 自动暂存草稿</span>
      </div>
      <div class="library-editor-topbar-right">
        <button class="library-btn" type="button" data-library-action="import-into-editor">导入文档</button>
        <button class="library-btn library-btn-primary" type="button" data-library-action="save" ${isSaving ? "disabled" : ""}>${isSaving ? "保存中…" : "保存文章"}</button>
      </div>
    </div>

    <div class="library-editor-toolbar">
      <div class="library-editor-tools">
        <button class="library-btn library-btn-accent-soft" type="button" data-library-action="insert-image" ${isUploadingImage ? "disabled" : ""}>${isUploadingImage ? "上传图片中…" : "在光标处插入图片"}</button>
        <button class="library-btn${(draft.category || "") === "小说" ? " library-btn-accent-soft" : ""}" type="button" data-library-action="add-chapter">+ 新建章节</button>
        <button class="library-btn" type="button" data-library-format="heading">小标题</button>
        <button class="library-btn" type="button" data-library-format="quote">引用</button>
        <button class="library-btn" type="button" data-library-format="rule">分割线</button>
        <span class="library-editor-paste-tip">支持直接粘贴大段文字、小说章节或剪贴板图片（Ctrl+V）</span>
      </div>
      <div class="library-editor-view-switch">
        <button class="library-mini-btn${editorLayout === "split" ? " is-active" : ""}" type="button" data-library-layout="split">分栏预览</button>
        <button class="library-mini-btn${editorLayout === "write" ? " is-active" : ""}" type="button" data-library-layout="write">纯编辑</button>
      </div>
      <div class="library-mobile-editor-tabs">
        <button class="library-mini-btn${mobileTab === "write" ? " is-active" : ""}" type="button" data-library-mobile-tab="write">编辑正文</button>
        <button class="library-mini-btn${mobileTab === "preview" ? " is-active" : ""}" type="button" data-library-mobile-tab="preview">排版预览</button>
      </div>
    </div>

    <div class="library-editor-workspace">
      <aside class="library-editor-chapters-rail" id="libraryEditorChaptersRail" aria-label="章节目录"${showChapterRail ? "" : " hidden"}>
        <div class="library-shelf-chapters-head">
          <span>章节目录（<strong id="libraryEditorChapterCount">${chapters.length}</strong> 章）</span>
          <button class="library-chapter-add-link" type="button" data-library-action="add-chapter">+ 新章</button>
        </div>
        <div class="library-chapter-list" id="libraryEditorChaptersList">
          ${buildLibraryChapterItemsMarkup(chapters, activeChapterIndex)}
        </div>
      </aside>
      <div class="library-editor-split">
      <div class="library-editor-write-pane">
        <div class="library-editor-meta-row">
          <input
            class="library-title-input"
            id="libraryTitleInput"
            type="text"
            value="${escapeHtml(draft.title || "")}"
            placeholder="输入文章或章节标题…"
            maxlength="80"
          />
          <select class="library-category-select" id="libraryCategorySelect" aria-label="文章分类">
            ${categoryOptions}
          </select>
        </div>

        <textarea
          class="library-content-textarea"
          id="libraryContentInput"
          placeholder="直接把文字粘贴到这里即可开始写作…&#10;&#10;需要配图时，把光标停在段落之间，点上方「在光标处插入图片」或直接 Ctrl+V 粘贴图片。"
        >${escapeHtml(draft.content || "")}</textarea>

        <section class="library-images-panel" aria-label="文中插图管理">
          <header class="library-images-panel-head">
            <strong>文中插图管理（<span id="libraryImageCount">${inlineImages.length}</span> 张）</strong>
            <span>修改图注或宽度模式会自动同步正文</span>
          </header>
          <div class="library-images-list" id="libraryImagesList">
            ${buildLibraryInlineImagesMarkup(inlineImages)}
          </div>
        </section>
      </div>

      <div class="library-editor-preview-pane">
        <div class="library-preview-kicker">实时排版预览</div>
        <article class="library-article library-article-preview">
          <h1 class="library-article-title" id="libraryPreviewTitle">${escapeHtml(draft.title || "未命名文章")}</h1>
          <div class="library-article-body" id="libraryPreviewBody">${previewHtml}</div>
        </article>
      </div>
    </div>
    </div>
  </div>`;
}
