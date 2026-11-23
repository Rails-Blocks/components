import { Controller } from "@hotwired/stimulus";

// Marker
//
// Static markers (inline notes, bordered rows, labeled separators) are plain
// HTML and do not need this controller. Neither does the shimmer: it is the
// CSS animate-marker-shimmer utility. Add the controller when a marker should
// change over time:
//
//   1. Live state - swaps between views ("running" -> "done" / "failed") and
//                   keeps an elapsed-time counter ticking while running.
//   2. Disclosure - expands a marker to reveal details ("Explored 4 files").
//
// Every feature is opt-in through targets, so use only the ones you need.
export default class extends Controller {
  static targets = ["view", "elapsed", "trigger", "panel"];

  static values = {
    // Current state. Shows the "view" target whose data-marker-state matches.
    // "running" also starts the elapsed timer. Leave empty for static markers.
    state: { type: String, default: "" },
    // Epoch milliseconds the work started at, so a server-rendered marker
    // keeps counting from the right moment. Defaults to "now".
    startedAt: { type: Number, default: 0 },
    // Whether the details panel is expanded.
    open: { type: Boolean, default: false },
  };

  initialize() {
    // Value callbacks fire before connect(), so they need this already.
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  }

  disconnect() {
    this.stopTimer();
    this.viewAnimation?.cancel();
    this.panelAnimation?.cancel();
  }

  // ---- Actions -------------------------------------------------------------

  // (Re)start the running state and reset the elapsed timer.
  start() {
    this.startedAtValue = Date.now();
    this.stateValue = "running";
  }

  complete() {
    this.stateValue = "done";
  }

  fail() {
    this.stateValue = "failed";
  }

  toggle() {
    this.openValue = !this.openValue;
  }

  // ---- Live state ----------------------------------------------------------

  stateValueChanged(state, previousState) {
    const isInitialRender = previousState === undefined;

    this.showView(state, !isInitialRender);

    if (state === "running") {
      this.startTimer();
    } else {
      this.stopTimer();
    }

    if (!isInitialRender) {
      this.dispatch("change", { detail: { state, previousState } });
    }
  }

  startedAtValueChanged() {
    if (this.stateValue === "running") this.startTimer();
  }

  showView(state, animate) {
    if (!this.hasViewTarget) return;

    this.viewAnimation?.cancel();

    this.viewTargets.forEach((view) => {
      const isActive = view.dataset.markerState === state;
      const wasHidden = view.hidden;
      view.hidden = !isActive;

      if (isActive && wasHidden && animate) {
        // A short blur bridges the swap so it reads as one line changing, not
        // two lines trading places. Reduced motion keeps only the fade.
        const from = this.reducedMotion.matches
          ? { opacity: 0 }
          : { opacity: 0, transform: "translateY(3px)", filter: "blur(3px)" };
        const to = this.reducedMotion.matches
          ? { opacity: 1 }
          : { opacity: 1, transform: "translateY(0)", filter: "blur(0)" };

        this.viewAnimation = view.animate([from, to], {
          duration: 240,
          easing: "cubic-bezier(0.23, 1, 0.32, 1)",
        });
      }
    });
  }

  // ---- Elapsed timer -------------------------------------------------------

  startTimer() {
    this.stopTimer({ render: false });

    this.startTime = this.startedAtValue || Date.now();
    this.timerRunning = true;
    this.renderElapsed();
    this.intervalId = setInterval(() => this.renderElapsed(), 1000);
  }

  stopTimer({ render = true } = {}) {
    clearInterval(this.intervalId);

    // Freeze the final duration ("Thought for 6s"). Markers that were never
    // running keep whatever text the server rendered.
    if (this.timerRunning && render) this.renderElapsed();
    this.timerRunning = false;
  }

  renderElapsed() {
    if (!this.hasElapsedTarget) return;

    const seconds = Math.max(0, Math.round((Date.now() - this.startTime) / 1000));
    const label = this.formatDuration(seconds);

    this.elapsedTargets.forEach((element) => {
      if (element.textContent !== label) element.textContent = label;
    });
  }

  // 8 -> "8s", 72 -> "1m 12s", 3720 -> "1h 2m"
  formatDuration(totalSeconds) {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (hours > 0) return `${hours}h ${minutes}m`;
    if (minutes > 0) return `${minutes}m ${seconds}s`;
    return `${seconds}s`;
  }

  // ---- Disclosure ----------------------------------------------------------

  openValueChanged(open, previousOpen) {
    if (this.hasTriggerTarget) {
      this.triggerTarget.setAttribute("aria-expanded", String(open));
    }
    if (!this.hasPanelTarget) return;

    const panel = this.panelTarget;
    const isInitialRender = previousOpen === undefined;

    if (isInitialRender || this.reducedMotion.matches) {
      this.panelAnimation?.cancel();
      panel.hidden = !open;
      return;
    }

    // Read the current height first so a toggle mid-animation continues from
    // where the panel is instead of jumping.
    const currentHeight = panel.hidden ? 0 : panel.getBoundingClientRect().height;
    this.panelAnimation?.cancel();
    panel.hidden = false;
    const fullHeight = panel.scrollHeight;

    this.panelAnimation = panel.animate(
      [
        { height: `${currentHeight}px`, opacity: open ? 0 : 1 },
        { height: `${open ? fullHeight : 0}px`, opacity: open ? 1 : 0 },
      ],
      { duration: open ? 240 : 180, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
    );

    this.panelAnimation.onfinish = () => {
      panel.hidden = !open;
    };
  }
}
