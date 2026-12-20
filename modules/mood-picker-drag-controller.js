export function createMoodPickerDragController({ orbit, moodMeta, onPick }) {
  const documentTarget = orbit.ownerDocument;
  const windowTarget = documentTarget.defaultView;
  const DEFAULT_LABEL = "拖往外圈\n记录心情";
  let drag = null;
  let suppressClick = false;
  let clickResetTimer = null;

  function updateTarget(ready = false) {
    orbit.classList.toggle("is-ready", ready);
    const center = orbit.querySelector(".mood-picker-center");
    center?.classList.toggle("is-ready", ready);
    const label = ready && drag
      ? `松开记录\n${moodMeta[drag.button.dataset.mood]?.label || ""}`
      : DEFAULT_LABEL;
    const labelElement = center?.querySelector(".mood-picker-center-label");
    if (labelElement && labelElement.textContent !== label) labelElement.textContent = label;
  }

  function suppressReleaseClick(scheduleReset = true) {
    suppressClick = true;
    windowTarget.clearTimeout(clickResetTimer);
    if (scheduleReset) {
      clickResetTimer = windowTarget.setTimeout(() => { suppressClick = false; }, 0);
    }
  }

  function cancel({ fromRelease = false } = {}) {
    if (!drag) return;
    const previous = drag;
    drag = null;
    suppressReleaseClick(fromRelease);
    previous.button.classList.remove("is-dragging", "is-ready");
    previous.button.style.removeProperty("--mood-drag-x");
    previous.button.style.removeProperty("--mood-drag-y");
    orbit.classList.remove("is-dragging", "is-ready");
    updateTarget(false);
    if (previous.button.hasPointerCapture(previous.pointerId)) {
      previous.button.releasePointerCapture(previous.pointerId);
    }
  }

  function move(event) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const moveDistance = Math.hypot(dx, dy);
    if (!drag.moved && moveDistance < 6) return;
    drag.moved = true;
    event.preventDefault();
    drag.button.classList.add("is-dragging");
    orbit.classList.add("is-dragging");
    drag.button.style.setProperty("--mood-drag-x", `${dx}px`);
    drag.button.style.setProperty("--mood-drag-y", `${dy}px`);

    const orbitRect = orbit.getBoundingClientRect();
    const orbitCenterX = orbitRect.left + orbitRect.width / 2;
    const orbitCenterY = orbitRect.top + orbitRect.height / 2;
    const currentX = drag.iconCenterX + dx;
    const currentY = drag.iconCenterY + dy;
    const radialDist = Math.hypot(currentX - orbitCenterX, currentY - orbitCenterY);
    const threshold = Math.min(orbitRect.width, orbitRect.height) * 0.37;
    const outwardDelta = radialDist - drag.initialRadialDist;
    drag.ready = radialDist >= threshold && outwardDelta >= 24;
    drag.button.classList.toggle("is-ready", drag.ready);
    updateTarget(drag.ready);
  }

  orbit.addEventListener("pointerdown", (event) => {
    const button = event.target.closest?.("[data-mood]");
    if (drag || !button || !orbit.contains(button) || !event.isPrimary || event.button !== 0) return;
    windowTarget.clearTimeout(clickResetTimer);
    suppressClick = false;
    const rect = button.getBoundingClientRect();
    const orbitRect = orbit.getBoundingClientRect();
    const leftPct = Number.parseFloat(button.style.getPropertyValue("--mood-left"));
    const topPct = Number.parseFloat(button.style.getPropertyValue("--mood-top"));
    const baseCenterX = Number.isFinite(leftPct) ? orbitRect.left + (orbitRect.width * leftPct) / 100 : rect.left + rect.width / 2;
    const baseCenterY = Number.isFinite(topPct) ? orbitRect.top + (orbitRect.height * topPct) / 100 : rect.top + rect.height / 2;
    const currentOffsetX = rect.left + rect.width / 2 - baseCenterX;
    const currentOffsetY = rect.top + rect.height / 2 - baseCenterY;
    const isReturning = Math.hypot(currentOffsetX, currentOffsetY) > 1 || (button.getAnimations?.().length || 0) > 0;
    const orbitCenterX = orbitRect.left + orbitRect.width / 2;
    const orbitCenterY = orbitRect.top + orbitRect.height / 2;
    drag = {
      button,
      pointerId: event.pointerId,
      startX: isReturning ? baseCenterX : event.clientX,
      startY: isReturning ? baseCenterY : event.clientY,
      iconCenterX: baseCenterX,
      iconCenterY: baseCenterY,
      initialRadialDist: Math.hypot(baseCenterX - orbitCenterX, baseCenterY - orbitCenterY),
      moved: false,
      ready: false,
    };
    button.setPointerCapture(event.pointerId);
  });

  orbit.addEventListener("pointermove", move);

  orbit.addEventListener("pointerup", (event) => {
    if (!drag || drag.pointerId !== event.pointerId) {
      if (suppressClick) suppressReleaseClick(true);
      return;
    }
    move(event);
    const { button, moved, ready, pointerId } = drag;
    if (!moved) {
      drag = null;
      if (button.hasPointerCapture(pointerId)) button.releasePointerCapture(pointerId);
      return;
    }
    event.preventDefault();
    cancel({ fromRelease: true });
    if (ready) onPick(button.dataset.mood);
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
