import { Controller } from "@hotwired/stimulus";

// Image Comparison
//
// A before/after slider. The controller only writes one CSS custom property,
// --position (e.g. "42%"), on its element. The markup does the rest:
//
//   - the "after" image is clipped with clip-path: inset(...var(--position)...)
//   - the handle layer is moved with translate: var(--position)
//
// Both are composited, so dragging never triggers layout. Everything is in
// percent, so the slider follows any resize without measuring.
//
// The position is the share of the "before" image that is visible, measured
// from the inline-start edge (left in LTR, right in RTL) or from the top when
// vertical. A visually hidden <input type="range"> target carries the value for
// keyboards and screen readers.
export default class extends Controller {
  static targets = ["input"];

  static values = {
    // Starting position in percent (0-100). Set it later to move the divider.
    position: { type: Number, default: 50 },
    // "horizontal" or "vertical".
    orientation: { type: String, default: "horizontal" },
    // Follow the mouse while hovering instead of waiting for a drag.
    hover: { type: Boolean, default: false },
    // Nudge the handle once when it first scrolls into view.
    hint: { type: Boolean, default: false },
    // Arrow key step in percent. Shift + Arrow and PageUp/PageDown move 10x.
    step: { type: Number, default: 1 },
    // Used in aria-valuetext: "62% before, 38% after".
    beforeLabel: { type: String, default: "before" },
    afterLabel: { type: String, default: "after" },
  };

  initialize() {
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.position = this.clamp(this.positionValue);

    this.onPointerDown = this.onPointerDown.bind(this);
    this.onPointerMove = this.onPointerMove.bind(this);
    this.onPointerUp = this.onPointerUp.bind(this);
    this.onPointerCancel = this.onPointerCancel.bind(this);
    this.onPointerLeave = this.onPointerLeave.bind(this);
    this.onKeyDown = this.onKeyDown.bind(this);
    this.onInput = this.onInput.bind(this);
    this.onDragStart = (event) => event.preventDefault();
  }

  connect() {
    const element = this.element;
    element.addEventListener("pointerdown", this.onPointerDown);
    element.addEventListener("pointermove", this.onPointerMove);
    element.addEventListener("pointerup", this.onPointerUp);
    element.addEventListener("pointercancel", this.onPointerCancel);
    element.addEventListener("lostpointercapture", this.onPointerCancel);
    element.addEventListener("pointerleave", this.onPointerLeave);
    element.addEventListener("dragstart", this.onDragStart);

    if (this.hasInputTarget) {
      Object.assign(this.inputTarget, { min: 0, max: 100, step: this.stepValue });
      this.inputTarget.addEventListener("keydown", this.onKeyDown);
      this.inputTarget.addEventListener("input", this.onInput);
    }

    this.applyOrientation();
    this.render();
    if (this.hintValue) this.observeForHint();
  }

  disconnect() {
    const element = this.element;
    element.removeEventListener("pointerdown", this.onPointerDown);
    element.removeEventListener("pointermove", this.onPointerMove);
    element.removeEventListener("pointerup", this.onPointerUp);
    element.removeEventListener("pointercancel", this.onPointerCancel);
    element.removeEventListener("lostpointercapture", this.onPointerCancel);
    element.removeEventListener("pointerleave", this.onPointerLeave);
    element.removeEventListener("dragstart", this.onDragStart);

    if (this.hasInputTarget) {
      this.inputTarget.removeEventListener("keydown", this.onKeyDown);
      this.inputTarget.removeEventListener("input", this.onInput);
    }

    this.stopAnimation();
    cancelAnimationFrame(this.frame);
    this.frame = null;
    this.hintObserver?.disconnect();
    this.hintObserver = null;
    clearTimeout(this.hintTimeout);
    this.pointer = null;
    delete element.dataset.dragging;
  }

  // ---- Values --------------------------------------------------------------

  positionValueChanged(value) {
    const position = this.clamp(value);
    if (position === this.position) return;

    this.stopAnimation();
    this.position = position;
    this.render();
  }

  orientationValueChanged() {
    this.applyOrientation();
  }

  // ---- Pointer -------------------------------------------------------------

  onPointerDown(event) {
    if (!event.isPrimary || event.button !== 0) return;

    this.interacted = true;
    this.stopAnimation();
    this.pointer = {
      id: event.pointerId,
      type: event.pointerType,
      x: event.clientX,
      y: event.clientY,
      dragging: false,
    };
    // Keep receiving moves when the pointer leaves the slider mid-drag.
    try {
      this.element.setPointerCapture(event.pointerId);
    } catch {
      // The pointer is already gone (e.g. released before this ran).
    }

    // Touch waits to see if the finger scrolls the page (the browser then
    // fires pointercancel) or slides along the slider. A tap jumps on release.
    if (event.pointerType === "touch") return;

    // Mouse and pen: no text selection or native image drag, keep keyboard
    // focus on the slider, and jump right away unless the handle was grabbed.
    event.preventDefault();
    this.focusInput();
    if (!event.target.closest("[data-image-comparison-handle]")) {
      this.animateTo(this.positionFromPoint(event.clientX, event.clientY));
    }
  }

  onPointerMove(event) {
    const pointer = this.pointer;

    if (!pointer) {
      if (this.hoverValue && event.pointerType === "mouse") {
        this.interacted = true;
        this.stopAnimation();
        this.queue(event.clientX, event.clientY);
      }
      return;
    }
    if (event.pointerId !== pointer.id) return;

    if (!pointer.dragging) {
      const dx = event.clientX - pointer.x;
      const dy = event.clientY - pointer.y;
      const [along, across] = this.isVertical ? [dy, dx] : [dx, dy];
      if (Math.abs(along) < 3) return;
      if (pointer.type === "touch" && Math.abs(along) < Math.abs(across)) return;

      pointer.dragging = true;
      this.stopAnimation();
      this.element.dataset.dragging = "";
    }

    this.queue(event.clientX, event.clientY);
  }

  onPointerUp(event) {
    const pointer = this.pointer;
    if (!pointer || event.pointerId !== pointer.id) return;

    if (!pointer.dragging && pointer.type === "touch") {
      this.animateTo(this.positionFromPoint(event.clientX, event.clientY));
    }
    this.endPointer();
  }

  onPointerCancel(event) {
    if (this.pointer && event.pointerId === this.pointer.id) this.endPointer();
  }

  // Hover mode reports the final position once the mouse leaves.
  onPointerLeave(event) {
    if (!this.hoverValue || this.pointer || event.pointerType !== "mouse") return;
    this.flush();
    this.commit();
  }

  endPointer() {
    const { id, dragging } = this.pointer;
    this.pointer = null;
    delete this.element.dataset.dragging;
    if (this.element.hasPointerCapture(id)) this.element.releasePointerCapture(id);
    if (dragging) {
      this.flush();
      this.commit();
    }
  }

  // Coalesce pointer moves into one update per frame.
  queue(x, y) {
    this.pending = { x, y };
    if (this.frame) return;

    this.frame = requestAnimationFrame(() => {
      this.frame = null;
      if (!this.pending) return;
      this.flush();
    });
  }

  flush() {
    if (!this.pending) return;
    const { x, y } = this.pending;
    this.pending = null;
    this.setPosition(this.positionFromPoint(x, y));
  }

  positionFromPoint(x, y) {
    const rect = this.element.getBoundingClientRect();
    let ratio;
    if (this.isVertical) {
      ratio = (y - rect.top) / rect.height;
    } else if (this.isRtl) {
      ratio = (rect.right - x) / rect.width;
    } else {
      ratio = (x - rect.left) / rect.width;
    }
    return this.clamp(ratio * 100);
  }

  // ---- Keyboard ------------------------------------------------------------

  // Arrows move the divider the way they point, in LTR, RTL and vertical.
  onKeyDown(event) {
    const step = this.stepValue * (event.shiftKey ? 10 : 1);
    const page = this.stepValue * 10;
    const vertical = this.isVertical;
    const forward = vertical || !this.isRtl ? 1 : -1; // ArrowRight
    let next;

    switch (event.key) {
      case "ArrowRight": next = this.position + step * forward; break;
      case "ArrowLeft": next = this.position - step * forward; break;
      case "ArrowUp": next = this.position + (vertical ? -step : step); break;
      case "ArrowDown": next = this.position + (vertical ? step : -step); break;
      case "PageUp": next = this.position + (vertical ? -page : page); break;
      case "PageDown": next = this.position + (vertical ? page : -page); break;
      case "Home": next = 0; break;
      case "End": next = 100; break;
      default: return;
    }

    event.preventDefault();
    this.interacted = true;
    this.stopAnimation();
    this.setPosition(this.clamp(next));
    this.commit();
  }

  // Assistive tech that adjusts the range directly (VoiceOver swipe up/down,
  // TalkBack volume keys) fires input without a keydown.
  onInput() {
    this.interacted = true;
    this.stopAnimation();
    this.setPosition(this.clamp(this.inputTarget.valueAsNumber));
    this.commit();
  }

  focusInput() {
    if (this.hasInputTarget && document.activeElement !== this.inputTarget) {
      this.inputTarget.focus({ preventScroll: true });
    }
  }

  // ---- Rendering -----------------------------------------------------------

  setPosition(position) {
    if (position === this.position) return;
    this.position = position;
    this.render();
  }

  render() {
    this.element.style.setProperty("--position", `${this.position}%`);
    if (!this.hasInputTarget) return;

    const before = Math.round(this.position);
    if (before === this.renderedValue) return;

    this.renderedValue = before;
    this.inputTarget.value = before;
    this.inputTarget.setAttribute(
      "aria-valuetext",
      `${before}% ${this.beforeLabelValue}, ${100 - before}% ${this.afterLabelValue}`,
    );
  }

  // Keep the value attribute in sync and tell listeners, once per interaction.
  commit() {
    const position = Math.round(this.position * 100) / 100;
    if (position === this.committed) return;

    this.committed = position;
    this.positionValue = this.position;
    this.dispatch("change", { detail: { position } });
  }

  applyOrientation() {
    const vertical = this.isVertical;
    // Let the page keep scrolling across the slider's other axis on touch.
    this.element.style.touchAction = vertical ? "pan-x" : "pan-y";
    if (this.hasInputTarget) {
      this.inputTarget.setAttribute("aria-orientation", vertical ? "vertical" : "horizontal");
    }
  }

  // ---- Motion --------------------------------------------------------------

  animateTo(target, onDone) {
    const distance = Math.abs(target - this.position);
    const duration = Math.min(320, 160 + distance * 3);
    this.play([{ to: target, duration, easing: easeOutQuart }], () => {
      this.commit();
      onDone?.();
    });
  }

  // Tween --position through keyframes with requestAnimationFrame. A CSS
  // transition can't interpolate an unregistered custom property in every
  // browser, and this lets any pointer or key interrupt it mid-flight.
  play(keyframes, onDone) {
    this.stopAnimation();

    if (this.reducedMotion.matches) {
      this.setPosition(keyframes[keyframes.length - 1].to);
      onDone?.();
      return;
    }

    let index = 0;
    let from = this.position;
    let start = performance.now();

    const tick = (now) => {
      const { to, duration, easing } = keyframes[index];
      const progress = Math.min(1, (now - start) / duration);
      this.setPosition(from + (to - from) * easing(progress));

      if (progress < 1) {
        this.animation = requestAnimationFrame(tick);
      } else if (++index < keyframes.length) {
        from = to;
        start = now;
        this.animation = requestAnimationFrame(tick);
      } else {
        this.animation = null;
        onDone?.();
      }
    };

    this.animation = requestAnimationFrame(tick);
  }

  stopAnimation() {
    if (this.animation) cancelAnimationFrame(this.animation);
    this.animation = null;
  }

  // Wiggle the handle once, the first time most of the slider is on screen.
  observeForHint() {
    if (this.hinted || this.reducedMotion.matches || !("IntersectionObserver" in window)) return;

    this.hintObserver = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) {
          clearTimeout(this.hintTimeout);
          return;
        }
        this.hintTimeout = setTimeout(() => {
          this.hintObserver?.disconnect();
          this.hintObserver = null;
          this.hinted = true;
          this.playHint();
        }, 350);
      },
      { threshold: 0.6 },
    );
    this.hintObserver.observe(this.element);
  }

  playHint() {
    if (this.interacted || this.pointer || this.reducedMotion.matches) return;

    const start = this.position;
    const towardCenter = start > 50 ? -1 : 1;
    this.play([
      { to: start + 8 * towardCenter, duration: 380, easing: easeInOutCubic },
      { to: start - 4 * towardCenter, duration: 420, easing: easeInOutCubic },
      { to: start, duration: 360, easing: easeInOutCubic },
    ]);
  }

  // ---- Helpers -------------------------------------------------------------

  get isVertical() {
    return this.orientationValue === "vertical";
  }

  get isRtl() {
    return getComputedStyle(this.element).direction === "rtl";
  }

  clamp(value) {
    return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 50;
  }
}

function easeOutQuart(t) {
  return 1 - (1 - t) ** 4;
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}
