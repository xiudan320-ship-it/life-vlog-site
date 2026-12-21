import { createMoodEntryOverlayView } from "./mood-entry-overlay-view.js";

const overlayStylesReady = Promise.all([
  import("../styles/mood-diary.css"),
  import("../styles/mood-entry-overlay.css"),
]).catch(() => undefined);

function normalizeEntry(entry, { normalizeDiaryDate, normalizeMood, normalizeMoodTags }) {
  const diaryDate = normalizeDiaryDate(entry?.diary_date);
  const mood = normalizeMood(entry?.mood);
  if (!entry?.id || !entry?.user_id || !diaryDate || !mood) return null;
  return { ...entry, id: String(entry.id), user_id: String(entry.user_id), diary_date: diaryDate, mood, content: String(entry.content || ""), tags: normalizeMoodTags(entry.tags) };
}

function codePointLength(value) {
  return [...String(value ?? "")].length;
}

function normalizeTagDraft(values, normalizeMoodTags) {
  const source = values.flatMap((value) => String(value ?? "").split(/[,，]/u));
  const tags = normalizeMoodTags(source, { maxTags: 100, maxLength: 1000 });
  return { tags, tooMany: tags.length > 8, tooLong: source.some((value) => codePointLength(String(value).trim().replace(/^#+/u, "").trim()) > 20) };
}

export function createMoodEntryOverlayController({
  elements,
  domain,
  repository,
  getSession = () => null,
  getFamilyMembers = () => [],
  getAuthorName,
  getAuthorAvatar,
  showToast = () => {},
  confirmAction = async () => false,
  onMutation = () => {},
  getTodayKey = () => "",
  onReturnHome = () => {},
  windowTarget = globalThis.window,
  view: injectedView,
} = {}) {
  const { MOOD_TYPES, MOOD_META, getMoodAsset, normalizeDiaryDate, normalizeMood, normalizeMoodTags, sortMoodDiaries } = domain;
  const state = {
    mode: "closed",
    dateKey: "",
    entries: [],
    participants: [],
    currentUserId: "",
    activeDiary: null,
    selectedMood: null,
    showMoodChoices: false,
    editorDraft: { content: "", tags: [] },
    editorBase: null,
    saving: false,
    deleting: false,
    error: "",
  };
  let bound = false;
  let historyOpen = false;
  let pendingHistoryBacks = 0;
  let returnFocus = null;
  let returnScrollY = 0;

  function render() {
    injectedView?.render?.({ ...state, entries: state.entries.map((entry) => ({ ...entry, tags: [...entry.tags] })), editorDraft: { ...state.editorDraft, tags: [...state.editorDraft.tags] } });
  }

  function ownEntry() {
    return state.entries.find((entry) => entry.user_id === state.currentUserId) || null;
  }

  function selectDiary(userId = "") {
    state.activeDiary = state.entries.find((entry) => entry.user_id === userId)
      || ownEntry()
      || state.entries[0]
      || null;
  }

  function focusStart() {
    const target = state.mode === "picker"
      ? elements.moodPickerOrbit?.querySelector?.(`[data-mood="${state.selectedMood}"]`) || elements.moodPickerOrbit?.querySelector?.("button")
      : state.mode === "editor" ? elements.moodEditorContent : elements.moodOverlayClose;
    windowTarget?.setTimeout?.(() => {
      try { target?.focus?.({ preventScroll: true }); } catch { target?.focus?.(); }
    }, 0);
  }

  function pushHistory() {
    if (historyOpen || !windowTarget?.history?.pushState) return;
    windowTarget.history.pushState({ ...(windowTarget.history.state || {}), moodEntryOverlay: true }, "", windowTarget.location?.href || "");
    historyOpen = true;
  }

  let closeTimers = [];
  function clearCloseTimers() {
    closeTimers.forEach((id) => windowTarget?.clearTimeout?.(id));
    closeTimers = [];
  }

  async function open({ dateKey, entries = null, preferredUserId = "", participants = null, trigger = null } = {}) {
    await overlayStylesReady;
    if (state.saving || state.deleting) return false;
    clearCloseTimers();
    const normalizedDate = normalizeDiaryDate(dateKey);
    const currentUserId = String(getSession?.()?.user?.id || "").trim();
    if (!normalizedDate || !currentUserId) return false;
    const resolvedParticipants = Array.isArray(participants) ? participants : getFamilyMembers?.() || [];
    const visibleIds = new Set(resolvedParticipants.map((participant) => String(participant.userId || participant.user_id || "")));
    visibleIds.add(currentUserId);
    let rows = entries;
    if (!Array.isArray(rows)) rows = await repository?.listDay?.(normalizedDate);
    if (state.saving || state.deleting) return false;
    state.entries = sortMoodDiaries((rows || []).map((entry) => normalizeEntry(entry, { normalizeDiaryDate, normalizeMood, normalizeMoodTags })).filter((entry) => entry && entry.diary_date === normalizedDate && visibleIds.has(entry.user_id)));
    state.dateKey = normalizedDate;
    state.currentUserId = currentUserId;
    state.participants = resolvedParticipants.map((participant, index) => ({
      ...participant,
      userId: String(participant.userId || participant.user_id || ""),
      shape: participant.shape || (index === 0 ? "square" : "circle"),
    })).filter((participant) => participant.userId);
    const targetUserId = String(preferredUserId || currentUserId);
    const targetEntry = state.entries.find((entry) => entry.user_id === targetUserId);
    if (!targetEntry && targetUserId !== currentUserId) return false;
    returnFocus = trigger || elements.moodOverlay?.ownerDocument?.activeElement || null;
    returnScrollY = Number(windowTarget?.scrollY || 0);
    state.error = "";
    state.selectedMood = null;
    state.showMoodChoices = false;
    state.editorDraft = { content: "", tags: [] };
    state.editorBase = null;
    if (targetEntry) {
      state.activeDiary = targetEntry;
      state.mode = "detail";
    } else {
      state.activeDiary = null;
      state.mode = "picker";
    }
    pushHistory();
    render();
    focusStart();
    return true;
  }

  function beginEditor(current) {
    state.activeDiary = current;
    state.selectedMood = current.mood;
    state.showMoodChoices = false;
    state.editorDraft = { content: current.content, tags: [...current.tags] };
    state.editorBase = { mood: current.mood, content: current.content, tags: [...current.tags] };
    state.error = "";
    state.mode = "editor";
    injectedView.clearTagInput();
    render();
    focusStart();
  }

  function readDraft() {
    const live = injectedView?.readDraft?.() || { content: "", tagInput: "" };
    const normalized = normalizeTagDraft([...state.editorDraft.tags, live.tagInput], normalizeMoodTags);
    return { content: live.content, ...normalized };
  }

  function isDirty(draft) {
    return state.editorBase.mood !== state.selectedMood || state.editorBase.content !== draft.content || JSON.stringify(state.editorBase.tags) !== JSON.stringify(draft.tags);
  }

  async function confirmLeave() {
    if (state.mode !== "editor") return true;
    const draft = readDraft();
    if (!isDirty(draft)) return true;
    return Boolean(await confirmAction({ eyebrow: "尚未保存", title: "放弃这次编辑？", message: "已经填写的内容不会被保存。", confirmLabel: "放弃编辑", cancelLabel: "继续编辑", danger: true }));
  }

  function finishClose({ fromPopstate = false, returnHome = false } = {}) {
    state.mode = "closed";
    state.activeDiary = null;
    state.selectedMood = null;
    state.showMoodChoices = false;
    state.editorBase = null;
    state.error = "";
    render();
    const target = returnFocus;
    const scrollY = returnScrollY;
    returnFocus = null;
    if (returnHome && historyOpen) {
      const { moodEntryOverlay, ...historyState } = windowTarget.history.state || {};
      windowTarget.history.replaceState?.(historyState, "", windowTarget.location?.href || "");
      historyOpen = false;
    } else if (!fromPopstate && historyOpen) {
      historyOpen = false;
      pendingHistoryBacks += 1;
      windowTarget?.history?.back?.();
    } else historyOpen = false;
    if (returnHome) return;
    clearCloseTimers();
    const restoreScroll = () => { if (state.mode === "closed") windowTarget?.scrollTo?.({ top: scrollY, left: 0, behavior: "instant" }); };
    closeTimers = [
      windowTarget?.setTimeout?.(restoreScroll, 0),
      windowTarget?.setTimeout?.(restoreScroll, 100),
      windowTarget?.setTimeout?.(() => {
        if (state.mode !== "closed") return;
        restoreScroll();
        try { target?.focus?.({ preventScroll: true }); } catch { target?.focus?.(); }
      }, 300),
    ].filter(Boolean);
  }

  async function close({ fromPopstate = false } = {}) {
    if (state.mode === "closed") return true;
    if (state.saving || state.deleting) {
      if (fromPopstate) { historyOpen = false; pushHistory(); }
      return false;
    }
    if (!(await confirmLeave())) {
      if (fromPopstate) { historyOpen = false; pushHistory(); }
      return false;
    }
    finishClose({ fromPopstate });
    return true;
  }

  function replaceEntry(entry) {
    const normalized = normalizeEntry(entry, { normalizeDiaryDate, normalizeMood, normalizeMoodTags });
    if (!normalized) throw new Error("心情日记响应无效");
    state.entries = [normalized, ...state.entries.filter((item) => item.id !== normalized.id && item.user_id !== normalized.user_id)];
    state.activeDiary = normalized;
    return normalized;
  }

  async function save() {
    if (state.mode !== "editor" || state.saving) return;
    const draft = readDraft();
    state.editorDraft.content = draft.content;
    state.error = "";
    if (!MOOD_TYPES.includes(state.selectedMood)) state.error = "请先选择一种心情。";
    else if (codePointLength(draft.content) > 5000) state.error = "心情内容最多 5000 个字符。";
    else if (draft.tooLong) state.error = "每个标签最多 20 个字符。";
    else if (draft.tooMany) state.error = "最多添加 8 个标签。";
    if (state.error) { render(); return; }
    await persistMood({ mood: state.selectedMood, content: draft.content, tags: draft.tags }, ownEntry());
  }

  async function persistMood(payload, previous = null) {
    state.saving = true;
    state.error = "";
    state.showMoodChoices = false;
    render();
    try {
      const canonical = previous?.id
        ? await repository.update(previous.id, payload)
        : await repository.upsert({ diary_date: state.dateKey, ...payload });
      replaceEntry(canonical);
      state.saving = false;
      state.editorBase = null;
      state.mode = "detail";
      render();
      showToast("心情已保存", { kind: "success" });
      const returnHome = state.dateKey === getTodayKey();
      try {
        const mutation = Promise.resolve(onMutation({ type: "save", entry: { ...state.activeDiary, tags: [...state.activeDiary.tags] }, dateKey: state.dateKey }));
        if (returnHome) {
          finishClose({ returnHome: true });
          await onReturnHome();
        } else focusStart();
        const mutationResult = await mutation;
        if (mutationResult === false) throw new Error("本月汇总同步失败，可稍后重试");
      } catch {
        showToast("已保存，但本月汇总同步失败，可稍后重试", { kind: "warning" });
      }
    } catch (error) {
      state.saving = false;
      state.error = `保存失败：${error?.message || "请重试"}`;
      render();
      if (state.mode === "picker") focusStart();
      else elements.moodEditorSave?.focus();
    }
  }

  async function remove(id) {
    const entry = state.entries.find((item) => item.id === id);
    if (!entry || entry.user_id !== state.currentUserId || state.deleting) return;
    if (!(await confirmAction({ eyebrow: "删除心情日记", title: "确定删除这篇日记？", message: "删除后无法恢复。", confirmLabel: "删除", cancelLabel: "取消", danger: true }))) return;
    state.deleting = true;
    try {
      await repository.remove(id);
      state.entries = state.entries.filter((item) => item.id !== id);
      state.deleting = false;
      showToast("心情日记已删除", { kind: "success" });
      try {
        const mutationResult = await onMutation({ type: "delete", entry, dateKey: state.dateKey });
        if (mutationResult === false) throw new Error("本月汇总同步失败，可稍后重试");
      } catch {
        showToast("已删除，但本月汇总同步失败，可稍后重试", { kind: "warning" });
      }
      finishClose();
    } catch (error) {
      state.deleting = false;
      state.error = `删除失败：${error?.message || "请重试"}`;
      render();
    }
  }

  async function dispatch(action) {
    if (state.saving || state.deleting) return;
    switch (action?.type) {
      case "pick": {
        const mood = normalizeMood(action.mood);
        if (state.mode !== "picker" || !mood || ownEntry()) break;
        state.selectedMood = mood;
        await persistMood({ mood, content: "", tags: [] });
        break;
      }
      case "change-mood": {
        state.showMoodChoices = !state.showMoodChoices;
        state.editorDraft.content = injectedView.readDraft().content;
        render();
        (state.showMoodChoices ? elements.moodEditorChoices?.querySelector?.("button") : elements.moodEditorSelected?.querySelector?.("button"))?.focus?.();
        break;
      }
      case "choose-mood": {
        state.selectedMood = normalizeMood(action.mood) || state.selectedMood;
        state.showMoodChoices = false;
        state.editorDraft.content = injectedView.readDraft().content;
        render();
        elements.moodEditorSelected?.querySelector?.("button")?.focus?.();
        break;
      }
      case "edit": { const entry = state.entries.find((item) => item.id === action.id); if (entry?.user_id === state.currentUserId) beginEditor(entry); break; }
      case "record": {
        if (state.mode !== "detail" || ownEntry()) break;
        state.selectedMood = null;
        state.error = "";
        state.mode = "picker";
        render();
        focusStart();
        break;
      }
      case "detail-user": selectDiary(action.userId); render(); break;
      case "add-tag": { const live = injectedView.readDraft(); state.editorDraft.content = live.content; const next = normalizeTagDraft([...state.editorDraft.tags, action.value], normalizeMoodTags); if (next.tooLong) state.error = "每个标签最多 20 个字符。"; else if (next.tooMany) state.error = "最多添加 8 个标签。"; else { state.editorDraft.tags = next.tags; state.error = ""; injectedView.clearTagInput(); } render(); break; }
      case "remove-tag": state.editorDraft.content = injectedView.readDraft().content; state.editorDraft.tags = state.editorDraft.tags.filter((value) => value !== action.tag); render(); break;
      case "save": await save(); break;
      case "delete": await remove(action.id); break;
      case "cancel-editor": if (state.mode === "editor" && await confirmLeave()) { state.mode = "detail"; state.editorBase = null; state.error = ""; render(); focusStart(); } break;
      case "close": await close(); break;
      default: break;
    }
  }

  function bind() {
    if (bound) return;
    bound = true;
    injectedView?.bind?.();
    windowTarget?.addEventListener?.("popstate", () => {
      if (pendingHistoryBacks) { pendingHistoryBacks -= 1; return; }
      if (historyOpen) void close({ fromPopstate: true });
    });
  }

  const view = injectedView || createMoodEntryOverlayView({ elements, moodMeta: MOOD_META, moodTypes: MOOD_TYPES, getMoodAsset, getAuthorName, getAuthorAvatar, onAction: (action) => { void dispatch(action); } });
  injectedView = view;
  bind();
  render();

  return Object.freeze({ open, close, dispatch, getState: () => state });
}
