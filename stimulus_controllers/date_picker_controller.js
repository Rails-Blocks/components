import { Controller } from "@hotwired/stimulus";
import { computePosition, autoUpdate, offset, flip, shift, size } from "@floating-ui/dom";
import { Calendar, annotations as annotationsExtension, months as monthsExtension, motion as motionExtension, time as timeExtension, weeks as weeksExtension } from "vanilla-calendar-pro";
import { getDateString, getWeekNumber, parseDates } from "vanilla-calendar-pro/utils";

const MODES = ["date", "range", "multiple", "datetime", "time", "week", "month", "year"];
const FILLER_WORDS = ["of", "the", "on", "de", "du", "le", "la", "el", "der", "den", "am"];

// Class lists for the elements this controller generates. Edit them to restyle.
const CLASSES = {
  popover:
    "m-0 inset-auto overflow-y-auto overscroll-contain rounded-xl border border-black/10 bg-white p-0 text-neutral-900 shadow-lg shadow-black/5 opacity-0 scale-95 transition-[opacity,scale] duration-150 ease-out data-[open]:opacity-100 data-[open]:scale-100 motion-reduce:transition-none dark:border-white/10 dark:bg-neutral-800 dark:text-neutral-100",
  row: "flex items-stretch",
  timeColumn: "relative w-32 shrink-0 border-l border-black/10 dark:border-white/10",
  timeList: "absolute inset-0 overflow-y-auto overscroll-contain p-2 small-scrollbar",
  timeListStandalone: "relative max-h-72 w-44 overflow-y-auto overscroll-contain p-1.5 small-scrollbar",
  timeSlot:
    "flex w-full items-center rounded-lg px-3 py-1.5 text-left text-sm tabular-nums text-neutral-700 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-500 aria-pressed:bg-neutral-900 aria-pressed:font-medium aria-pressed:text-white dark:text-neutral-200 dark:hover:bg-neutral-700/60 dark:aria-pressed:bg-white dark:aria-pressed:text-neutral-900",
  feedback:
    "flex items-center justify-between gap-3 border-b border-black/10 px-3 py-2 text-xs text-neutral-600 data-[state=invalid]:text-red-600 dark:border-white/10 dark:text-neutral-300 dark:data-[state=invalid]:text-red-400",
  feedbackHint: "shrink-0 text-neutral-400 dark:text-neutral-500",
  footer:
    "flex items-center justify-between gap-2 border-t border-black/10 px-3 py-2 dark:border-white/10",
  footerButton:
    "rounded-md px-2.5 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-100 disabled:pointer-events-none disabled:opacity-40 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-neutral-500 dark:text-neutral-300 dark:hover:bg-neutral-700/60 dark:hover:text-white",
  // caption: "dropdown": month and year selects above the days
  caption: "flex items-center justify-between gap-1 px-3 pt-3",
  captionArrow:
    "flex size-8 shrink-0 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-neutral-400 disabled:pointer-events-none disabled:opacity-30 pointer-coarse:size-10 dark:text-neutral-400 dark:hover:bg-white/7 dark:hover:text-white",
  captionField:
    "relative flex items-center gap-1 rounded-md px-1.5 py-1 text-sm font-semibold hover:bg-neutral-100 has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-neutral-400 dark:hover:bg-white/7",
  captionSelect: "absolute inset-0 size-full cursor-pointer appearance-none opacity-0 text-base",
  // Phones: the popover becomes a bottom sheet (see the "Bottom sheet" CSS) with this header
  sheetHeader: "relative flex touch-none select-none items-center gap-1 pb-1 pl-4 pr-2 pt-5",
  sheetHandle: "absolute left-1/2 top-2 h-1 w-9 -translate-x-1/2 rounded-full bg-neutral-300 dark:bg-neutral-600",
  sheetTitle: "min-w-0 flex-1 truncate text-base font-semibold",
  sheetButton:
    "flex h-9 items-center justify-center rounded-lg px-3 text-sm font-medium text-neutral-700 active:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-neutral-500 dark:text-neutral-200 dark:active:bg-neutral-700/60",
};

const CHEVRON_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" class="size-3.5 text-neutral-400" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"></path></svg>';

const ARROW_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" class="size-4 rtl:-scale-x-100" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 4l-4 4 4 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"></path></svg>';

const KEYBOARD_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" class="size-5" viewBox="0 0 18 18" aria-hidden="true"><g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" stroke="currentColor"><rect x="1.75" y="3.75" width="14.5" height="10.5" rx="2" ry="2"></rect><line x1="11.25" y1="11.25" x2="6.75" y2="11.25"></line><rect x="6.875" y="8" width="1.5" height="1.5" rx=".5" ry=".5" fill="currentColor" stroke="none"></rect><rect x="4.125" y="8" width="1.5" height="1.5" rx=".5" ry=".5" fill="currentColor" stroke="none"></rect><rect x="9.625" y="8" width="1.5" height="1.5" rx=".5" ry=".5" fill="currentColor" stroke="none"></rect><rect x="12.375" y="8" width="1.5" height="1.5" rx=".5" ry=".5" fill="currentColor" stroke="none"></rect><rect x="5.5" y="6" width="1.5" height="1.5" rx=".5" ry=".5" fill="currentColor" stroke="none"></rect><rect x="8.25" y="6" width="1.5" height="1.5" rx=".5" ry=".5" fill="currentColor" stroke="none"></rect><rect x="11" y="6" width="1.5" height="1.5" rx=".5" ry=".5" fill="currentColor" stroke="none"></rect></g></svg>';

export default class extends Controller {
  static targets = ["input", "hiddenInput", "startInput", "endInput", "popover", "calendar", "time", "toggle", "output", "error"];

  static values = {
    mode: { type: String, default: "date" }, // date | range | multiple | datetime | time | week | month | year
    initial: { type: String, default: "" }, // Initial value, ISO format: 2026-12-05, 2026-12-05T14:30, 2026-12-01/2026-12-07, 14:30, 2026-W49, 2026-12, 2026
    min: { type: String, default: "" }, // 'YYYY-MM-DD'
    max: { type: String, default: "" }, // 'YYYY-MM-DD'
    disabledDates: { type: Array, default: [] }, // ['YYYY-MM-DD', 'YYYY-MM-DD:YYYY-MM-DD']
    disabledWeekdays: { type: Array, default: [] }, // [0, 6] = Sundays & Saturdays
    contiguous: { type: Boolean, default: false }, // range mode: a range can't run over a disabled date, like a booked night
    endOnDisabled: { type: Boolean, default: false }, // contiguous ranges: the first disabled date can still end the range, like a check-out on the morning a booking starts
    enabledDates: { type: Array, default: [] }, // Only these can be picked: ['YYYY-MM-DD', 'YYYY-MM-DD:YYYY-MM-DD']
    events: { type: Object, default: {} }, // { 'YYYY-MM-DD': 'Launch', 'YYYY-MM-DD:YYYY-MM-DD': 'Offsite' }: a dot and a popup on hover
    holidays: { type: Array, default: [] }, // ['YYYY-MM-DD', 'YYYY-MM-DD:YYYY-MM-DD']: highlighted, still pickable
    dayLabels: { type: Object, default: {} }, // { 'YYYY-MM-DD': '$120' }: a short label under the day, like a price
    inline: { type: Boolean, default: false }, // Always-visible calendar, no popover
    months: { type: Number, default: 1 }, // Months shown side by side (collapses to 1 on small screens)
    placement: { type: String, default: "bottom-start" },
    locale: { type: String, default: "" }, // Defaults to <html lang>, then the browser locale
    firstWeekday: { type: Number, default: -1 }, // 0 = Sunday … 6 = Saturday, -1 = from locale
    format: { type: String, default: "medium" }, // short | medium | long | full | iso | tokens like 'dd/MM/yyyy'
    hourCycle: { type: Number, default: 0 }, // 12 | 24, 0 = from locale
    minTime: { type: String, default: "00:00" },
    maxTime: { type: String, default: "23:59" },
    minuteStep: { type: Number, default: 15 }, // Interval between time slots
    timeControl: { type: String, default: "list" }, // datetime mode: list (time slots) | sliders (hour and minute sliders under the calendar)
    weekNumbers: { type: Boolean, default: false },
    todayButton: { type: Boolean, default: false },
    clearButton: { type: Boolean, default: false },
    closeOnSelect: { type: Boolean, default: true },
    animation: { type: Boolean, default: false }, // Slide between months and fade between views (off with reduced motion)
    swipe: { type: Boolean, default: false }, // Swipe or drag the days to change the month
    caption: { type: String, default: "label" }, // label | dropdown (month and year selects, for dates far away like birthdays)
  };

  connect() {
    this.mode = MODES.includes(this.modeValue) ? this.modeValue : "date";
    this.dates = [];
    this.time = null;
    this.isOpen = false;
    this.listeners = [];
    this.smallScreen = window.matchMedia("(max-width: 639px)");
    this.coarsePointer = window.matchMedia("(pointer: coarse)");

    this.element.querySelectorAll("[data-date-picker-generated]").forEach((el) => el.remove());
    this._setupInputs();
    this._readInitialValue();
    this._buildDom();
    this._initCalendar();
    this._renderTimeSlots();
    this._render({ silent: true });
    this._updateTodayButton();
    if (this.inlineValue) this._scrollSelectedSlotIntoView();

    this._listen(this.smallScreen, "change", () => this._onScreenChange());
    this._listen(this.coarsePointer, "change", () => this._updateInputMode());
    this._updateInputMode();
    const form = this.element.closest("form");
    if (form) {
      this._listen(form, "reset", () =>
        setTimeout(() => {
          this._resetTo(this.startingValue);
          this._restoreServerError(); // back to the submitted value, so its error applies again
        })
      );
    }
    this.connected = true;
  }

  disconnect() {
    this.connected = false;
    this._stopPositioning();
    clearTimeout(this.closeTimer);
    document.removeEventListener("pointerdown", this._onDocumentPointerDown, true);
    document.removeEventListener("keydown", this._onDocumentKeydown, true);
    this.listeners?.forEach(([el, type, handler]) => el.removeEventListener(type, handler));
    this.listeners = [];
    this._unlockScroll();
    this.keyboardMode = false;
    this._restoreInputMode();
    this.calendar?.destroy();
    this.calendar = null;
    this.element.querySelectorAll("[data-date-picker-generated]").forEach((el) => el.remove());
  }

  // Change these attributes from your own code (or a Turbo morph) and the picker follows
  minValueChanged() {
    this._constraintsChanged();
  }

  maxValueChanged() {
    this._constraintsChanged();
  }

  disabledDatesValueChanged() {
    this._disabledDates = null;
    this._constraintsChanged();
  }

  enabledDatesValueChanged() {
    this._enabledDates = null;
    this._constraintsChanged();
  }

  eventsValueChanged() {
    this._constraintsChanged();
  }

  holidaysValueChanged() {
    this._constraintsChanged();
  }

  dayLabelsValueChanged() {
    this._constraintsChanged();
  }

  disabledWeekdaysValueChanged() {
    this._constraintsChanged();
  }

  initialValueChanged() {
    if (this.connected) this._resetTo(this.initialValue);
  }

  _constraintsChanged() {
    if (!this.connected) return;
    this._initCalendar();
    this._updateTodayButton();
  }

  _resetTo(raw) {
    this.dates = [];
    this.time = null;
    this.rangeAnchor = null;
    if (raw) this._applyIsoValue(raw.trim());
    this._syncCalendar();
    this._highlightTimeSlot();
    this._render();
  }

  // ---------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------

  open() {
    if (this.inlineValue || this.isOpen || this.keyboardMode || !this.popoverElement?.isConnected || this.input?.disabled) return;
    this.isOpen = true;
    clearTimeout(this.closeTimer);

    const popover = this.popoverElement;
    const sheet = this.isSheet;
    popover.toggleAttribute("data-date-picker-sheet", sheet);
    sheet ? popover.setAttribute("aria-modal", "true") : popover.removeAttribute("aria-modal");
    if (this.sheetHeader) {
      this.sheetHeader.hidden = !sheet;
      this.keyboardButton.hidden = !this.isTouchSheet;
    }
    popover.hidden = false;
    if (popover.showPopover && !popover.matches(":popover-open")) popover.showPopover();
    if (sheet) {
      popover.style.maxHeight = "";
      delete popover.dataset.side;
    }
    sheet ? this._lockScroll() : this._startPositioning();
    void popover.offsetWidth; // start the transition from the closed state
    requestAnimationFrame(() => popover.setAttribute("data-open", ""));
    this._scrollSelectedSlotIntoView();
    this._setExpanded(true);
    document.addEventListener("pointerdown", this._onDocumentPointerDown, true);
    document.addEventListener("keydown", this._onDocumentKeydown, true);
  }

  close({ focusInput = false } = {}) {
    if (!this.isOpen) return;
    this.isOpen = false;

    const popover = this.popoverElement;
    popover.removeAttribute("data-open");
    if (this.rangeAnchor) {
      this.rangeAnchor = null;
      this._syncCalendar({ jump: false }); // drop a half-picked range
    }
    this._setExpanded(false);
    this._unlockScroll();
    document.removeEventListener("pointerdown", this._onDocumentPointerDown, true);
    document.removeEventListener("keydown", this._onDocumentKeydown, true);

    const sheet = popover.hasAttribute("data-date-picker-sheet");
    const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : sheet ? 200 : 150;
    this.closeTimer = setTimeout(() => {
      this._stopPositioning();
      if (popover.hidePopover && popover.matches(":popover-open")) popover.hidePopover();
      popover.hidden = true;
      popover.removeAttribute("data-date-picker-sheet");
      popover.removeAttribute("aria-modal");
    }, duration);

    if (focusInput && this.hasInputTarget) this.inputTarget.focus({ preventScroll: true });
  }

  toggle(event) {
    event?.preventDefault();
    this.isOpen ? this.close({ focusInput: true }) : this.open();
  }

  clear() {
    this.dates = [];
    this.time = null;
    this.rangeAnchor = null;
    this._syncCalendar({ jump: false });
    this._highlightTimeSlot();
    this._render();
    this.close({ focusInput: true });
  }

  selectToday() {
    const today = this._today();
    if (this.hasDates && !this._isDateAllowed(today)) return;
    switch (this.mode) {
      case "range":
        this.dates = [today, today];
        break;
      case "multiple":
        if (!this.dates.some((date) => this._sameDay(date, today))) this.dates = this._uniqueSorted([...this.dates, today]);
        break;
      case "week":
        this.dates = this._weekRange(today);
        break;
      case "month":
        this.dates = [new Date(today.getFullYear(), today.getMonth(), 1)];
        break;
      case "year":
        this.dates = [new Date(today.getFullYear(), 0, 1)];
        break;
      case "time":
      case "datetime": {
        const now = new Date();
        const minutes = Math.ceil((now.getHours() * 60 + now.getMinutes()) / this.minuteStepValue) * this.minuteStepValue;
        this.time = this._clampTime(minutes);
        if (this.mode === "datetime") this.dates = [today];
        break;
      }
      default:
        this.dates = [today];
    }
    this._syncCalendar();
    // Inline pickers stay open, so show the new slot in the time list
    this._highlightTimeSlot();
    this._scrollSelectedSlotIntoView();
    this._render();
    this.close({ focusInput: true });
  }

  // <button data-action="date-picker#selectPreset" data-date-picker-preset-param="last-7-days">
  // Presets: today, yesterday, tomorrow, last-N-days, next-N-days, this-week, last-week,
  // this-month, last-month, this-year, last-year
  selectPreset({ params: { preset } }) {
    const range = this._presetRange(preset);
    if (!range) return console.warn(`[date-picker] Unknown preset "${preset}"`);

    this.dates = this.mode === "range" ? range : [range[0]];
    this._syncCalendar();
    this._render();
    if (this.closeOnSelectValue) this.close({ focusInput: true });
  }

  // ---------------------------------------------------------------------------
  // Setup
  // ---------------------------------------------------------------------------

  get popoverElement() {
    return this.hasPopoverTarget ? this.popoverTarget : this.generatedPopover;
  }

  get locale() {
    return this.localeValue || document.documentElement.lang || navigator.language || "en-US";
  }

  get hour12() {
    if (this.hourCycleValue) return this.hourCycleValue === 12;
    const cycle = new Intl.DateTimeFormat(this.locale, { hour: "numeric" }).resolvedOptions().hourCycle;
    return cycle === "h12" || cycle === "h11";
  }

  get hasDates() {
    return this.mode !== "time";
  }

  get hasTime() {
    return this.mode === "datetime" || this.mode === "time";
  }

  // datetime mode with the calendar's own hour and minute sliders instead of the time list
  get timeSliders() {
    return this.mode === "datetime" && this.timeControlValue === "sliders";
  }

  get input() {
    return this.hasInputTarget ? this.inputTarget : null;
  }

  get isEditable() {
    return ["date", "range", "datetime", "time"].includes(this.mode);
  }

  _setupInputs() {
    if (!this.hasInputTarget) return;
    const input = this.inputTarget;

    // Give the visible input's name to a hidden input so the form submits an ISO value
    // ("2026-12-05") while people read and type "Dec 5, 2026".
    // In multiple mode, "event[dates][]" submits one field per date, like a group of checkboxes
    // (after a Turbo cache restore the name has already moved to those fields)
    const arrayField = this.element.querySelector("[data-date-picker-array-field]");
    if (this.mode === "multiple" && (input.name.endsWith("[]") || arrayField)) {
      this.arrayFieldName = input.name || arrayField.name;
      input.removeAttribute("name");
    } else if (input.name && !this.hasHiddenInputTarget && !this.hasStartInputTarget) {
      const hidden = document.createElement("input");
      hidden.type = "hidden";
      hidden.name = input.name;
      hidden.setAttribute("data-date-picker-target", "hiddenInput");
      input.removeAttribute("name");
      input.after(hidden);
    }

    input.autocomplete = "off";
    if (!this.isEditable) input.readOnly = true;
    if (!this.inlineValue) {
      input.setAttribute("aria-haspopup", "dialog");
      input.setAttribute("aria-expanded", "false");
    }

    this.originalInputMode = input.getAttribute("inputmode");
    this._listen(input, "click", () => this._onInputClick());
    this._listen(input, "keydown", (event) => this._onInputKeydown(event));
    this._listen(input, "input", () => this._onInputTyping());
    this._listen(this.element, "focusout", (event) => this._onFocusOut(event));
  }

  // Listeners on elements that outlive the controller (your markup), removed on disconnect
  _listen(el, type, handler) {
    el.addEventListener(type, handler);
    this.listeners.push([el, type, handler]);
  }

  _readInitialValue() {
    const raw =
      this.initialValue ||
      (this.hasHiddenInputTarget && this.hiddenInputTarget.value) ||
      [...this.element.querySelectorAll("[data-date-picker-array-field]")].map((field) => field.value).filter(Boolean).join(",") ||
      [this.hasStartInputTarget && this.startInputTarget.value, this.hasEndInputTarget && this.endInputTarget.value]
        .filter(Boolean)
        .join("/") ||
      (this.hasInputTarget && this.inputTarget.value) ||
      "";
    this.startingValue = raw; // what a form reset goes back to
    if (raw) this._applyIsoValue(raw.trim());
  }

  _applyIsoValue(raw) {
    const isoDates = (raw.match(/\d{4}-\d{2}-\d{2}/g) || []).map((s) => this._parseIsoDate(s)).filter(Boolean);
    if (this.mode === "time") {
      this.time = this._parseTime(raw);
      return;
    }
    const timeMatch = raw.match(/(?:T|\s)(\d{1,2}):(\d{2})/);
    if (timeMatch) this.time = Number(timeMatch[1]) * 60 + Number(timeMatch[2]);

    if (this.mode === "week") {
      const week = raw.match(/^(\d{4})-W(\d{1,2})$/);
      const date = week ? this._dateFromIsoWeek(Number(week[1]), Number(week[2])) : isoDates[0];
      if (date) this.dates = this._weekRange(date);
    } else if (this.mode === "month") {
      const month = raw.match(/^(\d{4})-(\d{2})/);
      if (month) this.dates = [new Date(Number(month[1]), Number(month[2]) - 1, 1)];
    } else if (this.mode === "year") {
      const year = raw.match(/^(\d{4})/);
      if (year) this.dates = [new Date(Number(year[1]), 0, 1)];
    } else if (this.mode === "multiple") {
      this.dates = this._uniqueSorted(isoDates);
    } else if (this.mode === "range") {
      this.dates = isoDates.slice(0, 2).sort((a, b) => a - b);
      if (this.dates.length === 1) this.dates.push(this.dates[0]);
    } else if (isoDates[0]) {
      this.dates = [isoDates[0]];
    } else {
      // Not ISO: let the human parser have a go (e.g. a value typed before the controller loaded)
      this._applyParsed(this._parseText(raw));
    }
  }

  _buildDom() {
    let surface = this.element;

    if (!this.inlineValue && !this.hasPopoverTarget) {
      surface = this._generate("div", CLASSES.popover);
      surface.setAttribute("role", "dialog");
      surface.setAttribute("aria-label", this._dialogLabel());
      // Size to content, whatever the parent does to its children (e.g. `*:w-full`)
      Object.assign(surface.style, { width: "max-content", maxWidth: "calc(100vw - 16px)", height: "auto" });
      this.element.append(surface);
      this.generatedPopover = surface;
    } else if (!this.inlineValue) {
      surface = this.popoverTarget;
    }

    if (!this.inlineValue) {
      const popover = this.popoverElement;
      popover.id ||= `date-picker-${Math.random().toString(36).slice(2, 9)}`;
      popover.setAttribute("popover", "manual");
      popover.hidden = true;
      this.input?.setAttribute("aria-controls", popover.id);
      this.toggleTargets.forEach((toggle) => {
        toggle.setAttribute("aria-controls", popover.id);
        toggle.setAttribute("aria-expanded", "false");
      });
      // Keep focus in the input while clicking inside the popover, so typing and clicking mix freely
      this._listen(popover, "mousedown", (event) => {
        if (!event.target.closest("input, textarea, select")) event.preventDefault();
      });
    }

    // Where generated pieces go: popovers fill up top-down, inline calendars go before your own markup
    const insert = (el) => (this.inlineValue ? surface.prepend(el) : surface.append(el));

    // Tells people what their typing means ("Friday, December 11, 2026") or that it means nothing
    if (!this.inlineValue && this.isEditable && this.hasInputTarget) {
      this.feedbackElement = this._generate("div", CLASSES.feedback);
      this.feedbackElement.id = `${this.popoverElement.id}-feedback`;
      this.feedbackElement.setAttribute("role", "status");
      this.feedbackElement.setAttribute("aria-live", "polite");
      this.feedbackElement.hidden = true;
      surface.prepend(this.feedbackElement);
      const describedBy = (this.inputTarget.getAttribute("aria-describedby") || "").split(" ").filter((id) => id && !id.endsWith("-feedback"));
      this.inputTarget.setAttribute("aria-describedby", [...describedBy, this.feedbackElement.id].join(" "));
    }
    let anchor = null; // the footer is placed right after this element

    if (this.hasDates) {
      if (this.hasCalendarTarget) {
        this.calendarElement = this.calendarTarget;
        anchor = this.calendarElement;
      } else {
        anchor = this._generate("div", CLASSES.row);
        anchor.setAttribute("data-date-picker-row", "");
        this.calendarElement = document.createElement("div");
        anchor.append(this.calendarElement);
        insert(anchor);
      }
    }

    if (this.hasTime && !this.timeSliders) {
      if (this.hasTimeTarget) {
        this.timeElement = this.timeTarget;
        anchor ||= this.timeElement;
      } else if (this.mode === "time") {
        this.timeElement = this._generate("div", CLASSES.timeListStandalone);
        this.timeElement.setAttribute("data-date-picker-time-list", "");
        insert(this.timeElement);
        anchor = this.timeElement;
      } else {
        const column = this._generate("div", CLASSES.timeColumn);
        column.setAttribute("data-date-picker-time-column", "");
        this.timeElement = document.createElement("div");
        this.timeElement.className = CLASSES.timeList;
        column.append(this.timeElement);
        this.calendarElement.after(column);
        if (anchor === this.calendarElement) anchor = column;
      }
      this.timeElement.setAttribute("role", "listbox");
      this.timeElement.setAttribute("aria-label", "Time");
      this._listen(this.timeElement, "click", (event) => this._onTimeSlotClick(event));
      this._listen(this.timeElement, "keydown", (event) => this._onTimeSlotKeydown(event));
    }

    if (this.hasDates && this.captionValue === "dropdown" && this.mode !== "month" && this.mode !== "year") this._buildCaption();

    const buttons = [];
    if (this.todayButtonValue) buttons.push(["selectToday", this._todayLabel()]);
    if (this.clearButtonValue) buttons.push(["clear", "Clear"]);
    if (buttons.length) {
      const footer = this._generate("div", CLASSES.footer);
      footer.setAttribute("data-date-picker-footer", "");
      buttons.forEach(([action, label]) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = CLASSES.footerButton;
        button.textContent = label;
        button.dataset.action = `date-picker#${action}`;
        if (action === "selectToday") this.todayButtonElement = button;
        footer.append(button);
      });
      anchor ? anchor.after(footer) : insert(footer);
    }

    if (!this.inlineValue) this.popoverElement.prepend(this._buildSheetHeader());
  }

  // caption: "dropdown". The calendar rebuilds its own header as it navigates, so the selects
  // live next to it rather than inside it, and its header is hidden (see the CSS)
  _buildCaption() {
    const caption = this._generate("div", CLASSES.caption);
    caption.setAttribute("data-date-picker-caption", "");
    caption.setAttribute("role", "group");
    caption.setAttribute("aria-label", "Month and year");
    const parts = (this.captionParts = {});

    const arrow = (direction) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = CLASSES.captionArrow;
      button.innerHTML = ARROW_ICON;
      button.setAttribute("aria-label", direction < 0 ? "Previous month" : "Next month");
      if (direction > 0) button.firstElementChild.style.rotate = "180deg";
      this._listen(button, "click", () => {
        const { selectedMonth, selectedYear } = this.calendar.context;
        this._showMonth(selectedYear, selectedMonth + direction);
      });
      return button;
    };

    const field = (name, options) => {
      const wrapper = document.createElement("div");
      wrapper.className = CLASSES.captionField;
      wrapper.setAttribute("data-date-picker-caption-field", "");
      const label = document.createElement("span");
      label.setAttribute("aria-hidden", "true");
      const select = document.createElement("select");
      select.className = CLASSES.captionSelect;
      select.setAttribute("aria-label", name === "month" ? "Month" : "Year");
      select.append(...options);
      this._listen(select, "change", () => {
        const { monthSelect, yearSelect } = parts;
        this._showMonth(Number(yearSelect.value), Number(monthSelect.value));
      });
      wrapper.innerHTML = CHEVRON_ICON;
      wrapper.prepend(label);
      wrapper.append(select);
      parts[`${name}Label`] = label;
      parts[`${name}Select`] = select;
      return wrapper;
    };

    const monthName = new Intl.DateTimeFormat(this.locale, { month: "long" });
    const fields = document.createElement("div");
    fields.className = "flex min-w-0 items-center";
    fields.append(
      field("month", Array.from({ length: 12 }, (_, i) => new Option(monthName.format(new Date(2026, i, 1)), i))),
      field("year", []),
    );
    parts.prev = arrow(-1);
    parts.next = arrow(1);
    caption.append(parts.prev, fields, parts.next);

    if (this.hasCalendarTarget) {
      this.calendarElement.before(caption);
    } else {
      const column = document.createElement("div");
      column.className = "flex min-w-0 flex-1 flex-col";
      this.calendarElement.replaceWith(column);
      column.append(caption, this.calendarElement);
    }
    this.captionElement = caption;
  }

  // The months the selects and arrows reach: min to max, or 100 years back to 10 years ahead
  _captionBounds() {
    const year = new Date().getFullYear();
    const min = this._parseIsoDate(this.minValue);
    const max = this._parseIsoDate(this.maxValue);
    return [
      min ? new Date(min.getFullYear(), min.getMonth(), 1) : new Date(year - 100, 0, 1),
      max ? new Date(max.getFullYear(), max.getMonth(), 1) : new Date(year + 10, 11, 1),
    ];
  }

  _showMonth(year, month) {
    if (!this.calendar) return;
    const [first, last] = this._captionBounds();
    const date = new Date(Math.min(Math.max(new Date(year, month, 1), first), last));
    this.calendar.set(
      { selectedMonth: date.getMonth(), selectedYear: date.getFullYear() },
      { dates: false, month: true, year: true, time: false },
    );
    this._onCalendarRendered();
  }

  _updateCaption() {
    if (!this.captionElement || this.captionElement.hidden || !this.calendar) return;
    const { selectedMonth: month, selectedYear: year } = this.calendar.context;
    const { monthSelect, yearSelect, monthLabel, yearLabel, prev, next } = this.captionParts;
    const [first, last] = this._captionBounds();

    const fromYear = Math.min(first.getFullYear(), year);
    const toYear = Math.max(last.getFullYear(), year);
    if (yearSelect.dataset.range !== `${fromYear}:${toYear}`) {
      const yearName = new Intl.DateTimeFormat(this.locale, { year: "numeric" });
      yearSelect.replaceChildren(
        ...Array.from({ length: toYear - fromYear + 1 }, (_, i) => new Option(yearName.format(new Date(fromYear + i, 0, 1)), fromYear + i)),
      );
      yearSelect.dataset.range = `${fromYear}:${toYear}`;
    }
    [...monthSelect.options].forEach((option, i) => {
      const date = new Date(year, i, 1);
      option.disabled = date < first || date > last;
    });
    monthSelect.value = month;
    yearSelect.value = year;
    monthLabel.textContent = monthSelect.selectedOptions[0]?.text || "";
    yearLabel.textContent = yearSelect.selectedOptions[0]?.text || "";

    const viewing = new Date(year, month, 1);
    prev.disabled = viewing <= first;
    next.disabled = viewing >= last;
  }

  // Shown when the popover is a bottom sheet: a drag handle, the field's label, Type and Done
  _buildSheetHeader() {
    const header = this._generate("div", CLASSES.sheetHeader);
    header.setAttribute("data-date-picker-sheet-header", "");
    header.hidden = true;

    const handle = document.createElement("div");
    handle.className = CLASSES.sheetHandle;
    const title = document.createElement("div");
    title.className = CLASSES.sheetTitle;
    title.textContent = this.input?.labels?.[0]?.textContent.trim() || this._dialogLabel();

    this.keyboardButton = document.createElement("button");
    this.keyboardButton.type = "button";
    this.keyboardButton.className = `${CLASSES.sheetButton} px-2`;
    this.keyboardButton.innerHTML = KEYBOARD_ICON;
    this.keyboardButton.setAttribute("aria-label", this.mode === "time" ? "Type a time" : "Type a date");
    this.keyboardButton.dataset.action = "date-picker#showKeyboard";

    const done = document.createElement("button");
    done.type = "button";
    done.className = CLASSES.sheetButton;
    done.textContent = "Done";
    done.dataset.action = "date-picker#close";

    header.append(handle, title, this.keyboardButton, done);
    this._listen(header, "pointerdown", (event) => this._onSheetDragStart(event));
    this.sheetHeader = header;
    return header;
  }

  // "Today" can't be picked when today is outside min/max or disabled
  _updateTodayButton() {
    if (!this.todayButtonElement) return;
    this.todayButtonElement.disabled = this.hasDates && !this._isDateAllowed(this._today());
  }

  _generate(tag, className) {
    const el = document.createElement(tag);
    el.className = className;
    el.setAttribute("data-date-picker-generated", "");
    return el;
  }

  _initCalendar() {
    if (!this.hasDates || !this.calendarElement) return;
    this.calendar?.destroy();

    const monthsCount = this.monthsValue > 1 && !this.smallScreen?.matches ? Math.min(this.monthsValue, 12) : 1;
    const ranged = this.mode === "range" || this.mode === "week";
    const anchor = this.dates[0];
    const extensions = [];
    if (monthsCount > 1) extensions.push(monthsExtension);
    const weekNumbers = this.weekNumbersValue || this.mode === "week";
    if (weekNumbers) extensions.push(weeksExtension);
    const popups = this._eventPopups();
    if (popups) extensions.push(annotationsExtension);
    if (this.timeSliders) extensions.push(timeExtension);
    const animation = this.animationValue && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (animation || this.swipeValue) extensions.push(motionExtension);

    const options = {
      extensions,
      type: { month: "month", year: "year" }[this.mode] || (monthsCount > 1 ? "multiple" : "default"),
      displayMonthsCount: monthsCount,
      displayDatesOutside: monthsCount === 1,
      locale: this.locale,
      firstWeekday: this.mode === "week" ? 1 : this._firstWeekday(),
      selectedTheme: "rails-blocks",
      themeAttrDetect: false,
      selectionDatesMode: ranged ? "multiple-ranged" : this.mode === "multiple" ? "multiple" : "single",
      enableDateToggle: false,
      enableEdgeDatesOnly: true,
      enableWeekNumbers: weekNumbers,
      selectedWeekends: [],
      disableDates: this.disabledDatesValue,
      disableWeekdays: this.disabledWeekdaysValue.map(Number),
      ...(this.enabledDatesValue.length && { disableAllDates: true, enableDates: this.enabledDatesValue.map(String) }),
      ...(this.holidaysValue.length && { selectedHolidays: this.holidaysValue.map(String) }),
      ...(popups && { popups }),
      ...(animation && { animation: true }),
      ...(this.swipeValue && { enableSwipe: true }),
      ...(Object.keys(this.dayLabelsValue).length && { onCreateDateEls: (self, dateEl) => this._addDayLabel(dateEl) }),
      selectedDates: this._calendarSelection(),
      onClickDate: (self, event) => {
        this._onCalendarDateClick(self, event);
        queueMicrotask(() => this._updateCaption()); // a click on a day of the next or previous month shows that month
      },
      onClickWeekNumber: (self, number, year, dateEls) => this._onWeekNumberClick(dateEls),
      onClickMonth: (self) => this._onCalendarMonthClick(self),
      onClickYear: (self) => this._onCalendarYearClick(self),
      onClickArrow: () => queueMicrotask(() => this._onCalendarRendered()),
    };
    if (this.timeSliders) {
      Object.assign(options, {
        selectionTimeMode: this.hour12 ? 12 : 24,
        selectedTime: this._sliderTime(this.time ?? this._defaultTime()),
        timeStepMinute: Math.max(1, this.minuteStepValue),
        timeMinHour: Math.floor(this._minTime() / 60),
        timeMaxHour: Math.floor(this._maxTime() / 60),
        onChangeTime: (self, event, isError) => this._onSliderTimeChange(self, isError),
      });
    }
    options.dateMin = this.minValue || "1900-01-01"; // the calendar's own default is 1970
    if (this.maxValue) options.dateMax = this.maxValue;
    if (anchor) {
      options.selectedMonth = anchor.getMonth();
      options.selectedYear = anchor.getFullYear();
    }

    this.calendar = new Calendar(this.calendarElement, options);
    this.calendar.init();
    this.calendarElement.dataset.datePickerMode = this.mode;
    this.calendarElement.toggleAttribute("data-date-picker-day-labels", Object.keys(this.dayLabelsValue).length > 0);
    if (this.captionElement) {
      this.captionElement.hidden = monthsCount > 1;
      this.calendarElement.toggleAttribute("data-date-picker-dropdown-caption", monthsCount === 1);
    }
    this._onCalendarRendered();
  }

  // ---------------------------------------------------------------------------
  // Calendar & time slot events
  // ---------------------------------------------------------------------------

  _onCalendarDateClick(self, event) {
    const clicked = this._parseIsoDate(event?.target?.closest("[data-vc-date]")?.dataset.vcDate);
    if (!clicked) return;

    if (this.mode === "week") {
      this.dates = this._weekRange(clicked);
      queueMicrotask(() => this._syncCalendar({ jump: false }));
      this._render();
      if (this.closeOnSelectValue) this.close({ focusInput: true });
      return;
    }

    if (this.mode === "range") {
      // Our own two-click state, so a previous range or a typed preview never leaks into a new one
      // Contiguous ranges restart on an earlier day, since the days before the start stay pickable
      if (!this.rangeAnchor || (this.contiguousValue && clicked < this.rangeAnchor)) {
        this.rangeAnchor = clicked;
        queueMicrotask(() => {
          this.calendar?.set({ selectedDates: [getDateString(clicked)], ...this._rangeLimits(clicked) }, { dates: true, month: false, year: false, time: false });
          this._onCalendarRendered();
        });
        return;
      }
      this.dates = [this.rangeAnchor, clicked].sort((a, b) => a - b);
      this.rangeAnchor = null;
      queueMicrotask(() => this._syncCalendar({ jump: false }));
      this._render();
      if (this.closeOnSelectValue) this.close({ focusInput: true });
      return;
    }

    if (this.mode === "multiple") {
      const exists = this.dates.some((date) => this._sameDay(date, clicked));
      this.dates = exists ? this.dates.filter((date) => !this._sameDay(date, clicked)) : [...this.dates, clicked].sort((a, b) => a - b);
      queueMicrotask(() => this._syncCalendar({ jump: false }));
      this._render();
      return; // stays open: pick as many as you like
    }

    this.dates = [clicked];
    if (this.mode === "datetime") {
      if (this.time === null) this.time = this._defaultTime();
      this._highlightTimeSlot();
      this._render();
      return; // stay open so a time can be picked
    }
    this._render();
    if (this.closeOnSelectValue) this.close({ focusInput: true });
  }

  _onWeekNumberClick(dateEls) {
    const date = this._parseIsoDate(dateEls?.[0]?.dataset.vcDate);
    if (!date) return;
    this.dates = this._weekRange(date);
    queueMicrotask(() => this._syncCalendar({ jump: false }));
    this._render();
    if (this.closeOnSelectValue) this.close({ focusInput: true });
  }

  // After the calendar shows another month or selection
  _onCalendarRendered() {
    this._markSelectedPeriod();
    this._markCheckoutOnly();
    this._updateCaption();
  }

  // With endOnDisabled, the booked night after the check-in can only end the stay: no price, a hint instead
  _markCheckoutOnly() {
    if (this.mode !== "range" || !this.contiguousValue || !this.endOnDisabledValue || !this.calendarElement) return;
    const checkout = this.rangeAnchor && this._nextDisabledDate(this.rangeAnchor);
    this.calendarElement.querySelectorAll("[data-vc-date]").forEach((dateEl) => {
      const only = dateEl.dataset.vcDate === checkout;
      const button = dateEl.querySelector("[data-vc-date-btn]");
      dateEl.toggleAttribute("data-date-picker-checkout-only", only);
      if (only) button?.setAttribute("title", "Check-out only");
      else if (button?.getAttribute("title") === "Check-out only") button.removeAttribute("title");
    });
  }

  // The calendar marks the month (or year) it shows as selected; mark the value instead,
  // so an empty field shows nothing picked
  _markSelectedPeriod() {
    if ((this.mode !== "month" && this.mode !== "year") || !this.calendarElement) return;
    const selected = this.dates[0];
    const viewingSelectedYear = selected && this.calendar?.context.selectedYear === selected.getFullYear();
    this.calendarElement.querySelectorAll("[data-vc-months-month]").forEach((button) => {
      const isSelected = !!viewingSelectedYear && Number(button.dataset.vcMonthsMonth) === selected.getMonth();
      button.toggleAttribute("data-vc-months-month-selected", isSelected);
      button.setAttribute("aria-selected", String(isSelected));
    });
    if (this.mode !== "year") return;
    this.calendarElement.querySelectorAll("[data-vc-years-year]").forEach((button) => {
      const isSelected = !!selected && Number(button.dataset.vcYearsYear) === selected.getFullYear();
      button.toggleAttribute("data-vc-years-year-selected", isSelected);
      button.setAttribute("aria-selected", String(isSelected));
    });
  }

  _onCalendarMonthClick(self) {
    if (this.mode !== "month") return;
    this.dates = [new Date(self.context.selectedYear, self.context.selectedMonth, 1)];
    this._render();
    if (this.closeOnSelectValue) this.close({ focusInput: true });
  }

  _onCalendarYearClick(self) {
    if (this.mode === "month") return queueMicrotask(() => this._markSelectedPeriod());
    // Day pickers: a year leads to its months, then to the days (the calendar alone would skip the months)
    if (this.mode !== "year") return queueMicrotask(() => this.calendarElement?.querySelector('[data-vc="month"]')?.click());
    this.dates = [new Date(self.context.selectedYear, 0, 1)];
    this._render();
    if (this.closeOnSelectValue) this.close({ focusInput: true });
  }

  _onTimeSlotClick(event) {
    const slot = event.target.closest("[data-minutes]");
    if (!slot) return;
    this.time = Number(slot.dataset.minutes);
    if (this.mode === "datetime" && !this.dates.length) {
      if (!this._isDateAllowed(this._today())) return this._highlightTimeSlot(); // keep the time, wait for a day
      this.dates = [this._today()];
      this._syncCalendar();
    }
    this._highlightTimeSlot();
    this._render();
    if (this.closeOnSelectValue) this.close({ focusInput: true });
  }

  // Sliders: the time changes as you drag, and the popover stays open
  _onSliderTimeChange(self, isError) {
    if (isError) return;
    const { selectedHours, selectedMinutes, selectedKeeping } = self.context;
    let hours = Number(selectedHours) % (selectedKeeping ? 12 : 24);
    if (selectedKeeping === "PM") hours += 12;
    this.time = this._clampTime(hours * 60 + Number(selectedMinutes));
    if (!this.dates.length) {
      if (!this._isDateAllowed(this._today())) return; // keep the time, wait for a day
      this.dates = [this._today()];
      // Showing the day re-renders the calendar, sliders included, which would end the drag:
      // wait until the slider is released ("change") to do it
      this.calendarElement.addEventListener(
        "change",
        () => this.calendar.set({ selectedDates: this._calendarSelection() }, { dates: true, month: false, year: false, time: false }),
        { once: true }
      );
    }
    this._render();
  }

  // 'HH:MM' or 'hh:mm AM' for the calendar's time option
  _sliderTime(minutes) {
    const hours = Math.floor(minutes / 60);
    const mm = String(minutes % 60).padStart(2, "0");
    if (!this.hour12) return `${String(hours).padStart(2, "0")}:${mm}`;
    return `${String(hours % 12 || 12).padStart(2, "0")}:${mm} ${hours < 12 ? "AM" : "PM"}`;
  }

  _onTimeSlotKeydown(event) {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const slots = [...this.timeElement.querySelectorAll("[data-minutes]")];
    const index = slots.indexOf(document.activeElement);
    const next = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: slots.length - 1 }[event.key];
    const target = slots[Math.max(0, Math.min(slots.length - 1, next))];
    if (target) {
      event.preventDefault();
      target.focus();
    }
  }

  _renderTimeSlots() {
    if (!this.timeElement) return;
    const fragment = document.createDocumentFragment();
    const step = Math.max(1, this.minuteStepValue);
    for (let minutes = this._minTime(); minutes <= this._maxTime(); minutes += step) {
      const slot = document.createElement("button");
      slot.type = "button";
      slot.className = CLASSES.timeSlot;
      slot.dataset.minutes = minutes;
      slot.setAttribute("aria-pressed", "false");
      slot.textContent = this._formatTime(minutes);
      fragment.append(slot);
    }
    this.timeElement.replaceChildren(fragment);
    this._highlightTimeSlot();
  }

  _highlightTimeSlot() {
    this.timeElement?.querySelectorAll("[data-minutes]").forEach((slot) => {
      slot.setAttribute("aria-pressed", String(Number(slot.dataset.minutes) === this.time));
    });
  }

  _scrollSelectedSlotIntoView() {
    if (!this.timeElement) return;
    requestAnimationFrame(() => {
      const target =
        this.timeElement.querySelector('[aria-pressed="true"]') ||
        [...this.timeElement.querySelectorAll("[data-minutes]")].find((s) => Number(s.dataset.minutes) >= 9 * 60);
      if (!target) return;
      const list = this.timeElement;
      if (list.scrollWidth > list.clientWidth + 1) list.scrollLeft = target.offsetLeft - list.clientWidth / 2 + target.offsetWidth / 2;
      else list.scrollTop = target.offsetTop - list.clientHeight / 2 + target.offsetHeight / 2;
    });
  }

  // ---------------------------------------------------------------------------
  // Typing
  // ---------------------------------------------------------------------------

  _onInputKeydown(event) {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        this.open();
        requestAnimationFrame(() => this._focusInsidePopover());
        break;
      case "Enter":
        if (this.isEditable && !this._commitTyping({ revert: false })) {
          event.preventDefault(); // keep the text and the error so it can be fixed
          this.open();
          break;
        }
        if (this.isOpen) {
          event.preventDefault();
          this.close();
        }
        break;
      case "Backspace":
      case "Delete":
        if (!this.isEditable) {
          event.preventDefault();
          this.clear();
        }
        break;
    }
  }

  _onInputTyping() {
    if (!this.isEditable) return;
    this.open();
    this.typingPending = true;
    this.rangeAnchor = null;
    const text = this.inputTarget.value.trim();
    if (!text) return this._showFeedback(null);

    const parsed = this._parseText(text);
    if (!parsed) return this._showFeedback(`Invalid ${this.mode === "time" ? "time" : "date"}`, { invalid: true });
    if (!this._isAllowed(parsed)) return this._showFeedback("Not available", { invalid: true });

    // Live preview: move the calendar to what's being typed, commit on Enter or blur
    this._applyParsed(parsed);
    this._syncCalendar();
    this._highlightTimeSlot();
    this._showFeedback(this._describe());
  }

  _showFeedback(message, { invalid = false } = {}) {
    // Only touch aria-invalid when we set it, so an error rendered by your server stays
    if (this.hasInputTarget && (invalid || this.flaggedInvalid)) {
      invalid ? this.inputTarget.setAttribute("aria-invalid", "true") : this.inputTarget.removeAttribute("aria-invalid");
      this.inputTarget.setCustomValidity(invalid ? message : ""); // a form won't submit nonsense either
      this.flaggedInvalid = invalid;
    }
    if (!this.feedbackElement) return;
    this.feedbackElement.hidden = !message;
    if (!message) return;
    this.feedbackElement.dataset.state = invalid ? "invalid" : "valid";
    const text = document.createElement("span");
    text.textContent = message;
    const hint = document.createElement("span");
    hint.className = CLASSES.feedbackHint;
    hint.textContent = invalid ? "" : "Enter ↵";
    this.feedbackElement.replaceChildren(text, hint);
  }

  // A long, unambiguous reading of the current value, e.g. "Friday, December 11, 2026 at 3:00 PM"
  _describe() {
    const [start, end] = this.dates;
    const long = (date) => new Intl.DateTimeFormat(this.locale, { dateStyle: "full" }).format(date);
    switch (this.mode) {
      case "time":
        return this.time === null ? "" : this._formatTime(this.time);
      case "datetime":
        return start ? `${long(start)}, ${this._formatTime(this.time ?? this._defaultTime())}` : "";
      case "range": {
        if (!start) return "";
        const days = parseDates([`${getDateString(start)}:${getDateString(end || start)}`]).length;
        const range = new Intl.DateTimeFormat(this.locale, { dateStyle: "medium" }).formatRange(start, end || start);
        return `${range} · ${days} ${days === 1 ? "day" : "days"}`;
      }
      default:
        return start ? long(start) : "";
    }
  }

  _onFocusOut(event) {
    if (this.element.contains(event.relatedTarget)) return;
    // Picking a month or year redraws the calendar, which removes the focused button: keep it open
    if (!event.relatedTarget && this.popoverElement?.contains(event.target)) {
      requestAnimationFrame(() => {
        if (!this.isOpen || this.element.contains(document.activeElement)) return;
        if (!event.target.isConnected) return this._focusInsidePopover();
        this._onFocusOut({ relatedTarget: document.activeElement, target: document.activeElement });
      });
      return;
    }
    if (this.isEditable) this._commitTyping();
    this.close();
    if (this.keyboardMode) {
      this.keyboardMode = false;
      this._updateInputMode();
    }
  }

  // Esc closes the popover first, wherever focus is, and never a surrounding <dialog>
  _onDocumentKeydown = (event) => {
    if (event.key !== "Escape" || !this.isOpen) return;
    event.preventDefault();
    event.stopPropagation();
    if (this.isEditable) this._commitTyping();
    this.close({ focusInput: true });
  };

  _onDocumentPointerDown = (event) => {
    const popover = this.popoverElement;
    const rect = popover.getBoundingClientRect();
    const onBackdrop =
      event.target === popover &&
      (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom);
    if (!onBackdrop && this.element.contains(event.target)) return;
    if (this.isEditable) this._commitTyping();
    this.close();
  };

  // Returns false when the text can't be used. With `revert`, the last valid value comes back;
  // without it (Enter), the text stays so it can be fixed.
  _commitTyping({ revert = true } = {}) {
    if (!this.typingPending || !this.hasInputTarget) return true;
    const text = this.inputTarget.value.trim();
    const parsed = text ? this._parseText(text) : null;
    const valid = !text || (parsed && this._isAllowed(parsed));
    if (!valid && !revert) return false;
    this.typingPending = false;

    if (!text) {
      this.dates = [];
      this.time = null;
      this._syncCalendar({ jump: false });
      return this._render();
    }

    if (valid) {
      this._applyParsed(parsed);
      this._syncCalendar();
      this._highlightTimeSlot();
      this._render();
      return true;
    }
    // Couldn't make sense of it: put the last valid value back
    this._restoreCommitted();
    this._syncCalendar();
    this._highlightTimeSlot();
    this._render({ silent: true });
    return false;
  }

  _restoreCommitted() {
    this.dates = [...(this.committedDates || [])];
    this.time = this.committedTime ?? null;
  }

  _applyParsed(parsed) {
    if (!parsed) return;
    if (parsed.dates) this.dates = parsed.dates;
    if (parsed.time !== undefined) this.time = parsed.time;
    if (this.mode === "datetime" && this.dates.length && this.time === null) this.time = this._defaultTime();
  }

  _focusInsidePopover() {
    const root = this.popoverElement;
    const target =
      root.querySelector("[data-vc-date-selected] [data-vc-date-btn]") ||
      root.querySelector("[data-vc-months-month-selected], [data-vc-years-year-selected]") ||
      root.querySelector('[aria-pressed="true"][data-minutes]') ||
      root.querySelector("[data-vc-date-today] [data-vc-date-btn]") ||
      root.querySelector('[data-vc-date-btn][tabindex="0"], [data-vc-months-month], [data-vc-years-year], [data-minutes]');
    target?.focus();
  }

  // ---------------------------------------------------------------------------
  // Parsing
  // ---------------------------------------------------------------------------

  // Returns { dates?, time? } or null. Understands ISO, the display format, locale numeric
  // dates (12/05/2026), month names ("Dec 5", "5 December 2026"), times ("2pm", "14:30")
  // and a few words (today, tomorrow, yesterday, now).
  _parseText(text) {
    text = text.trim();
    if (!text) return null;

    if (this.mode === "time") {
      const time = this._parseTime(text);
      return time === null ? null : { time };
    }

    if (this.mode === "range") {
      const phrase = this._parseRangePhrase(text);
      if (phrase) return { dates: phrase };
      const iso = text.match(/^(\d{4}-\d{2}-\d{2})\s*\/\s*(\d{4}-\d{2}-\d{2})$/);
      const parts = iso ? [iso[1], iso[2]] : text.split(/\s+(?:-|to|until|through)\s+|\s*[–—]\s*/i);
      if (parts.length > 2) return null;
      const start = this._parseDate(parts[0]);
      let end = parts[1] ? this._parseDate(parts[1]) : start;
      if (!start || !end) return null;
      // "Dec 20 – Jan 3" means January next year
      if (end < start && !/\d{4}/.test(parts[1])) end = this._addUnit(end, 1, "year");
      return { dates: [start, end].sort((a, b) => a - b) };
    }

    if (this.mode === "datetime") {
      const timeMatch = text.match(/(?:,|\s|at|@)\s*(noon|midnight|\d{1,2}(?:[:.]\d{2})\s*(?:[ap]\.?m?\.?)?|\d{1,2}\s*[ap]\.?m?\.?)\s*$/i);
      const time = timeMatch ? this._parseTime(timeMatch[1]) : undefined;
      const dateText = timeMatch ? text.slice(0, timeMatch.index).replace(/[,\s]*(at|@)?\s*$/i, "") : text;
      if (/^now$/i.test(text)) {
        const now = new Date();
        return { dates: [this._today()], time: now.getHours() * 60 + now.getMinutes() };
      }
      const date = this._parseDate(dateText);
      if (!date || time === null) return null;
      return time === undefined ? { dates: [date] } : { dates: [date], time };
    }

    const date = this._parseDate(text);
    return date ? { dates: [date] } : null;
  }

  _parseDate(text) {
    text = (text || "").trim().replace(/[.,]$/, "");
    if (!text) return null;

    const relative = this._parseRelative(text);
    if (relative) return relative;

    const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (iso) return this._validDate(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));

    const numeric = text.match(/^(\d{1,4})[/.\-](\d{1,2})[/.\-](\d{1,4})$/);
    if (numeric) {
      const order = numeric[1].length === 4 ? ["year", "month", "day"] : this._numericOrder();
      const values = Object.fromEntries(order.map((type, i) => [type, numeric[i + 1]]));
      let year = Number(values.year);
      if (values.year.length <= 2) year += 2000;
      // 31/12/2026 in a month-first locale can only mean one thing
      return (
        this._validDate(year, Number(values.month) - 1, Number(values.day)) ||
        (Number(values.month) > 12 ? this._validDate(year, Number(values.day) - 1, Number(values.month)) : null)
      );
    }

    return this._parseMonthName(text);
  }

  // "Dec 24", "24 December 2026", "Thu, Dec 24, 2026", "December 24th", "24 déc. 2026",
  // "December 2027". Every word has to be a month, a weekday or a small filler word.
  _parseMonthName(text) {
    const words = text.toLowerCase().split(/[^\p{L}\d]+/u).filter(Boolean);
    let month = -1;
    const numbers = [];
    for (const word of words) {
      const number = word.match(/^(\d+)(?:st|nd|rd|th|er|e|º)?$/);
      if (number) {
        numbers.push(number[1]);
        continue;
      }
      const index = this._nameIndex(word, this._names.months);
      if (index >= 0 && month < 0) month = index;
      else if (index < 0 && this._nameIndex(word, this._names.weekdays) < 0 && !FILLER_WORDS.includes(word)) return null;
    }
    if (month < 0 || !numbers.length || numbers.length > 2) return null;

    let day = null;
    let year = null;
    for (const number of numbers) {
      if (number.length === 4 || Number(number) > 31) year ??= Number(number);
      else if (day === null) day = Number(number);
      else year ??= Number(number) + 2000;
    }
    return this._validDate(year ?? this._today().getFullYear(), month, day ?? 1);
  }

  // Month and weekday names in the picker's locale and in English, long and short
  get _names() {
    return (this._nameCache ||= (() => {
      const locales = [...new Set([this.locale, "en-US"])];
      const list = (count, options, dateFor) =>
        Array.from({ length: count }, (_, i) =>
          [...new Set(locales.flatMap((locale) => ["long", "short"].map((style) =>
            new Intl.DateTimeFormat(locale, { [options]: style }).format(dateFor(i)).toLowerCase().replace(/\.$/, ""),
          )))],
        );
      return {
        months: list(12, "month", (i) => new Date(2026, i, 1)),
        weekdays: list(7, "weekday", (i) => new Date(2026, 1, 1 + i)), // Feb 1, 2026 is a Sunday
      };
    })());
  }

  _nameIndex(word, names) {
    if (word.length < 3) return -1;
    return names.findIndex((forms) => forms.some((name) => name === word || (name.length > 3 && name.startsWith(word))));
  }

  // In a range, "this week", "last month", "next 30 days" and friends mean the whole period
  _parseRangePhrase(text) {
    const lower = text.toLowerCase().trim().replace(/\s+/g, " ").replace(/^past /, "last ");
    if (!/^(this|last|next) (week|month|year|\d+ days)$/.test(lower)) return null;
    return this._presetRange(lower.replace(/ /g, "-"));
  }

  // today, tomorrow, yesterday, friday, next friday, last friday, in 3 days, in 2 weeks,
  // 3 days ago, next week, next month, last year, +3d, -2w
  _parseRelative(text) {
    const lower = text.toLowerCase().replace(/\s+/g, " ").trim();
    const today = this._today();
    const words = { today: 0, tod: 0, tomorrow: 1, tmr: 1, tom: 1, yesterday: -1, ...this._relativeDayWords };
    if (lower in words) return this._addDays(today, words[lower]);

    // "friday", "next fri", "last monday", "lundi"
    const weekday = lower.match(/^(next |last |this )?([\p{L}]+)\.?$/u);
    const target = weekday ? this._nameIndex(weekday[2], this._names.weekdays) : -1;
    if (target >= 0) {
      const ahead = (target - today.getDay() + 7) % 7;
      if (weekday[1] === "last ") return this._addDays(today, -((today.getDay() - target + 7) % 7 || 7));
      if (weekday[1] === "next ") return this._addDays(today, ahead || 7);
      return this._addDays(today, ahead);
    }

    const amount = (word) => ({ a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, ten: 10 })[word] ?? Number(word);
    const unit = "(day|week|month|year|d|w|m|y)";
    let match;
    if ((match = lower.match(new RegExp(`^in (\\d+|an?|one|two|three|four|five|six|seven|ten) ${unit}s?$`)))) {
      return this._addUnit(today, amount(match[1]), match[2]);
    }
    if ((match = lower.match(new RegExp(`^(\\d+|an?|one|two|three|four|five|six|seven|ten) ${unit}s? ago$`)))) {
      return this._addUnit(today, -amount(match[1]), match[2]);
    }
    if ((match = lower.match(/^([+-])\s*(\d+)\s*(d|w|m|y)$/))) {
      return this._addUnit(today, Number(match[2]) * (match[1] === "-" ? -1 : 1), match[3]);
    }
    if ((match = lower.match(/^(next|last) (week|month|year)$/))) {
      return this._addUnit(today, match[1] === "next" ? 1 : -1, match[2]);
    }
    return null;
  }

  // The locale's own words for nearby days: "demain", "morgen", "pasado mañana"…
  get _relativeDayWords() {
    if (!this._relativeWordsCache) {
      this._relativeWordsCache = {};
      try {
        const format = new Intl.RelativeTimeFormat(this.locale, { numeric: "auto" });
        for (const days of [-2, -1, 0, 1, 2]) {
          const word = format.format(days, "day").toLowerCase();
          if (!/\d/.test(word)) this._relativeWordsCache[word] = days;
        }
      } catch {}
    }
    return this._relativeWordsCache;
  }

  _addUnit(date, amount, unit) {
    switch (unit[0]) {
      case "d":
        return this._addDays(date, amount);
      case "w":
        return this._addDays(date, amount * 7);
      case "m": {
        const target = new Date(date.getFullYear(), date.getMonth() + amount, 1);
        const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
        return new Date(target.getFullYear(), target.getMonth(), Math.min(date.getDate(), lastDay));
      }
      default:
        return this._addUnit(date, amount * 12, "m");
    }
  }

  _parseTime(text) {
    text = text.trim().toLowerCase();
    if (text === "now") {
      const now = new Date();
      return now.getHours() * 60 + now.getMinutes();
    }
    if (text === "noon") return 12 * 60;
    if (text === "midnight") return 0;

    const match = text.match(/^(\d{1,2})(?:[:.]?(\d{2}))?\s*([ap])?\.?m?\.?$/);
    if (!match) return null;
    let hours = Number(match[1]);
    const minutes = Number(match[2] || 0);
    if (match[3] === "p" && hours < 12) hours += 12;
    if (match[3] === "a" && hours === 12) hours = 0;
    if (hours > 23 || minutes > 59) return null;
    return hours * 60 + minutes;
  }

  _numericOrder() {
    return (this._order ||= new Intl.DateTimeFormat(this.locale, { year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(new Date(2026, 11, 25))
      .map((part) => part.type)
      .filter((type) => ["year", "month", "day"].includes(type)));
  }

  _isAllowed({ dates, time }) {
    if (time !== undefined && time !== null && (time < this._minTime() || time > this._maxTime())) return false;
    const contiguous = this.mode === "range" && this.contiguousValue;
    const [start, end] = dates || [];
    // With endOnDisabled, a range may end on the first disabled date after its start
    const disabledEnd = contiguous && this.endOnDisabledValue && start && end && end > start && this._nextDisabledDate(start) === getDateString(end);
    const checked = disabledEnd ? [start] : dates || [];
    if (!checked.every((date) => this._isDateAllowed(date))) return false;
    return !(contiguous && end && !disabledEnd && this._crossesDisabledDate(start, end));
  }

  // Contiguous ranges: once the first day is picked, the days after the next disabled date
  // can't be picked (with endOnDisabled, that date itself can, as the check-out).
  // No anchor puts the calendar's own limits back.
  _rangeLimits(anchor) {
    if (this.mode !== "range" || !this.contiguousValue) return {};
    const limits = { displayDateMax: this.maxValue || "2470-12-31", disableDates: this.disabledDatesValue };
    const next = anchor && this._nextDisabledDate(anchor);
    if (!next) return limits;
    if (this.endOnDisabledValue) {
      limits.disableDates = [...this._disabledDateSet].filter((date) => date !== next);
      if (next < limits.displayDateMax) limits.displayDateMax = next;
    } else {
      const before = this._parseIsoDate(next);
      before.setDate(before.getDate() - 1);
      if (getDateString(before) < limits.displayDateMax) limits.displayDateMax = getDateString(before);
    }
    return limits;
  }

  _nextDisabledDate(anchor) {
    const after = [...this._disabledDateSet].filter((date) => date > getDateString(anchor)).sort();
    return after[0] || null;
  }

  // A typed range that runs over a disabled date, like 9 to 17 with the 12th booked
  _crossesDisabledDate(start, end) {
    return parseDates([`${getDateString(start)}:${getDateString(end)}`]).some((date) => this._disabledDateSet.has(date));
  }

  // "2026-12-24:2026-12-26" expanded to every day, by the calendar's own helper
  get _disabledDateSet() {
    return (this._disabledDates ||= new Set(parseDates(this.disabledDatesValue.map(String))));
  }

  get _enabledDateSet() {
    return (this._enabledDates ||= new Set(parseDates(this.enabledDatesValue.map(String))));
  }

  // Events become the calendar's popups: a dot under the day, the text on hover and in the day's label
  _eventPopups() {
    const entries = Object.entries(this.eventsValue);
    if (!entries.length) return null;
    return Object.fromEntries(entries.map(([dates, text]) => [dates, { modifier: "has-event", html: this._escapeHtml(String(text)) }]));
  }

  // Runs for every day the calendar draws, so the label is added once per day element
  _addDayLabel(dateEl) {
    const text = this.dayLabelsValue[dateEl.dataset.vcDate];
    const button = dateEl.querySelector("[data-vc-date-btn]");
    if (text == null || !button || button.querySelector("[data-date-picker-day-label]")) return;
    const label = document.createElement("span");
    label.dataset.datePickerDayLabel = "";
    label.textContent = String(text);
    button.append(label);
    button.setAttribute("aria-label", `${button.getAttribute("aria-label") || ""}, ${text}`);
  }

  _escapeHtml(text) {
    return text.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }

  _isDateAllowed(date) {
    const min = this._parseIsoDate(this.minValue);
    const max = this._parseIsoDate(this.maxValue);
    if (min && date < min) return false;
    if (max && date > max) return false;
    if (this.disabledWeekdaysValue.map(Number).includes(date.getDay())) return false;
    if (this.enabledDatesValue.length && !this._enabledDateSet.has(getDateString(date))) return false;
    return !this._disabledDateSet.has(getDateString(date));
  }

  // ---------------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------------

  _render({ silent = false } = {}) {
    this.typingPending = false;
    const iso = this._isoValue();
    const display = this._displayValue();

    if (this.hasInputTarget) this.inputTarget.value = display;
    this._showFeedback(null);
    if (this.hasHiddenInputTarget) this.hiddenInputTarget.value = iso;
    if (this.hasStartInputTarget) this.startInputTarget.value = this.dates[0] ? getDateString(this.dates[0]) : "";
    if (this.hasEndInputTarget) this.endInputTarget.value = this.dates[1] ? getDateString(this.dates[1]) : "";
    if (this.arrayFieldName) this._renderArrayFields();
    this.outputTargets.forEach((el) => (el.textContent = iso || el.dataset.empty || "—"));
    this._updatePresets();

    const changed = iso !== this.committedIso;
    this.committedIso = iso;
    this.committedDates = [...this.dates];
    this.committedTime = this.time;
    if (silent || !changed) return;

    this._clearServerError();
    const changeTarget = this.hasHiddenInputTarget ? this.hiddenInputTarget : this.input;
    changeTarget?.dispatchEvent(new Event("change", { bubbles: true }));
    this.dispatch("change", { detail: { value: iso, display, dates: [...this.dates], time: this._timeString(this.time) } });
  }

  // An error your server rendered (data-date-picker-target="error") describes the value that was
  // submitted: once a new value is picked it no longer applies, so hide it and unmark the input
  _clearServerError() {
    if (!this.errorTargets.some((error) => !error.hidden)) return;
    const ids = this.errorTargets.map((error) => error.id).filter(Boolean);
    this.errorTargets.forEach((error) => (error.hidden = true));
    if (!this.hasInputTarget || this.flaggedInvalid) return;
    this.serverError = { invalid: this.inputTarget.getAttribute("aria-invalid"), describedBy: this.inputTarget.getAttribute("aria-describedby") };
    this.inputTarget.removeAttribute("aria-invalid");
    const describedBy = (this.inputTarget.getAttribute("aria-describedby") || "").split(" ").filter((id) => id && !ids.includes(id));
    describedBy.length ? this.inputTarget.setAttribute("aria-describedby", describedBy.join(" ")) : this.inputTarget.removeAttribute("aria-describedby");
  }

  _restoreServerError() {
    if (!this.serverError) return;
    this.errorTargets.forEach((error) => (error.hidden = false));
    const { invalid, describedBy } = this.serverError;
    if (invalid) this.inputTarget.setAttribute("aria-invalid", invalid);
    if (describedBy) this.inputTarget.setAttribute("aria-describedby", describedBy);
    this.serverError = null;
  }

  _renderArrayFields() {
    this.element.querySelectorAll("[data-date-picker-array-field]").forEach((field) => field.remove());
    // The empty one makes "no dates" submit as an empty list instead of leaving the param out
    const values = ["", ...this.dates.map((date) => getDateString(date))];
    const fields = values.map((value) => {
      const field = document.createElement("input");
      Object.assign(field, { type: "hidden", name: this.arrayFieldName, value });
      field.setAttribute("data-date-picker-array-field", "");
      return field;
    });
    this.inputTarget.after(...fields);
  }

  _isoValue() {
    const [start, end] = this.dates;
    switch (this.mode) {
      case "time":
        return this.time === null ? "" : this._timeString(this.time);
      case "datetime":
        return start ? `${getDateString(start)}T${this._timeString(this.time ?? this._defaultTime())}` : "";
      case "range":
        return start ? `${getDateString(start)}/${getDateString(end || start)}` : "";
      case "multiple":
        return this.dates.map((date) => getDateString(date)).join(",");
      case "week": {
        if (!start) return "";
        const { year, week } = getWeekNumber(getDateString(start), 1);
        return `${year}-W${String(week).padStart(2, "0")}`;
      }
      case "month":
        return start ? getDateString(start).slice(0, 7) : "";
      case "year":
        return start ? String(start.getFullYear()) : "";
      default:
        return start ? getDateString(start) : "";
    }
  }

  _displayValue() {
    const [start, end] = this.dates;
    switch (this.mode) {
      case "time":
        return this.time === null ? "" : this._formatTime(this.time);
      case "datetime":
        return start ? `${this._formatDate(start)}, ${this._formatTime(this.time ?? this._defaultTime())}` : "";
      case "range":
        if (!start) return "";
        return !end || this._sameDay(start, end) ? this._formatDate(start) : `${this._formatDate(start)} – ${this._formatDate(end)}`;
      case "multiple": {
        // "Dec 1, Dec 5, Dec 9 +2"
        const sameYear = this.dates.every((date) => date.getFullYear() === this._today().getFullYear());
        const short = new Intl.DateTimeFormat(this.locale, { month: "short", day: "numeric", year: sameYear ? undefined : "numeric" });
        const shown = this.dates.slice(0, 3).map((date) => short.format(date)).join(", ");
        return this.dates.length > 3 ? `${shown} +${this.dates.length - 3}` : shown;
      }
      case "week": {
        if (!start) return "";
        const range = new Intl.DateTimeFormat(this.locale, { month: "short", day: "numeric", year: "numeric" }).formatRange(start, end);
        return `Week ${getWeekNumber(getDateString(start), 1).week} · ${range}`;
      }
      case "month":
        return start ? new Intl.DateTimeFormat(this.locale, { month: "long", year: "numeric" }).format(start) : "";
      case "year":
        return start ? String(start.getFullYear()) : "";
      default:
        return start ? this._formatDate(start) : "";
    }
  }

  get format() {
    return this.formatValue || "medium";
  }

  _formatDate(date) {
    const styles = ["short", "medium", "long", "full"];
    if (styles.includes(this.format)) return new Intl.DateTimeFormat(this.locale, { dateStyle: this.format }).format(date);
    if (this.format === "iso") return getDateString(date);

    const pad = (n) => String(n).padStart(2, "0");
    const name = (options) => new Intl.DateTimeFormat(this.locale, options).format(date);
    const tokens = {
      yyyy: date.getFullYear(),
      yy: String(date.getFullYear()).slice(-2),
      MMMM: name({ month: "long" }),
      MMM: name({ month: "short" }),
      MM: pad(date.getMonth() + 1),
      M: date.getMonth() + 1,
      dd: pad(date.getDate()),
      d: date.getDate(),
      EEEE: name({ weekday: "long" }),
      EEE: name({ weekday: "short" }),
    };
    return this.format.replace(/yyyy|yy|MMMM|MMM|MM|M|dd|d|EEEE|EEE/g, (token) => tokens[token]);
  }

  _formatTime(minutes) {
    const date = new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60);
    return new Intl.DateTimeFormat(this.locale, { hour: "numeric", minute: "2-digit", hour12: this.hour12 }).format(date);
  }

  _syncCalendar({ jump = true } = {}) {
    if (!this.calendar) return;
    const options = { selectedDates: this._calendarSelection(), ...this._rangeLimits(null) };
    const anchor = this.dates[0];
    if (jump && anchor) {
      options.selectedMonth = anchor.getMonth();
      options.selectedYear = anchor.getFullYear();
    }
    if (this.timeSliders) options.selectedTime = this._sliderTime(this.time ?? this._defaultTime());
    this.calendar.set(options, { dates: true, month: jump && !!anchor, year: jump && !!anchor, time: this.timeSliders });
    this._onCalendarRendered();
  }

  _calendarSelection() {
    const [start, end] = this.dates;
    if (!start || this.mode === "month" || this.mode === "year") return [];
    if (this.mode === "multiple") return this.dates.map((date) => getDateString(date));
    if ((this.mode === "range" || this.mode === "week") && end) return [`${getDateString(start)}:${getDateString(end)}`];
    return [getDateString(start)];
  }

  _updatePresets() {
    const [start, end] = this.dates;
    this.element.querySelectorAll("[data-date-picker-preset-param]").forEach((button) => {
      const range = this._presetRange(button.dataset.datePickerPresetParam);
      const active = !!(range && start && this._sameDay(range[0], start) && this._sameDay(range[1], end || start));
      button.setAttribute("aria-pressed", String(active));
    });
  }

  // ---------------------------------------------------------------------------
  // Phones: bottom sheet. A tap opens the calendar without the keyboard; tapping the
  // input again (or the keyboard button) switches to typing.
  // ---------------------------------------------------------------------------

  get isSheet() {
    return !this.inlineValue && this.smallScreen.matches;
  }

  get isTouchSheet() {
    return this.isSheet && this.coarsePointer.matches && this.isEditable && this.hasInputTarget;
  }

  showKeyboard() {
    if (!this.input || !this.isEditable) return;
    this.close();
    this.input.blur();
    this.keyboardMode = true;
    this._restoreInputMode();
    this.input.focus();
    this.input.select(); // typing replaces the current value
  }

  _onInputClick() {
    if (this.keyboardMode) return;
    if (this.isOpen && this.isTouchSheet) return this.showKeyboard();
    this.open();
  }

  _onScreenChange() {
    if (this.isOpen) this.close();
    if (this.monthsValue > 1) this._initCalendar();
    this._updateInputMode();
  }

  // inputmode="none" keeps the on-screen keyboard down while the sheet is up
  _updateInputMode() {
    if (!this.input) return;
    if (this.isTouchSheet && !this.keyboardMode) this.input.setAttribute("inputmode", "none");
    else this._restoreInputMode();
  }

  _restoreInputMode() {
    if (!this.input) return;
    if (this.originalInputMode == null) this.input.removeAttribute("inputmode");
    else this.input.setAttribute("inputmode", this.originalInputMode);
  }

  // Locks the element whose overflow drives the page scroll. That's <body> while <html> keeps
  // overflow: visible (body's overflow then applies to the window): setting <html> instead would
  // turn <body> into its own scroll box and unstick sticky headers.
  _lockScroll() {
    if (this.scrollLocked) return;
    this.scrollLocked = true;
    const html = document.documentElement;
    this.scrollLockElement = getComputedStyle(html).overflow === "visible" ? document.body : html;
    this.previousOverflow = this.scrollLockElement.style.overflow;
    this.scrollLockElement.style.overflow = "hidden";
  }

  _unlockScroll() {
    if (!this.scrollLocked) return;
    this.scrollLocked = false;
    this.scrollLockElement.style.overflow = this.previousOverflow;
    this.scrollLockElement = null;
  }

  // Drag the header down to dismiss
  _onSheetDragStart(event) {
    if (!this.isOpen || event.button !== 0 || event.target.closest("button")) return;
    const header = this.sheetHeader;
    const popover = this.popoverElement;
    const startY = event.clientY;
    const startTime = event.timeStamp;
    let distance = 0;

    header.setPointerCapture(event.pointerId);
    popover.style.transition = "none";
    const move = (moveEvent) => {
      distance = Math.max(0, moveEvent.clientY - startY);
      popover.style.translate = `0 ${distance}px`;
    };
    const end = (endEvent) => {
      header.removeEventListener("pointermove", move);
      header.removeEventListener("pointerup", end);
      header.removeEventListener("pointercancel", end);
      popover.style.transition = "";
      popover.style.translate = "";
      const velocity = distance / Math.max(1, endEvent.timeStamp - startTime);
      if (endEvent.type === "pointerup" && (distance > 80 || velocity > 0.5)) this.close({ focusInput: true });
    };
    header.addEventListener("pointermove", move);
    header.addEventListener("pointerup", end);
    header.addEventListener("pointercancel", end);
  }

  _setExpanded(expanded) {
    this.input?.setAttribute("aria-expanded", String(expanded));
    this.toggleTargets.forEach((toggle) => toggle.setAttribute("aria-expanded", String(expanded)));
  }

  // ---------------------------------------------------------------------------
  // Positioning (Floating UI). The popover lives in the top layer, so it's never
  // clipped by overflow and always sits above modals.
  // ---------------------------------------------------------------------------

  _startPositioning() {
    const reference = this.hasInputTarget ? this.inputTarget : this.element;
    const popover = this.popoverElement;
    this._stopPositioning();
    this.cleanupPositioning = autoUpdate(reference, popover, () => {
      computePosition(reference, popover, {
        placement: this.placementValue,
        strategy: "fixed",
        middleware: [
          offset(6),
          flip({ padding: 8 }),
          shift({ padding: 8 }),
          // Short viewports: the popover scrolls instead of running off screen
          size({ padding: 8, apply: ({ availableHeight }) => (popover.style.maxHeight = `${Math.max(availableHeight, 120)}px`) }),
        ],
      }).then(({ x, y, placement }) => {
        const [side, align = "center"] = placement.split("-");
        const rtl = getComputedStyle(popover).direction === "rtl";
        const vertical = { bottom: "top", top: "bottom" }[side] || "center";
        const horizontal = { start: rtl ? "right" : "left", end: rtl ? "left" : "right", center: "center" }[align];
        popover.dataset.side = side; // for side-aware styling: data-[side=top]:…
        Object.assign(popover.style, {
          position: "fixed",
          left: `${x}px`,
          top: `${y}px`,
          right: "auto",
          bottom: "auto",
          transformOrigin: ["top", "bottom"].includes(side) ? `${vertical} ${horizontal}` : `${side === "left" ? "right" : "left"} center`,
        });
      });
    });
  }

  _stopPositioning() {
    this.cleanupPositioning?.();
    this.cleanupPositioning = null;
  }

  // ---------------------------------------------------------------------------
  // Date helpers (all dates are local midnight)
  // ---------------------------------------------------------------------------

  _today() {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  _addDays(date, days) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
  }

  _uniqueSorted(dates) {
    return [...new Map(dates.map((date) => [date.getTime(), date])).values()].sort((a, b) => a - b);
  }

  _sameDay(a, b) {
    return !!a && !!b && a.getTime() === b.getTime();
  }

  _parseIsoDate(value) {
    const match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    return match ? this._validDate(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
  }

  _validDate(year, month, day) {
    const date = new Date(year, month, day);
    return date.getFullYear() === year && date.getMonth() === month && date.getDate() === day ? date : null;
  }

  _timeString(minutes) {
    if (minutes === null || minutes === undefined) return null;
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  }

  _minutesFrom(value, fallback) {
    const time = this._parseTime(value || "");
    return time === null ? fallback : time;
  }

  _minTime() {
    return this._minutesFrom(this.minTimeValue, 0);
  }

  _maxTime() {
    return this._minutesFrom(this.maxTimeValue, 23 * 60 + 59);
  }

  _clampTime(minutes) {
    return Math.min(Math.max(minutes, this._minTime()), this._maxTime());
  }

  _defaultTime() {
    const preferred = Math.ceil((9 * 60 - this._minTime()) / this.minuteStepValue) * this.minuteStepValue + this._minTime();
    return this._clampTime(Math.max(preferred, this._minTime()));
  }

  _firstWeekday() {
    if (this.firstWeekdayValue >= 0) return this.firstWeekdayValue % 7;
    try {
      const info = new Intl.Locale(this.locale);
      const firstDay = (info.getWeekInfo?.() || info.weekInfo)?.firstDay;
      if (firstDay) return firstDay % 7;
    } catch {}
    return 0;
  }

  // Week mode uses ISO weeks (Monday first); presets follow the locale's first day
  _weekRange(date, firstDay = 1) {
    const start = this._addDays(date, -((date.getDay() - firstDay + 7) % 7));
    return [start, this._addDays(start, 6)];
  }

  _dateFromIsoWeek(year, week) {
    const jan4 = new Date(year, 0, 4);
    const weekOneMonday = this._addDays(jan4, -((jan4.getDay() + 6) % 7));
    return this._addDays(weekOneMonday, (week - 1) * 7);
  }

  _presetRange(preset) {
    const today = this._today();
    const relative = String(preset).match(/^(last|next)-(\d+)-days$/);
    if (relative) {
      const days = Number(relative[2]) - 1;
      return relative[1] === "last" ? [this._addDays(today, -days), today] : [today, this._addDays(today, days)];
    }
    const y = today.getFullYear();
    const m = today.getMonth();
    const week = (offset) => this._weekRange(this._addDays(today, offset * 7), this._firstWeekday());
    const ranges = {
      today: [today, today],
      yesterday: [this._addDays(today, -1), this._addDays(today, -1)],
      tomorrow: [this._addDays(today, 1), this._addDays(today, 1)],
      "this-week": week(0),
      "last-week": week(-1),
      "next-week": week(1),
      "this-month": [new Date(y, m, 1), new Date(y, m + 1, 0)],
      "last-month": [new Date(y, m - 1, 1), new Date(y, m, 0)],
      "next-month": [new Date(y, m + 1, 1), new Date(y, m + 2, 0)],
      "this-year": [new Date(y, 0, 1), new Date(y, 11, 31)],
      "last-year": [new Date(y - 1, 0, 1), new Date(y - 1, 11, 31)],
      "next-year": [new Date(y + 1, 0, 1), new Date(y + 1, 11, 31)],
    };
    return ranges[preset] || null;
  }

  _todayLabel() {
    return { week: "This week", month: "This month", year: "This year", time: "Now", datetime: "Now" }[this.mode] || "Today";
  }

  _dialogLabel() {
    return { time: "Choose a time", range: "Choose a date range", multiple: "Choose dates", week: "Choose a week", month: "Choose a month", year: "Choose a year" }[this.mode] || "Choose a date";
  }
}
