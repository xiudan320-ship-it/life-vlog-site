import {
  buildLibraryExcerpt,
  countLibraryWords,
  extractInlineImages,
  extractLibraryChapters,
  isSafeImageUrl,
} from "./library-domain.js";
import { escapeHtml, formatCommentTime } from "./ui-formatters.js";

const PAPER_LABELS = {
  sage: "护眼绿",
  paper: "暖纸白",
  night: "夜间",
};

export function buildLibraryChapterItemsMarkup(chapters = [], activeChapterIndex = -1) {
  if (!chapters.length) {
    return `<p class="library-chapter-empty">正文里单独一行写「第一章 …」会自动生成目录。</p>`;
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

export function buildLibraryTocSheetRowsMarkup(chapters = [], activeChapterIndex = -1) {
  if (!chapters.length) {
    return `<p class="library-chapter-empty" style="padding:24px 0;text-align:center;">还没有识别到章节，可在正文里写「第一章 标题」或点右上角「+ 新章」。</p>`;
  }
  return chapters
    .map((chapter) => {
      const isActive = chapter.index === activeChapterIndex;
      return `<button class="library-toc-row${isActive ? " is-active" : ""}" type="button" data-library-jump-chapter="${chapter.index}">
        <span>${escapeHtml(chapter.title)}</span>
        <small>第 ${chapter.index + 1} 章</small>
      </button>`;
    })
    .join("");
}

function getBookCoverBadge(doc = {}) {
  const filename = String(doc.source_filename || "").toLowerCase();
  if (filename.endsWith(".md") || filename.endsWith(".markdown")) return { label: "MD", tone: "green" };
  if (filename.endsWith(".html") || filename.endsWith(".htm")) return { label: "HTML", tone: "green" };
  return { label: "TXT", tone: "amber" };
}

function buildBookCoverMarkup(doc, { large = false } = {}) {
  const { label, tone } = getBookCoverBadge(doc);
  return `<span class="library-book-cover${large ? " is-large" : ""} is-tone-${tone}" aria-hidden="true">
    <span class="library-book-ribbon">${label}</span>
    <span class="library-book-lines"><i></i><i></i><i></i></span>
  </span>`;
}

export function buildLibraryShelfMarkup({ documents = [], activeId = "", activeChapterIndex = -1 }) {
  if (!documents.length) {
    return `<div class="library-shelf-empty">
      <strong>书架还是空的</strong>
      <p>点右上角「+ 新建小说」直接粘贴文字，或点「导入文档」上传本地 .md / .txt。</p>
    </div>`;
  }

  const featured = documents.find((doc) => doc.id === activeId) || documents[0];
  const others = documents.filter((doc) => doc.id !== featured.id);
  const featuredChapters = extractLibraryChapters(featured.content);
  const featuredTime = formatCommentTime(featured.updated_at || featured.created_at);
  const featuredWords = countLibraryWords(featured.content);

  const featuredChapterTree = `<div class="library-shelf-chapters" aria-label="章节目录">
    <div class="library-shelf-chapters-head">
      <span>目录（${featuredChapters.length} 章）</span>
      <button class="library-chapter-add-link" type="button" data-library-action="add-chapter">+ 新章</button>
    </div>
    <div class="library-chapter-list">${buildLibraryChapterItemsMarkup(featuredChapters, activeChapterIndex)}</div>
  </div>`;

  const featuredHtml = `<section class="library-shelf-section library-shelf-reading">
    <h3 class="library-shelf-heading">阅读中</h3>
    <div class="library-doc-group">
      <div class="library-hero-book library-doc-card is-active" data-library-doc-id="${escapeHtml(featured.id)}" role="button" tabindex="0" aria-current="true">
        ${buildBookCoverMarkup(featured, { large: true })}
        <div class="library-hero-book-info">
          <div class="library-hero-book-top">
            <strong class="library-hero-book-title">${escapeHtml(featured.title || "未命名小说")}</strong>
            <span class="library-hero-book-meta">${escapeHtml(featuredTime)} · ${featuredWords.toLocaleString("zh-CN")} 字${featuredChapters.length ? ` · ${featuredChapters.length} 章` : ""}</span>
          </div>
          <div class="library-hero-book-actions">
            <span class="library-continue-pill">继续</span>
          </div>
        </div>
      </div>
      ${featuredChapterTree}
    </div>
  </section>`;

  const othersHtml = others.length
    ? `<section class="library-shelf-section library-shelf-recent">
        <h3 class="library-shelf-heading">最近读过</h3>
        <div class="library-recent-list">
          ${others
            .map((doc) => {
              const chapters = extractLibraryChapters(doc.content);
              const timeLabel = formatCommentTime(doc.updated_at || doc.created_at);
              return `<button class="library-recent-row library-doc-card" type="button" data-library-doc-id="${escapeHtml(doc.id)}">
                ${buildBookCoverMarkup(doc, { large: false })}
                <span class="library-recent-info">
                  <strong>${escapeHtml(doc.title || "未命名小说")}</strong>
                  <small>${escapeHtml(timeLabel)}${chapters.length ? ` · ${chapters.length} 章` : ""}</small>
                </span>
                <span class="library-continue-pill is-sm">继续</span>
              </button>`;
            })
            .join("")}
        </div>
      </section>`
    : "";

  return `${featuredHtml}${othersHtml}`;
}

export function buildLibraryReaderMarkup({
  doc,
  readingHtml,
  chapters = [],
  activeChapterIndex = -1,
  paper = "sage",
  fontSize = 19,
  mobileChromeOpen = false,
  tocSheetOpen = false,
  fontBarOpen = false,
  progressPercent = 0,
}) {
  if (!doc) {
    return `<div class="library-reader-empty">
      <h3>个人小说图书馆</h3>
      <p>仅自己可见。新建小说粘贴文字自动随时存档，识别「第一章 …」生成目录，支持段落间无跳动插图。</p>
      <div class="library-reader-empty-actions">
        <button class="library-btn library-btn-primary" type="button" data-library-action="new">+ 新建小说</button>
        <button class="library-btn" type="button" data-library-action="upload">导入文档</button>
      </div>
    </div>`;
  }

  const wordCount = countLibraryWords(doc.content);
  const runningChapter =
    chapters[activeChapterIndex]?.title ||
    chapters[0]?.title ||
    doc.title ||
    "未命名小说";
  const paperLabel = PAPER_LABELS[paper] || PAPER_LABELS.sage;

  return `<div class="library-reader-wrap${mobileChromeOpen ? " is-chrome-open" : ""}" id="libraryReaderWrap" data-paper="${escapeHtml(paper)}" style="--reader-font-size:${fontSize}px">
      <div class="library-reader-desktop-bar">
        <span class="library-running-chapter" id="libraryRunningChapter">${escapeHtml(runningChapter)}</span>
        <div class="library-reader-desktop-tools">
          <button class="library-subtle-btn" type="button" data-library-action="cycle-paper">纸色：${escapeHtml(paperLabel)}</button>
          <button class="library-subtle-btn" type="button" data-library-action="font-dec" aria-label="缩小字号">A-</button>
          <button class="library-subtle-btn" type="button" data-library-action="font-inc" aria-label="放大字号">A+</button>
          ${chapters.length ? `<button class="library-subtle-btn" type="button" data-library-action="open-toc">目录 (${chapters.length})</button>` : ""}
          <button class="library-subtle-btn" type="button" data-library-action="add-chapter">+ 新章</button>
          <button class="library-subtle-btn is-primary" type="button" data-library-action="edit">继续写作</button>
          <button class="library-subtle-btn" type="button" data-library-action="export">导出</button>
          <button class="library-subtle-btn is-danger" type="button" data-library-action="delete">删除</button>
        </div>
      </div>

      <div class="library-reader-scroll" id="libraryReaderScroll">
        <article class="library-article" data-library-tap-surface="reader">
          <h1 class="library-article-title">${escapeHtml(doc.title || "未命名小说")}</h1>
          <div class="library-article-body">${readingHtml}</div>
        </article>
      </div>

      <div class="library-running-foot">
        <span>${wordCount.toLocaleString("zh-CN")} 字</span>
        <span id="libraryProgressText">${progressPercent}%</span>
      </div>

      <div class="library-mobile-overlay-top" aria-label="阅读顶部操作">
        <button class="library-ghost-btn" type="button" data-library-action="back-shelf">← 书架</button>
        <div class="library-head-actions">
          <button class="library-ghost-btn" type="button" data-library-action="toggle-pin">${doc.is_pinned ? "取消置顶" : "置顶"}</button>
          <button class="library-ghost-btn" type="button" data-library-action="export">导出</button>
          <button class="library-ghost-btn library-btn-danger" type="button" data-library-action="delete">删除</button>
        </div>
      </div>

      <div class="library-mobile-overlay-bottom" aria-label="阅读底部控制栏">
        <div class="library-progress-slider-row">
          <button class="library-ghost-btn" type="button" data-library-action="prev-chapter" aria-label="上一章">‹</button>
          <input class="library-progress-slider" id="libraryProgressSlider" type="range" min="0" max="100" value="${progressPercent}" aria-label="阅读进度" />
          <button class="library-ghost-btn" type="button" data-library-action="next-chapter" aria-label="下一章">›</button>
        </div>
        <div class="library-mobile-font-row"${fontBarOpen ? "" : " hidden"}>
          <span style="font-size:13px;color:var(--muted)">字号 ${fontSize}px</span>
          <div class="library-head-actions">
            <button class="library-btn" type="button" data-library-action="font-dec">A-</button>
            <button class="library-btn" type="button" data-library-action="font-inc">A+</button>
          </div>
        </div>
        <div class="library-mobile-dock-grid">
          <button class="library-mobile-dock-btn" type="button" data-library-action="open-toc">
            <span>☰</span><span>目录</span>
          </button>
          <button class="library-mobile-dock-btn" type="button" data-library-action="edit">
            <span>✎</span><span>写作</span>
          </button>
          <button class="library-mobile-dock-btn" type="button" data-library-action="cycle-paper">
            <span>◐</span><span>${escapeHtml(paperLabel)}</span>
          </button>
          <button class="library-mobile-dock-btn" type="button" data-library-action="toggle-font-bar">
            <span>Aa</span><span>字号</span>
          </button>
        </div>
      </div>

      <div class="library-toc-backdrop" id="libraryTocBackdrop"${tocSheetOpen ? "" : " hidden"}>
        <div class="library-toc-sheet" role="dialog" aria-modal="true" aria-label="章节目录">
          <div class="library-toc-sheet-head">
            <button class="library-ghost-btn" type="button" data-library-action="close-toc" aria-label="关闭目录">×</button>
            <strong>目录</strong>
            <button class="library-chapter-add-link" type="button" data-library-action="add-chapter">+ 新章</button>
          </div>
          <div class="library-toc-sheet-list" id="libraryTocSheetList">
            ${buildLibraryTocSheetRowsMarkup(chapters, activeChapterIndex)}
          </div>
        </div>
      </div>
    </div>`;
}

export function buildLibraryInlineImagesMarkup(inlineImages = []) {
  if (!inlineImages.length) {
    return `<p class="library-images-empty">还没有插图。在正文点好光标位置后点「插图」或 Ctrl+V 粘贴图片。</p>`;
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
            placeholder="添加图注（可选）"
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
  autosaveLabel = "已开启自动存档",
  autosaveState = "idle",
}) {
  return `<div class="library-editor-shell is-layout-${escapeHtml(editorLayout)} is-mobile-${escapeHtml(mobileTab)}">
    <div class="library-editor-singlebar">
      <div class="library-editor-bar-left">
        <button class="library-ghost-btn" type="button" data-library-action="finish-edit">← 阅读</button>
        <span class="library-autosave-badge${autosaveState === "saved" ? " is-saved" : autosaveState === "error" ? " is-error" : ""}" id="libraryAutosaveBadge">${escapeHtml(autosaveLabel)}</span>
      </div>
      <div class="library-editor-bar-right">
        <button class="library-btn library-btn-accent-soft" type="button" data-library-action="insert-image" id="libraryInsertImageBtn">插图</button>
        <button class="library-btn library-btn-accent-soft" type="button" data-library-action="add-chapter">+ 新章</button>
        <button class="library-ghost-btn" type="button" data-library-action="import-into-editor">导入</button>
        <div class="library-editor-view-switch">
          <button class="library-mini-btn${editorLayout === "split" ? " is-active" : ""}" type="button" data-library-layout="split">分栏</button>
          <button class="library-mini-btn${editorLayout === "write" ? " is-active" : ""}" type="button" data-library-layout="write">纯写作</button>
        </div>
        <div class="library-mobile-editor-tabs">
          <button class="library-mini-btn${mobileTab === "write" ? " is-active" : ""}" type="button" data-library-mobile-tab="write">写作</button>
          <button class="library-mini-btn${mobileTab === "preview" ? " is-active" : ""}" type="button" data-library-mobile-tab="preview">预览</button>
        </div>
        <button class="library-btn library-btn-primary" type="button" data-library-action="save-now" id="librarySaveNowButton">存档</button>
      </div>
    </div>

    <div class="library-editor-workspace">
      <aside class="library-editor-chapters-rail" id="libraryEditorChaptersRail" aria-label="章节目录">
        <div class="library-shelf-chapters-head">
          <span>目录（<strong id="libraryEditorChapterCount">${chapters.length}</strong> 章）</span>
          <button class="library-chapter-add-link" type="button" data-library-action="add-chapter">+ 新章</button>
        </div>
        <div class="library-chapter-list" id="libraryEditorChaptersList">
          ${buildLibraryChapterItemsMarkup(chapters, activeChapterIndex)}
        </div>
      </aside>
      <div class="library-editor-split">
        <div class="library-editor-write-pane">
          <input
            class="library-title-input"
            id="libraryTitleInput"
            type="text"
            value="${escapeHtml(draft.title || "")}"
            placeholder="输入小说书名…"
            maxlength="80"
          />
          <textarea
            class="library-content-textarea"
            id="libraryContentInput"
            placeholder="直接粘贴小说正文即可，自动随时存档…&#10;&#10;单独一行写「第一章 标题」自动出现在左侧目录；把光标停在段落间点「插图」或直接 Ctrl+V 粘贴图片。"
          >${escapeHtml(draft.content || "")}</textarea>
          <details class="library-images-panel"${inlineImages.length ? " open" : ""}>
            <summary>
              <span>文中插图（<span id="libraryImageCount">${inlineImages.length}</span> 张）</span>
              <span>点击展开/收起</span>
            </summary>
            <div class="library-images-list" id="libraryImagesList">
              ${buildLibraryInlineImagesMarkup(inlineImages)}
            </div>
          </details>
        </div>

        <div class="library-editor-preview-pane">
          <article class="library-article library-article-preview">
            <h1 class="library-article-title" id="libraryPreviewTitle">${escapeHtml(draft.title || "未命名小说")}</h1>
            <div class="library-article-body" id="libraryPreviewBody">${previewHtml}</div>
          </article>
        </div>
      </div>
    </div>
  </div>`;
}
