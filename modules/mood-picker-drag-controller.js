export function createMoodPickerDragController({ orbit, moodMeta, onPick }) {
  const documentTarget = orbit.ownerDocument;
  const windowTarget = documentTarget.defaultView;
  const DEFAULT_LABEL = "按住往外甩\n选择心情";
  const MIN_PICK_DISTANCE = 26;
  const CANCEL_DISTANCE = 22;
  const MAX_PUCK_RADIUS = 72;
  let drag = null;
  let suppressClick = false;
  let clickResetTimer = null;

  function getCenterElement() {
    return orbit.querySelector(".mood-picker-center");
  }

  function setAimedChoice(mood) {
    for (const button of orbit.querySelectorAll("[data-mood]")) {
      button.classList.toggle("is-aimed", Boolean(mood) && button.dataset.mood === mood);
    }
    const center = getCenterElement();
    const ready = Boolean(mood && moodMeta[mood]);
    center?.classList.toggle("is-ready", ready);
    const label = ready ? `松开记录\n${moodMeta[mood].label}` : DEFAULT_LABEL;
    const labelElement = center?.querySelector(".mood-picker-center-label");
    if (labelElement && labelElement.textContent !== label) labelElement.textContent = label;
  }

  function findAimedMood(dx, dy) {
    const distance = Math.hypot(dx, dy);
    if (distance < (drag?.aimedMood ? CANCEL_DISTANCE : MIN_PICK_DISTANCE)) return "";
    const orbitRect = orbit.getBoundingClientRect();
    const originX = orbitRect.left + orbitRect.width / 2;
    const originY = orbitRect.top + orbitRect.height / 2;
    const ux = dx / distance;
    const uy = dy / distance;
    let bestMood = "";
    let bestScore = -Infinity;
    for (const button of orbit.querySelectorAll("[data-mood]")) {
      const rect = button.getBoundingClientRect();
      const bx = rect.left + rect.width / 2 - originX;
      const by = rect.top + rect.height / 2 - originY;
      const bLen = Math.hypot(bx, by);
      if (!bLen) continue;
      const score = (bx / bLen) * ux + (by / bLen) * uy;
      if (score > bestScore) {
        bestScore = score;
        bestMood = button.dataset.mood || "";
      }
    }
    return bestMood;
  }

  function suppressReleaseClick() {
    suppressClick = true;
    windowTarget.clearTimeout(clickResetTimer);
    clickResetTimer = windowTarget.setTimeout(() => { suppressClick = false; }, 0);
  }

  function cancel() {
    if (!drag) return;
    const previous = drag;
    drag = null;
    suppressReleaseClick();
    previous.center.classList.remove("is-dragging");
    previous.center.style.removeProperty("--mood-center-x");
    previous.center.style.removeProperty("--mood-center-y");
    orbit.classList.remove("is-dragging");
    setAimedChoice("");
    if (previous.center.hasPointerCapture(previous.pointerId)) {
      previous.center.releasePointerCapture(previous.pointerId);
    }
  }

  function move(event) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const distance = Math.hypot(dx, dy);
    if (!drag.moved && distance < 6) return;
    drag.moved = true;
    event.preventDefault();
    drag.center.classList.add("is-dragging");
    orbit.classList.add("is-dragging");
    const clamped = Math.min(distance, MAX_PUCK_RADIUS);
    const scale = distance > 0 ? clamped / distance : 0;
    drag.center.style.setProperty("--mood-center-x", `${dx * scale}px`);
    drag.center.style.setProperty("--mood-center-y", `${dy * scale}px`);
    drag.aimedMood = findAimedMood(dx, dy);
    setAimedChoice(drag.aimedMood);
  }

  orbit.addEventListener("pointerdown", (event) => {
    const center = event.target.closest?.(".mood-picker-center");
    if (drag || !center || !orbit.contains(center) || !event.isPrimary || event.button !== 0) return;
    const rect = center.getBoundingClientRect();
    drag = {
      center,
      pointerId: event.pointerId,
      startX: rect.left + rect.width / 2,
      startY: rect.top + rect.height / 2,
      moved: false,
      aimedMood: "",
    };
    center.setPointerCapture(event.pointerId);
  });

  orbit.addEventListener("pointermove", move);

  orbit.addEventListener("pointerup", (event) => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    move(event);
    const { center, moved, aimedMood, pointerId } = drag;
    if (!moved) {
      drag = null;
      if (center.hasPointerCapture(pointerId)) center.releasePointerCapture(pointerId);
      return;
    }
    event.preventDefault();
    cancel();
    if (aimedMood) onPick(aimedMood);
  });

  orbit.addEventListener("pointercancel", (event) => {
    if (drag?.pointerId === event.pointerId) cancel();
  });
  orbit.addEventListener("lostpointercapture", (event) => {
    if (drag?.pointerId === event.pointerId) cancel();
  });
  orbit.addEventListener("click", (event) => {
    if (!suppressClick || event.detail === 0) return;
    suppressClick = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  orbit.addEventListener("dragstart", (event) => event.preventDefault());
  documentTarget.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !drag) return;
    event.preventDefault();
    event.stopPropagation();
    cancel();
  }, true);
  windowTarget.addEventListener("blur", cancel);
  windowTarget.addEventListener("resize", cancel);
  documentTarget.addEventListener("visibilitychange", () => { if (documentTarget.hidden) cancel(); });
  return Object.freeze({ cancel });
}
