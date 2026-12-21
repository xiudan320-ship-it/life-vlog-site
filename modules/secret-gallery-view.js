import {
  DEFAULT_SECRET_PHOTO_TAG,
  FAVORITE_SECRET_PHOTO_TAG,
  normalizeSecretImages,
  normalizeSecretPhotoTags,
} from "./secret-domain.js";
import { getClipboardImageUrl } from "./media-metadata.js";
import { escapeHtml } from "./ui-formatters.js";
import { renderListIcon } from "./list-icons.js";

export function buildSecretFolderListMarkup({ folders = [], activeFolderId = "", defaultFolderId = "" }) {
  const folderIcon = (folder) => {
    if (folder.isFavorites) return renderListIcon("heart", "secret-folder-svg");
    if (folder.isAll) return `<svg class="secret-folder-svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="3" width="7" height="7" rx="1.8"/><rect x="14" y="3" width="7" height="7" rx="1.8"/><rect x="3" y="14" width="7" height="7" rx="1.8"/><rect x="14" y="14" width="7" height="7" rx="1.8"/></svg>`;
    return `<svg class="secret-folder-svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 6.5A2.5 2.5 0 0 1 5.5 4h4.1c.7 0 1.4.3 1.8.9l1.1 1.4c.3.4.8.7 1.3.7h4.7A2.5 2.5 0 0 1 21 9.5v8A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5Z"/></svg>`;
  };
  return folders.map((folder) => `
    <button class="${activeFolderId === folder.id ? "active" : ""} ${!folder.virtual && defaultFolderId === folder.id ? "is-default" : ""} ${folder.isFavorites ? "is-favorites" : ""} ${folder.isAll ? "is-all" : ""}" type="button" data-secret-folder="${escapeHtml(folder.id)}" title="${folder.virtual ? (folder.isFavorites ? "查看所有已收藏照片" : "查看全部相册") : "右键可设为秘藏默认入口或删除文件夹"}">
      <span class="secret-folder-icon" aria-hidden="true">${folderIcon(folder)}</span>
      <span class="secret-folder-copy"><strong>${escapeHtml(folder.name)}</strong>${!folder.virtual && defaultFolderId === folder.id ? `<small>默认入口</small>` : ""}</span>
      <em class="secret-folder-count">${folder.count}</em>
    </button>
  `).join("");
}

export function buildSecretFolderOptions(folders = []) {
  return `<option value="">不放入文件夹</option>${folders
    .map((folder) => `<option value="${escapeHtml(folder.id)}">${escapeHtml(folder.name)}</option>`)
    .join("")}`;
}

export function buildSecretCategoryOptions(tags = []) {
  return tags
    .filter((tag) => tag !== "全部")
    .map((tag) => `<option value="${escapeHtml(tag)}"></option>`)
    .join("");
}

export function buildSecretFilterMarkup(tagCounts = [], activeFilter = "全部") {
  return tagCounts.map(({ tag, count = 0 }) => `
    <button class="${tag === activeFilter ? "active" : ""}" type="button" data-secret-filter="${escapeHtml(tag)}" aria-pressed="${tag === activeFilter}">
      <span>${escapeHtml(tag === FAVORITE_SECRET_PHOTO_TAG ? "已收藏" : tag)}</span><small>${count}</small>
    </button>
  `).join("");
}

export function buildSecretFavoritesMarkup(entries = []) {
  const albumCount = new Set(entries.map(({ item }) => item.id)).size;
  return `
    <section class="secret-favorites-view">
      <header class="secret-collection-header">
        <div>
          <h3>已收藏</h3>
          <p>${entries.length ? `${entries.length} 张照片 · 来自 ${albumCount} 个相册` : "点开照片后点心收藏，会自动归集到这里"}</p>
        </div>
      </header>
      ${entries.length
        ? `<div class="secret-album-grid secret-favorites-grid">
            ${entries.map(({ item, image }, index) => `
              <button class="secret-album-photo" type="button" data-secret-favorite-photo="${index}">
                <img class="secret-progressive-image" src="${escapeHtml(image.thumbnail_url || image.image_url)}" data-full-src="${escapeHtml(image.image_url)}" alt="${escapeHtml(item.title || "收藏照片")}" loading="lazy" decoding="async" />
                <small class="secret-photo-tag">${escapeHtml(item.title || "未命名相册")}</small>
                <strong class="secret-photo-favorite">${renderListIcon("heart")}</strong>
              </button>
            `).join("")}
          </div>`
        : `<div class="empty">收藏后，照片会自动出现在这里。</div>`}
    </section>
  `;
}

export function bindSecretFavoritesActions(container, entries, onOpen) {
  container.querySelectorAll("[data-secret-favorite-photo]").forEach((button) => {
    button.addEventListener("click", () => {
      const entry = entries[Number(button.dataset.secretFavoritePhoto)];
      if (entry) onOpen(entry, button);
    });
  });
}

export function bindSecretFilterActions(container, onSelect) {
  container.querySelectorAll("[data-secret-filter]").forEach((button) => {
    button.addEventListener("click", () => onSelect(button.dataset.secretFilter || "全部"));
  });
}

export function buildSecretCollectionMarkup({
  activeFolderName = "全部相册",
  activeFolder = null,
  visible = [],
  getLinkedTitle = () => "",
}) {
  const albumCards = visible.map((item, index) => {
    const images = normalizeSecretImages(item.images);
    const cover = item.coverImage || images[0]?.image_url || "";
    const isPinned = Boolean(item.isPinned);
    const linkedTitle = getLinkedTitle(item.linkedPhotoId);
    return `
      <article class="secret-card" data-secret-album-card="${escapeHtml(item.id)}">
        <button class="secret-card-more" type="button" data-secret-album-more="${escapeHtml(item.id)}" aria-label="${escapeHtml(item.title || "未命名相册")}：更多" aria-haspopup="menu" aria-expanded="false" aria-controls="secretAlbumMenu">•••</button>
        ${isPinned ? `<span class="secret-card-pinned">置顶</span>` : ""}
        <button class="secret-cover" type="button" data-secret-index="${index}">
          <span class="secret-cover-mosaic secret-cover-mosaic-1">
            ${cover
              ? `<img src="${escapeHtml(cover)}" alt="${escapeHtml(item.title || item.category || "相册封面")}" loading="lazy" decoding="async" />`
              : `<i aria-hidden="true">暂无封面</i>`}
          </span>
          <span class="secret-cover-count">${images.length} 张</span>
        </button>
        <div class="secret-card-copy">
          <div><h3>${escapeHtml(item.title || "未命名相册")}</h3></div>
          ${item.note ? `<p>${escapeHtml(item.note)}</p>` : ""}
          ${linkedTitle ? `<small>关联：${escapeHtml(linkedTitle)}</small>` : ""}
          <div class="secret-card-sort">
            <button type="button" data-secret-album-move="${escapeHtml(item.id)}:-1" aria-label="向前移动相册" title="向前移动" ${index === 0 ? "disabled" : ""}>↑</button>
            <button type="button" data-secret-album-move="${escapeHtml(item.id)}:1" aria-label="向后移动相册" title="向后移动" ${index === visible.length - 1 ? "disabled" : ""}>↓</button>
          </div>
        </div>
      </article>
    `;
  }).join("");
  const photoCount = visible.reduce((total, item) => total + normalizeSecretImages(item.images).length, 0);
  return `
    <header class="secret-collection-header">
      <div>
        <h3>${escapeHtml(activeFolderName)}</h3>
        <p>${visible.length ? `${visible.length} 个相册 · ${photoCount} 张图片` : "这里还没有相册"}</p>
      </div>
      <div class="secret-collection-actions">
        ${activeFolder ? `<button type="button" data-secret-folder-rename>重命名</button><button class="danger" type="button" data-secret-folder-delete>删除文件夹</button>` : ""}
        <button class="primary" type="button" data-secret-create-album>+ 新建相册</button>
      </div>
    </header>
    ${visible.length
      ? `<div class="secret-album-wall">${albumCards}</div>`
      : `<button class="secret-empty-collection" type="button" data-secret-create-album><span>${renderListIcon("plus")}</span><strong>建立第一本相册</strong><small>照片会保存在私人秘藏中</small></button>`}
  `;
}

export function bindSecretCollectionActions({
  container,
  items = [],
  onCreate,
  onRename,
  onDelete,
  onContextMenu,
  onOpen,
  onMove,
}) {
  container.querySelectorAll("[data-secret-create-album]").forEach((button) => {
    button.addEventListener("click", onCreate);
  });
  container.querySelector("[data-secret-folder-rename]")?.addEventListener("click", onRename);
  container.querySelector("[data-secret-folder-delete]")?.addEventListener("click", onDelete);
  container.querySelectorAll("[data-secret-index]").forEach((button) => {
    let longPressTimer = null;
    let longPressTriggered = false;
    let pointerStart = null;
    const item = items[Number(button.dataset.secretIndex)];
    const clearLongPress = () => {
      if (longPressTimer) window.clearTimeout(longPressTimer);
      longPressTimer = null;
      pointerStart = null;
    };
    button.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      clearLongPress();
      longPressTriggered = false;
      pointerStart = { x: event.clientX, y: event.clientY };
      longPressTimer = window.setTimeout(() => {
        longPressTimer = null;
        longPressTriggered = true;
        if (navigator.vibrate) navigator.vibrate(24);
        const rect = button.getBoundingClientRect();
        onContextMenu(item, rect.left, rect.bottom, button);
      }, 480);
    });
    button.addEventListener("pointerup", clearLongPress);
    button.addEventListener("pointermove", (event) => {
      if (pointerStart && Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 10) clearLongPress();
    });
    button.addEventListener("pointercancel", clearLongPress);
    button.addEventListener("pointerleave", clearLongPress);
    button.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      onContextMenu(item, event.clientX, event.clientY, button);
    });
    button.addEventListener("click", () => {
      if (longPressTriggered) {
        longPressTriggered = false;
        return;
      }
      onOpen(item);
    });
  });
  container.querySelectorAll("[data-secret-album-move]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      const [id, direction] = String(button.dataset.secretAlbumMove || "").split(":");
      onMove(id, Number(direction) || 0, items);
    });
  });
  container.querySelectorAll("[data-secret-album-more]").forEach((button) => {
    button.addEventListener("click", () => {
      const item = items.find((entry) => entry.id === button.dataset.secretAlbumMore);
      const rect = button.getBoundingClientRect();
      onContextMenu(item, rect.left, rect.bottom, button);
    });
  });
}

export function buildSecretAlbumMarkup({
  item,
  images = [],
  displayEntries = [],
  linkedTitle = "",
  selectionMode = false,
  mobileToolsExpanded = false,
  selectedIndexes = new Set(),
  appendExpanded = false,
  albumEditing = false,
  activeFilter = "全部",
  photoSortDescending = true,
  photoSortMode = "time",
  tagCounts = [],
  knownTags = [],
  selectedTags = [],
  folders = [],
  moveTargets = [],
  mobile = false,
}) {
  const validSelectedIndexes = [...selectedIndexes].filter((index) => index >= 0 && index < images.length);
  const selectedCount = validSelectedIndexes.length;
  const singleSelectedIndex = selectedCount === 1 ? validSelectedIndexes[0] : -1;
  const singleSelectedDisplayPosition = displayEntries.findIndex(({ index }) => index === singleSelectedIndex);
  const moveTargetOptions = moveTargets
    .map((entry) => `<option value="${escapeHtml(entry.id)}">${escapeHtml(entry.title || entry.category || "未命名相册")}</option>`)
    .join("");
  return `
    <section class="secret-album-view ${selectionMode ? "selection-active" : ""} ${selectionMode && mobileToolsExpanded ? "tools-expanded" : ""}">
      <header class="secret-album-head">
        <button class="secret-back-button" type="button" data-secret-back aria-label="返回相册列表">←</button>
        <div class="secret-album-heading-copy">
          <div class="secret-album-title-row"><h3>${escapeHtml(item.title || "未命名相册")}</h3></div>
          <small>${images.length} 张图片${linkedTitle ? ` · 关联 ${escapeHtml(linkedTitle)}` : ""}</small>
          ${item.note ? `<p>${escapeHtml(item.note)}</p>` : ""}
        </div>
        <div class="secret-album-actions">
          <button class="primary" type="button" data-secret-toggle-append aria-label="${appendExpanded ? "收起添加相片" : "添加相片"}">${appendExpanded ? "收起" : "+ 添加相片"}</button>
          <button type="button" data-secret-album-more="${escapeHtml(item.id)}" aria-label="相册更多操作" aria-haspopup="menu" aria-expanded="false" aria-controls="secretAlbumMenu">•••</button>
        </div>
      </header>
      ${selectionMode ? `<div class="secret-album-toolbar ${mobileToolsExpanded ? "tools-expanded" : ""}">
        <div class="secret-toolbar-primary">
          ${selectionMode
            ? `<div class="secret-inspector-heading"><strong>已选 ${selectedCount} 张</strong></div><div class="secret-selection-primary-actions"><button type="button" data-secret-select-mode>取消选择</button><button type="button" data-secret-select-all>${displayEntries.length && displayEntries.every(({ index }) => selectedIndexes.has(index)) ? "取消全选" : "全选"}</button>${selectedCount ? `<button class="delete-secret danger" type="button" data-secret-delete-selected>删除</button>` : ""}</div>`
            : `<button type="button" data-secret-select-mode>选择图片</button>`}
        </div>
        ${selectionMode && selectedCount ? `
          <div class="secret-quick-move-actions">
            <button type="button" data-secret-move="-1" title="${photoSortMode !== "manual" ? "切换为手动排序后可前移" : "前移图片"}" ${photoSortMode === "manual" && singleSelectedDisplayPosition > 0 ? "" : "disabled"}>前移</button>
            <button type="button" data-secret-move="1" title="${photoSortMode !== "manual" ? "切换为手动排序后可后移" : "后移图片"}" ${photoSortMode === "manual" && singleSelectedDisplayPosition >= 0 && singleSelectedDisplayPosition < displayEntries.length - 1 ? "" : "disabled"}>后移</button>
          </div>
          <button class="secret-tools-toggle" type="button" data-secret-tools-toggle>${mobileToolsExpanded ? "收起工具" : `编辑工具 · 已选 ${selectedCount}`}</button>
          <div class="secret-selection-actions">
            <button type="button" data-secret-set-cover ${singleSelectedIndex >= 0 ? "" : "disabled"}>设为封面</button>
            <div class="secret-photo-move-editor">
              <select data-secret-move-album-select aria-label="目标相册" ${selectedCount && moveTargetOptions ? "" : "disabled"}><option value="">移动到其它相册</option>${moveTargetOptions}</select>
              <button type="button" data-secret-move-album ${selectedCount && moveTargetOptions ? "" : "disabled"}>移动</button>
            </div>
            <div class="secret-photo-tag-editor">
              <span class="secret-editor-label">为选中照片添加标签</span>
              <input data-secret-photo-tag-input aria-label="选中图片的标签" maxlength="32" list="secretCategoryList" placeholder="${DEFAULT_SECRET_PHOTO_TAG}" />
              <button type="button" data-secret-apply-photo-tag ${selectedCount ? "" : "disabled"}>保存标签</button>
              ${selectedTags.length ? `<div class="secret-selected-tags">${selectedTags.map((tag) => `<button type="button" data-secret-remove-selected-tag="${escapeHtml(tag)}" title="从选中照片移除">${escapeHtml(tag)} <b>×</b></button>`).join("")}</div>` : ""}
              <div class="secret-photo-tag-picks">${knownTags.map((tag) => `<button type="button" data-secret-pick-photo-tag="${escapeHtml(tag)}">${escapeHtml(tag)}</button>`).join("")}</div>
            </div>
          </div>
        ` : ""}
      </div>` : ""}
      <div class="secret-album-content">
        ${albumEditing ? `
          <form class="secret-album-edit" data-secret-edit-form>
            <input data-secret-edit-title aria-label="相册名" maxlength="80" value="${escapeHtml(item.title || "")}" placeholder="相册名" />
            <select data-secret-edit-folder aria-label="所属文件夹"><option value="" ${item.folderId ? "" : "selected"}>不放入文件夹</option>${folders.map((folder) => `<option value="${escapeHtml(folder.id)}" ${item.folderId === folder.id ? "selected" : ""}>${escapeHtml(folder.name)}</option>`).join("")}</select>
            <textarea data-secret-edit-note aria-label="相册备注" rows="2" placeholder="备注">${escapeHtml(item.note || "")}</textarea>
            <div><button class="primary" type="submit">保存相册</button><button type="button" data-secret-edit-cancel>取消</button><button class="danger" type="button" data-secret-delete-current>删除相册</button></div>
            ${moveTargetOptions ? `<div class="secret-album-merge"><span><strong>移动整个相册</strong><small>全部图片将并入目标相册，完成后删除当前空相册。</small></span><select data-secret-merge-target aria-label="合并目标相册"><option value="">选择目标相册</option>${moveTargetOptions}</select><button class="danger" type="button" data-secret-merge-album>移动并合并</button></div>` : ""}
          </form>
        ` : ""}
        ${appendExpanded ? `
          <form class="secret-append-panel" data-secret-append-form>
            <textarea data-secret-append-links aria-label="追加图片链接" rows="3" placeholder="粘贴图片链接，每行一个"></textarea>
            <label class="secret-append-files"><span>选择图片</span><input data-secret-append-files type="file" accept="image/*" multiple /></label>
            <div class="secret-append-actions"><button class="primary" type="submit">添加到相册</button>${linkedTitle ? `<button type="button" data-secret-open-linked>打开关联日记</button>` : ""}</div>
          </form>
        ` : linkedTitle ? `<button class="secret-linked-button" type="button" data-secret-open-linked>打开关联日记</button>` : ""}
        <button class="secret-back-top" type="button" data-secret-back-top aria-label="回到秘藏相册顶部">↑</button>
        <div class="secret-filters" role="group" aria-label="图片标签筛选">${buildSecretFilterMarkup(tagCounts, activeFilter)}</div>
        <div class="secret-photo-filter-row">
          ${!selectionMode ? `<button type="button" data-secret-select-mode>选择图片</button>` : ""}
          <label class="secret-sort-setting"><span>照片排序</span><select data-secret-photo-sort aria-label="照片排序">
            <option value="time-desc" ${photoSortMode === "time" && photoSortDescending ? "selected" : ""}>添加时间 · 新到旧</option>
            <option value="time-asc" ${photoSortMode === "time" && !photoSortDescending ? "selected" : ""}>添加时间 · 旧到新</option>
            <option value="number" ${photoSortMode === "number" ? "selected" : ""}>数字编号 · 自然顺序</option>
            <option value="manual" ${photoSortMode === "manual" ? "selected" : ""}>手动排序</option>
          </select></label>
          ${photoSortMode === "manual" ? `<small>选择一张图片后前移或后移</small>` : photoSortMode === "time" && images.some((image) => !image.uploadedAt) ? `<small>未记录添加时间的图片排在最早，同时间保留原顺序</small>` : ""}
          ${selectionMode && !["全部", DEFAULT_SECRET_PHOTO_TAG, FAVORITE_SECRET_PHOTO_TAG].includes(activeFilter) ? `<button class="secret-delete-tag" type="button" data-secret-delete-tag>删除当前标签</button>` : ""}
        </div>
        <div class="secret-album-grid">
          ${displayEntries.map(({ image, index }) => {
            const customTags = normalizeSecretPhotoTags(image).filter((tag) => tag !== DEFAULT_SECRET_PHOTO_TAG);
            return `
            <button class="secret-album-photo ${selectionMode ? "selectable" : ""} ${selectedIndexes.has(index) ? "selected" : ""} ${Number(image.width) && Number(image.height) && Number(image.height) / Number(image.width) > 1.65 ? "is-long" : ""}" type="button" data-secret-photo="${index}" ${selectionMode ? `aria-pressed="${selectedIndexes.has(index)}"` : ""}>
              <img class="secret-progressive-image" src="${escapeHtml(mobile ? (image.thumbnail_url || image.image_url) : image.image_url)}" data-full-src="${escapeHtml(image.image_url)}" alt="${escapeHtml(item.title || item.category || "秘藏图片")} ${index + 1}" loading="lazy" decoding="async" />
              ${customTags.length ? `<small class="secret-photo-tag">${escapeHtml(customTags.slice(0, 2).join(" · "))}</small>` : ""}
              ${image.favorite ? `<strong class="secret-photo-favorite">${renderListIcon("heart")}</strong>` : ""}
              ${selectionMode ? `<span class="secret-photo-check">${selectedIndexes.has(index) ? "✓" : ""}</span>` : ""}
            </button>
          `;
          }).join("") || `<div class="empty">这个标签下还没有照片。</div>`}
        </div>
      </div>
    </section>
  `;
}

export function bindSecretAlbumActions({
  container,
  selectionMode = false,
  selectedIndexes = new Set(),
  handlers,
}) {
  container.querySelectorAll("[data-secret-back]").forEach((button) => button.addEventListener("click", handlers.back));
  container.querySelector("[data-secret-toggle-append]")?.addEventListener("click", handlers.toggleAppend);
  container.querySelector("[data-secret-merge-album]")?.addEventListener("click", () => {
    handlers.merge(container.querySelector("[data-secret-merge-target]")?.value || "");
  });
  container.querySelector("[data-secret-album-more]")?.addEventListener("click", (event) => handlers.more(event.currentTarget));
  container.querySelector("[data-secret-edit-cancel]")?.addEventListener("click", handlers.cancelEdit);
  container.querySelector("[data-secret-edit-form]")?.addEventListener("submit", handlers.saveEdit);
  container.querySelector("[data-secret-append-form]")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    handlers.append({
      files: Array.from(form.querySelector("[data-secret-append-files]")?.files || []),
      linksText: form.querySelector("[data-secret-append-links]")?.value || "",
      form,
    });
  });
  container.querySelector("[data-secret-append-files]")?.addEventListener("click", (event) => {
    event.currentTarget.value = "";
  });
  container.querySelector("[data-secret-append-files]")?.addEventListener("change", (event) => {
    const files = Array.from(event.currentTarget.files || []);
    if (files.length) handlers.append({ files, form: event.currentTarget.closest("[data-secret-append-form]") });
  });
  container.querySelector("[data-secret-append-form]")?.addEventListener("paste", (event) => {
    const form = event.currentTarget;
    const files = handlers.getClipboardFiles(event);
    if (files.length) {
      event.preventDefault();
      handlers.append({ files, form });
      return;
    }
    const pastedUrl = getClipboardImageUrl(event.clipboardData);
    if (!pastedUrl) return;
    event.preventDefault();
    handlers.append({ linksText: pastedUrl, form });
  });
  container.querySelector("[data-secret-open-linked]")?.addEventListener("click", handlers.openLinked);
  container.querySelector("[data-secret-delete-current]")?.addEventListener("click", handlers.deleteCurrent);
  container.querySelector("[data-secret-photo-sort]")?.addEventListener("change", (event) => handlers.setSort(event.currentTarget));
  container.querySelector("[data-secret-delete-tag]")?.addEventListener("click", handlers.deleteTag);
  container.querySelector("[data-secret-select-mode]")?.addEventListener("click", handlers.toggleSelection);
  container.querySelector("[data-secret-tools-toggle]")?.addEventListener("click", handlers.toggleTools);
  container.querySelector("[data-secret-select-all]")?.addEventListener("click", handlers.toggleSelectAll);
  container.querySelector("[data-secret-delete-selected]")?.addEventListener("click", handlers.deleteSelected);
  container.querySelector("[data-secret-set-cover]")?.addEventListener("click", handlers.setCover);
  container.querySelector("[data-secret-move-album]")?.addEventListener("click", async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await handlers.moveToAlbum(container.querySelector("[data-secret-move-album-select]")?.value || "");
    } finally {
      if (button.isConnected) button.disabled = false;
    }
  });
  container.querySelector("[data-secret-apply-photo-tag]")?.addEventListener("click", () => {
    handlers.applyTag(container.querySelector("[data-secret-photo-tag-input]")?.value || "");
  });
  container.querySelectorAll("[data-secret-pick-photo-tag]").forEach((button) => {
    button.addEventListener("click", () => handlers.applyTag(button.dataset.secretPickPhotoTag || DEFAULT_SECRET_PHOTO_TAG));
  });
  container.querySelectorAll("[data-secret-remove-selected-tag]").forEach((button) => {
    button.addEventListener("click", () => handlers.removeTag(button.dataset.secretRemoveSelectedTag || ""));
  });
  container.querySelector("[data-secret-back-top]")?.addEventListener("click", handlers.backTop);
  container.querySelectorAll("[data-secret-move]").forEach((button) => {
    button.addEventListener("click", () => handlers.moveSelected(Number(button.dataset.secretMove) || 0, button));
  });
  container.querySelectorAll("[data-secret-photo]").forEach((button) => {
    let timer = null;
    let start = null;
    let triggered = false;
    const index = Number(button.dataset.secretPhoto) || 0;
    const clearLongPress = () => {
      if (timer) window.clearTimeout(timer);
      timer = null;
      start = null;
    };
    button.addEventListener("pointerdown", (event) => {
      if (selectionMode || (event.pointerType === "mouse" && event.button !== 0)) return;
      clearLongPress();
      triggered = false;
      start = { id: event.pointerId, x: event.clientX, y: event.clientY };
      timer = window.setTimeout(() => {
        triggered = true;
        timer = null;
        start = null;
        if (navigator.vibrate) navigator.vibrate(18);
        handlers.enterSelection(index);
      }, 450);
    });
    button.addEventListener("pointermove", (event) => {
      if (start?.id === event.pointerId && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) clearLongPress();
    });
    button.addEventListener("pointerup", clearLongPress);
    button.addEventListener("pointercancel", clearLongPress);
    button.addEventListener("pointerleave", clearLongPress);
    button.addEventListener("dragstart", (event) => event.preventDefault());
    button.addEventListener("contextmenu", (event) => {
      if (selectionMode || triggered) event.preventDefault();
    });
    button.addEventListener("click", () => {
      if (triggered) {
        triggered = false;
        return;
      }
      handlers.selectPhoto(index, button, selectedIndexes.has(index));
    });
  });
}
