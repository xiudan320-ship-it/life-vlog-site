import { escapeHtml } from "./ui-formatters.js";

export const LIBRARY_CATEGORIES = ["全部", "小说", "随笔", "读书笔记", "摘录"];
export const DEFAULT_LIBRARY_CATEGORY = "随笔";

const INLINE_IMAGE_PATTERN = /!\[([^\]]*)\]\(([^)\s]+)\)/g;
const MARKDOWN_HEADING_LINE = /^(#{1,3})\s+(.+)$/;
const PLAIN_CHAPTER_LINE = /^(?:第[零一二三四五六七八九十百千万0-9]+[章回节卷部篇](?:[\s：:·\-—]+.+)?|Chapter\s+\d+(?:[\s：:·\-—]+.+)?)$/i;

function matchChapterLine(line = "") {
  const trimmed = String(line || "").trim();
  if (!trimmed) return null;
  const headingMatch = trimmed.match(MARKDOWN_HEADING_LINE);
  if (headingMatch) {
    return { title: headingMatch[2].trim(), level: headingMatch[1].length };
  }
  if (PLAIN_CHAPTER_LINE.test(trimmed)) {
    return { title: trimmed, level: 2 };
  }
  return null;
}

export function extractLibraryChapters(content = "") {
  const text = normalizeLineEndings(content);
  const lines = text.split("\n");
  const chapters = [];
  let offset = 0;

  for (const line of lines) {
    const matched = matchChapterLine(line);
    if (matched) {
      chapters.push({
        index: chapters.length,
        title: matched.title,
        level: matched.level,
        offset,
      });
    }
    offset += line.length + 1;
  }
  return chapters;
}

export function buildNextChapterSnippet(content = "") {
  const nextNumber = extractLibraryChapters(content).length + 1;
  return `## 第 ${nextNumber} 章 `;
}

export function normalizeLineEndings(text) {
  return String(text ?? "").replace(/\r\n?/g, "\n");
}

function stripExtension(filename) {
  return String(filename || "")
    .trim()
    .replace(/\.[^.]+$/, "")
    .slice(0, 80);
}

function htmlToPlainMarkdown(rawHtml) {
  let text = String(rawHtml || "");
  const titleMatch = text.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || text.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const extractedTitle = titleMatch
    ? titleMatch[1].replace(/<[^>]+>/g, "").trim()
    : "";

  text = text
    .replace(/<(script|style|noscript)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, "\n# $1\n\n")
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, "\n## $1\n\n")
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, "\n### $1\n\n")
    .replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, "\n> $1\n\n")
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, "\n- $1")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|section|article|header|footer|tr)>/gi, "\n\n")
    .replace(/<hr\s*\/?>/gi, "\n---\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return { title: extractedTitle, content: text };
}

export function parseImportedDocument(filename = "", rawText = "") {
  const safeName = String(filename || "").trim();
  const ext = safeName.split(".").pop()?.toLowerCase() || "";
  const normalized = normalizeLineEndings(rawText);

  if (ext === "html" || ext === "htm") {
    const parsed = htmlToPlainMarkdown(normalized);
    return {
      title: parsed.title || stripExtension(safeName) || "未命名文档",
      content: parsed.content,
      sourceFilename: safeName,
    };
  }

  const lines = normalized.split("\n");
  let title = "";
  let bodyLines = lines;

  const firstNonEmptyIndex = lines.findIndex((line) => line.trim().length > 0);
  if (firstNonEmptyIndex !== -1) {
    const firstLine = lines[firstNonEmptyIndex].trim();
    const headingMatch = firstLine.match(/^#\s+(.+)$/);
    if (headingMatch) {
      title = headingMatch[1].trim().slice(0, 80);
      bodyLines = [
        ...lines.slice(0, firstNonEmptyIndex),
        ...lines.slice(firstNonEmptyIndex + 1),
      ];
    }
  }

  return {
    title: title || stripExtension(safeName) || "未命名文档",
    content: bodyLines.join("\n").replace(/^\n+/, "").trimEnd(),
    sourceFilename: safeName,
  };
}

export function parseImageMeta(altText = "") {
  const raw = String(altText || "").trim();
  const pipeIndex = raw.lastIndexOf("|");
  if (pipeIndex !== -1) {
    const maybeLayout = raw.slice(pipeIndex + 1).trim().toLowerCase();
    if (maybeLayout === "compact" || maybeLayout === "wide") {
      return {
        caption: raw.slice(0, pipeIndex).trim(),
        layout: maybeLayout,
      };
    }
  }
  return { caption: raw, layout: "wide" };
}

export function formatImageToken({ url, caption = "", layout = "wide" }) {
  const cleanCaption = String(caption || "").replace(/[\[\]|]/g, " ").trim();
  const safeLayout = layout === "compact" ? "compact" : "wide";
  const alt = cleanCaption ? `${cleanCaption}|${safeLayout}` : `|${safeLayout}`;
  return `![${alt}](${url})`;
}

export function extractInlineImages(content = "") {
  const text = normalizeLineEndings(content);
  const results = [];
  let index = 0;
  for (const match of text.matchAll(INLINE_IMAGE_PATTERN)) {
    const { caption, layout } = parseImageMeta(match[1]);
    results.push({
      index,
      match: match[0],
      caption,
      layout,
      url: match[2],
      start: match.index,
      end: match.index + match[0].length,
    });
    index += 1;
  }
  return results;
}

export function updateInlineImageAt(content = "", targetIndex, updates = {}) {
  const images = extractInlineImages(content);
  const target = images[targetIndex];
  if (!target) return normalizeLineEndings(content);
  const text = normalizeLineEndings(content);
  const replacement = formatImageToken({
    url: target.url,
    caption: updates.caption !== undefined ? updates.caption : target.caption,
    layout: updates.layout !== undefined ? updates.layout : target.layout,
  });
  return text.slice(0, target.start) + replacement + text.slice(target.end);
}

export function removeInlineImageAt(content = "", targetIndex) {
  const images = extractInlineImages(content);
  const target = images[targetIndex];
  if (!target) return normalizeLineEndings(content);
  const text = normalizeLineEndings(content);
  const next = (text.slice(0, target.start) + text.slice(target.end))
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return next;
}

export function insertTextAtCursor(content = "", start = 0, end = start, snippet = "", { block = false } = {}) {
  const text = normalizeLineEndings(content);
  const safeStart = Math.max(0, Math.min(text.length, Number(start) || 0));
  const safeEnd = Math.max(safeStart, Math.min(text.length, Number(end) || safeStart));
  const before = text.slice(0, safeStart);
  const after = text.slice(safeEnd);

  let prefix = "";
  let suffix = "";
  if (block) {
    if (before.length > 0 && !before.endsWith("\n\n")) {
      prefix = before.endsWith("\n") ? "\n" : "\n\n";
    }
    if (after.length > 0 && !after.startsWith("\n\n")) {
      suffix = after.startsWith("\n") ? "\n" : "\n\n";
    }
  }
  const inserted = `${prefix}${snippet}${suffix}`;
  return {
    content: `${before}${inserted}${after}`,
    cursor: safeStart + inserted.length,
  };
}

export function isSafeImageUrl(url = "") {
  const value = String(url || "").trim();
  if (!value) return false;
  if (value.startsWith("/") || value.startsWith("https://") || value.startsWith("http://") || value.startsWith("blob:")) {
    return true;
  }
  return /^data:image\/(png|jpeg|jpg|webp|gif|avif);base64,/i.test(value);
}

function renderInlineFormatting(rawLine) {
  let html = escapeHtml(rawLine);
  html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  return html;
}

function renderFigureMarkup({ url, caption, layout }, resolveUrl) {
  const resolved = typeof resolveUrl === "function" ? resolveUrl(url) : url;
  if (!isSafeImageUrl(resolved)) return "";
  const safeSrc = escapeHtml(resolved);
  const safeAlt = escapeHtml(caption || "文章插图");
  const layoutClass = layout === "compact" ? "library-figure-compact" : "library-figure-wide";
  const captionHtml = caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : "";
  return `<figure class="library-figure ${layoutClass}">
    <button class="library-figure-trigger" type="button" data-library-lightbox-src="${safeSrc}" data-library-lightbox-caption="${escapeHtml(caption || "")}" aria-label="放大查看图片${caption ? `：${safeAlt}` : ""}">
      <img src="${safeSrc}" alt="${safeAlt}" loading="lazy" decoding="async" />
    </button>
    ${captionHtml}
  </figure>`;
}

export function renderLibraryArticleHtml(content = "", { resolveUrl } = {}) {
  const text = normalizeLineEndings(content).trim();
  if (!text) {
    return '<p class="library-empty-paragraph">正文还是空的，可以直接粘贴文字或点击「在光标处插入图片」开始写作。</p>';
  }

  // Isolate standalone image tokens and chapter lines onto their own blocks for harmonious display.
  const isolatedLines = text
    .split("\n")
    .map((line) => (matchChapterLine(line) ? `\n\n${line.trim()}\n\n` : line))
    .join("\n");
  const expanded = isolatedLines.replace(INLINE_IMAGE_PATTERN, (full) => `\n\n${full}\n\n`);
  const blocks = expanded
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  const htmlParts = [];
  let chapterIndex = 0;

  for (const block of blocks) {
    const singleImageMatch = block.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
    if (singleImageMatch) {
      const { caption, layout } = parseImageMeta(singleImageMatch[1]);
      const figureHtml = renderFigureMarkup({ url: singleImageMatch[2], caption, layout }, resolveUrl);
      if (figureHtml) htmlParts.push(figureHtml);
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(block)) {
      htmlParts.push('<hr class="library-rule" />');
      continue;
    }

    const chapterMatch = !block.includes("\n") ? matchChapterLine(block) : null;
    if (chapterMatch) {
      const level = Math.min(4, chapterMatch.level + 1);
      const idAttr = `id="library-chapter-${chapterIndex}" data-library-chapter-id="${chapterIndex}"`;
      htmlParts.push(
        `<h${level} ${idAttr} class="library-heading library-heading-${level} library-chapter-heading">${renderInlineFormatting(chapterMatch.title)}</h${level}>`,
      );
      chapterIndex += 1;
      continue;
    }

    const lines = block.split("\n");
    if (lines.every((line) => /^\s*>\s?/.test(line))) {
      const quoteBody = lines
        .map((line) => renderInlineFormatting(line.replace(/^\s*>\s?/, "")))
        .join("<br />");
      htmlParts.push(`<blockquote class="library-quote">${quoteBody}</blockquote>`);
      continue;
    }

    if (lines.every((line) => /^\s*[-*•]\s+/.test(line))) {
      const listItems = lines
        .map((line) => `<li>${renderInlineFormatting(line.replace(/^\s*[-*•]\s+/, ""))}</li>`)
        .join("");
      htmlParts.push(`<ul class="library-list">${listItems}</ul>`);
      continue;
    }

    const paragraphHtml = lines.map((line) => renderInlineFormatting(line)).join("<br />");
    htmlParts.push(`<p class="library-paragraph">${paragraphHtml}</p>`);
  }

  return htmlParts.join("\n");
}

export function countLibraryWords(content = "") {
  const plain = normalizeLineEndings(content)
    .replace(INLINE_IMAGE_PATTERN, " ")
    .replace(/[#>*`~_-]/g, " ")
    .trim();
  if (!plain) return 0;
  const cjkCount = (plain.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g) || []).length;
  const latinWords = (plain.replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g, " ").match(/[A-Za-z0-9]+/g) || []).length;
  return cjkCount + latinWords;
}

export function estimateReadMinutes(wordCount = 0) {
  if (!wordCount) return 1;
  return Math.max(1, Math.ceil(wordCount / 400));
}

export function buildLibraryExcerpt(content = "", maxLength = 64) {
  const plain = normalizeLineEndings(content)
    .replace(INLINE_IMAGE_PATTERN, " ")
    .replace(/^\s{0,3}(?:#{1,6}|>|[-*•])\s*/gm, "")
    .replace(/[*`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!plain) return "暂无正文内容";
  return plain.length > maxLength ? `${plain.slice(0, maxLength)}…` : plain;
}

export function filterLibraryDocuments(documents = [], { query = "", category = "全部" } = {}) {
  const keyword = String(query || "").trim().toLowerCase();
  const targetCategory = String(category || "全部").trim();

  return [...documents]
    .filter((doc) => {
      if (targetCategory && targetCategory !== "全部" && (doc.category || DEFAULT_LIBRARY_CATEGORY) !== targetCategory) {
        return false;
      }
      if (!keyword) return true;
      const haystack = `${doc.title || ""}\n${doc.category || ""}\n${doc.content || ""}`.toLowerCase();
      return haystack.includes(keyword);
    })
    .sort((a, b) => {
      const pinDiff = Number(Boolean(b.is_pinned)) - Number(Boolean(a.is_pinned));
      if (pinDiff !== 0) return pinDiff;
      return new Date(b.updated_at || b.created_at || 0).getTime() - new Date(a.updated_at || a.created_at || 0).getTime();
    });
}

export function buildMarkdownExport(doc = {}) {
  const title = String(doc.title || "未命名文章").trim();
  const body = normalizeLineEndings(doc.content || "").trim();
  return `# ${title}\n\n${body}\n`;
}

export function getLibraryCoverImage(doc = {}) {
  const list = Array.isArray(doc?.images) ? doc.images : [];
  const cover = list.find((item) => item?.role === "cover" && isSafeImageUrl(item?.url));
  return cover ? { url: String(cover.url).trim(), path: String(cover.path || "").trim() } : null;
}

export function normalizeStoredImages(images = [], content = "") {
  const list = Array.isArray(images) ? images : [];
  const usedUrls = new Set(extractInlineImages(content).map((item) => item.url));
  const deduped = [];
  const seen = new Set();
  for (const item of list) {
    const url = String(item?.url || "").trim();
    const path = String(item?.path || "").trim();
    const isCover = item?.role === "cover";
    if (!url || (!isCover && !usedUrls.has(url))) continue;
    const dedupeKey = isCover ? `cover:${url}` : url;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    deduped.push(isCover ? { url, path, role: "cover" } : { url, path });
  }
  return deduped;
}
