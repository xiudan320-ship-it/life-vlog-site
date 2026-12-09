import test from "node:test";
import assert from "node:assert/strict";
import {
  buildLibraryExcerpt,
  buildMarkdownExport,
  buildNextChapterSnippet,
  countLibraryWords,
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
} from "../modules/library-domain.js";

test("parseImportedDocument extracts heading from markdown and cleans HTML", () => {
  const md = parseImportedDocument("notes.md", "# 秋日京都\n\n第一段文字\n\n第二段文字");
  assert.equal(md.title, "秋日京都");
  assert.equal(md.content, "第一段文字\n\n第二段文字");

  const txt = parseImportedDocument("随笔草稿.txt", "直接粘贴的一段话\r\n第二行");
  assert.equal(txt.title, "随笔草稿");
  assert.equal(txt.content, "直接粘贴的一段话\n第二行");

  const html = parseImportedDocument("chapter.html", "<title>第一章</title><script>alert(1)</script><p>窗外下着雨。</p><p>猫睡在桌边。</p>");
  assert.equal(html.title, "第一章");
  assert.doesNotMatch(html.content, /alert/);
  assert.match(html.content, /窗外下着雨。/);
  assert.match(html.content, /猫睡在桌边。/);
});

test("inline image insertion, update, removal, and harmonious rendering", () => {
  const token = formatImageToken({ url: "https://example.com/cat.webp", caption: "窗台黑猫", layout: "wide" });
  const inserted = insertTextAtCursor("第一段\n\n第二段", 3, 3, token, { block: true });
  assert.match(inserted.content, /第一段\n\n!\[窗台黑猫\|wide\]\(https:\/\/example\.com\/cat\.webp\)\n\n第二段/);

  const images = extractInlineImages(inserted.content);
  assert.equal(images.length, 1);
  assert.equal(images[0].caption, "窗台黑猫");
  assert.equal(images[0].layout, "wide");

  const updated = updateInlineImageAt(inserted.content, 0, { caption: "午后绿意", layout: "compact" });
  assert.match(updated, /!\[午后绿意\|compact\]\(https:\/\/example\.com\/cat\.webp\)/);

  const html = renderLibraryArticleHtml(`${updated}\n\n> 一段引用\n\n<script>bad()</script>`);
  assert.match(html, /class="library-figure library-figure-compact"/);
  assert.match(html, /<figcaption>午后绿意<\/figcaption>/);
  assert.match(html, /class="library-quote"/);
  assert.doesNotMatch(html, /<script>/);

  const removed = removeInlineImageAt(updated, 0);
  assert.equal(extractInlineImages(removed).length, 0);
  assert.equal(removed, "第一段\n\n第二段");
});

test("word count, excerpt, filtering, stored image pruning, and markdown export", () => {
  const content = "清晨散步 123\n\n![图注|wide](https://example.com/a.webp)\n\n第二段";
  assert.equal(countLibraryWords(content), 8);
  assert.equal(buildLibraryExcerpt(content), "清晨散步 123 第二段");

  const stored = normalizeStoredImages(
    [
      { url: "https://example.com/a.webp", path: "r2:u1/library/a.webp" },
      { url: "https://example.com/unused.webp", path: "r2:u1/library/unused.webp" },
    ],
    content,
  );
  assert.deepEqual(stored, [{ url: "https://example.com/a.webp", path: "r2:u1/library/a.webp" }]);

  const docs = [
    { id: "1", title: "普通随笔", category: "随笔", content: "咖啡", is_pinned: false, updated_at: "2026-09-10T00:00:00Z" },
    { id: "2", title: "置顶小说", category: "小说", content: "京都咖啡馆", is_pinned: true, updated_at: "2026-09-01T00:00:00Z" },
  ];
  const filtered = filterLibraryDocuments(docs, { query: "咖啡", category: "全部" });
  assert.deepEqual(filtered.map((d) => d.id), ["2", "1"]);
  assert.equal(filterLibraryDocuments(docs, { category: "小说" }).length, 1);

  assert.equal(buildMarkdownExport({ title: "测试", content: "正文" }), "# 测试\n\n正文\n");
});

test("extractLibraryChapters recognizes plain-text and markdown novel chapters with anchors", () => {
  const novel = "第一章 初遇雨夜\n\n清晨从哲学之道往南走。\n\n## 第二章 归途\n\n午后沿着鸭川折返。";
  const chapters = extractLibraryChapters(novel);
  assert.equal(chapters.length, 2);
  assert.equal(chapters[0].title, "第一章 初遇雨夜");
  assert.equal(chapters[1].title, "第二章 归途");
  assert.equal(buildNextChapterSnippet(novel), "## 第 3 章 ");

  const html = renderLibraryArticleHtml(novel);
  assert.match(html, /id="library-chapter-0"[^>]*>第一章 初遇雨夜<\/h3>/);
  assert.match(html, /id="library-chapter-1"[^>]*>第二章 归途<\/h3>/);
});
