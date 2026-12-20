import {
  buildSettingsAccountOverviewMarkup,
  buildSettingsToolOrderMarkup,
} from "./account-view.js";

export function createToolDockController({
  elements,
  state,
  preferenceStore,
  constants,
  getSessionDisplayName,
  renderAvatarMarkup,
}) {
  const els = elements;
  const {
    toolDockOrderKey,
    toolDockDefaultOrder,
    toolDockMobileDefaultOrder,
    toolDockLabels,
  } = constants;
  let lastMobileToolSignature = "";
  function getToolDockOrderStorageKey(userId = state.session?.user?.id || "guest") {
    return preferenceStore.scopedKey(toolDockOrderKey, userId);
  }
  
  function normalizeToolDockOrder(order) {
    const seen = new Set();
    const normalized = Array.isArray(order)
      ? order.filter((id) => {
          const valid = toolDockDefaultOrder.includes(id) && !seen.has(id);
          if (valid) seen.add(id);
          return valid;
        })
      : [];
    const result = [...normalized];
    toolDockDefaultOrder.forEach((id, defaultIndex) => {
      if (seen.has(id)) return;
      const insertIndex = Math.min(result.length, defaultIndex);
      result.splice(insertIndex, 0, id);
      seen.add(id);
    });
    return result;
  }
  
  function loadToolDockOrder(userId = state.session?.user?.id || "guest") {
    const order = preferenceStore.readJson(toolDockOrderKey, [], {
      scope: userId,
      legacyKey: toolDockOrderKey,
    });
    return normalizeToolDockOrder(order);
  }
  
  function writeToolDockOrder(order, userId = state.session?.user?.id || "guest") {
    preferenceStore.writeJson(toolDockOrderKey, normalizeToolDockOrder(order), {
      scope: userId,
    });
  }
  
  function saveToolDockOrder(userId = state.session?.user?.id || "guest") {
    if (!els.toolDock) return;
    const order = Array.from(els.toolDock.querySelectorAll("[data-tool-id]")).map(
      (button) => button.dataset.toolId
    );
    writeToolDockOrder(order, userId);
    renderSettingsToolOrderPanel();
  }

  function syncMobileToolDockVisibility() {
    if (!els.toolDock) return;
    const buttons = Array.from(els.toolDock.querySelectorAll("[data-tool-id]"));
    const availableButtons = buttons.filter((button) => !button.hidden);
    const preferredButtons = (toolDockMobileDefaultOrder || [])
      .map((id) => availableButtons.find((button) => button.dataset.toolId === id))
      .filter(Boolean);
    const mobileOrder = [
      ...preferredButtons,
      ...availableButtons.filter((button) => !preferredButtons.includes(button)),
    ];
    const mobileToolSignature = mobileOrder.map((button) => button.dataset.toolId).join("|");
    const orderByButton = new Map(mobileOrder.map((button, index) => [button, index]));

    buttons.forEach((button) => {
      const mobileOrderIndex = orderByButton.get(button);
      const available = mobileOrderIndex !== undefined;
      button.dataset.mobileToolVisible = String(available);
      if (available) {
        button.dataset.mobileToolOrder = String(mobileOrderIndex);
        button.style.setProperty("--mobile-tool-order", String(mobileOrderIndex));
      } else {
        delete button.dataset.mobileToolOrder;
        button.style.removeProperty("--mobile-tool-order");
      }
    });
    if (mobileToolSignature !== lastMobileToolSignature) {
      els.toolDock.scrollLeft = 0;
      lastMobileToolSignature = mobileToolSignature;
    }
  }
  
  function applyToolDockOrder(userId = state.session?.user?.id || "guest") {
    if (!els.toolDock) return;
    const buttons = new Map(
      Array.from(els.toolDock.querySelectorAll("[data-tool-id]")).map((button) => [
        button.dataset.toolId,
        button,
      ])
    );
    loadToolDockOrder(userId).forEach((id) => {
      const button = buttons.get(id);
      if (button) els.toolDock.appendChild(button);
    });
    syncMobileToolDockVisibility();
    renderSettingsToolOrderPanel();
  }
  
  function renderSettingsToolOrderPanel() {
    if (!els.settingsToolOrderList) return;
    const order = loadToolDockOrder();
    els.settingsToolOrderList.innerHTML = buildSettingsToolOrderMarkup(order, toolDockLabels);
    els.settingsToolOrderList
      .querySelectorAll("[data-tool-order-move]")
      .forEach((button) => {
        button.addEventListener("click", () => {
          const [id, directionText] = String(button.dataset.toolOrderMove || "").split(":");
          const direction = Number(directionText || 0);
          const nextOrder = [...loadToolDockOrder()];
          const index = nextOrder.indexOf(id);
          const target = index + direction;
          if (index < 0 || target < 0 || target >= nextOrder.length) return;
          [nextOrder[index], nextOrder[target]] = [nextOrder[target], nextOrder[index]];
          writeToolDockOrder(nextOrder);
          applyToolDockOrder();
        });
      });
  }
  
  function renderSettingsAccountOverview() {
    const group = document.querySelector("#settingsAccount");
    if (!group) return;
    const overview = group.querySelector(".settings-account-overview");
    if (!overview) return;
    const displayName = state.session ? getSessionDisplayName() : "未登录";
    const username = state.session?.user?.user_metadata?.username || state.session?.user?.email?.split("@")[0] || "";
    overview.innerHTML = buildSettingsAccountOverviewMarkup({
      signedIn: Boolean(state.session),
      displayName,
      username,
      avatarMarkup: renderAvatarMarkup(state.session?.user?.id, "settings-account-avatar-image"),
    });
  }
  
  return {
    getToolDockOrderStorageKey,
    normalizeToolDockOrder,
    loadToolDockOrder,
    writeToolDockOrder,
    saveToolDockOrder,
    applyToolDockOrder,
    renderSettingsToolOrderPanel,
    renderSettingsAccountOverview,
    syncMobileToolDockVisibility,
  };
}
