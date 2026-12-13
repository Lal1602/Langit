"use client";

/** Viewport pointer position + velocity from one passive listener for the whole page. */
export const pointer = {
  x: -9999,
  y: -9999,
  vx: 0,
  vy: 0,
  /** True after the pointer has moved at least once. */
  active: false,
  down: false,
  /** "mouse" | "pen" | "touch" from the last event; the reticle hides for touch. */
  type: "mouse",
};

let installed = false;
let lastT = 0;

export function installPointer() {
  if (installed || typeof window === "undefined") return;
  installed = true;

  const move = (e: PointerEvent) => {
    const now = e.timeStamp;
    const dt = Math.max(1, now - lastT);
    if (pointer.active) {
      pointer.vx = ((e.clientX - pointer.x) / dt) * 16;
      pointer.vy = ((e.clientY - pointer.y) / dt) * 16;
    }
    lastT = now;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.type = e.pointerType || "mouse";
    pointer.active = true;
  };

  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener(
    "pointerdown",
    (e) => {
      pointer.down = true;
      move(e);
    },
    { passive: true },
  );
  window.addEventListener("pointerup", () => {
    pointer.down = false;
  }, { passive: true });
  window.addEventListener("pointercancel", () => {
    pointer.down = false;
  }, { passive: true });
}
