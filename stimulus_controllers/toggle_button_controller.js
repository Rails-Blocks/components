import { Controller } from "@hotwired/stimulus";

// Toggle Button
//
// One controller for a standalone two-state button and for toggle groups.
// State lives in `aria-pressed`, so style it with Tailwind's `aria-pressed:` variants.
// In a `role="radiogroup"` (one item always selected), items are `role="radio"` and the
// state lives in `aria-checked` instead: style those with `aria-checked:` variants.
//
// Standalone toggle:
//   <button type="button" aria-pressed="false"
//           data-controller="toggle-button" data-action="toggle-button#toggle">
//
// Toggle group (one tab stop, arrow keys move focus between items):
//   <div role="toolbar" aria-label="Text style"
//        data-controller="toggle-button" data-toggle-button-multiple-value="true">
//     <button type="button" value="bold" aria-pressed="false"
//             data-toggle-button-target="item" data-action="toggle-button#toggle">
//   </div>
//
// Radio group (single choice, one item always selected; arrow keys move and select):
//   <div role="radiogroup" aria-label="Text alignment" data-controller="toggle-button">
//     <button type="button" role="radio" value="left" aria-checked="true"
//             data-toggle-button-target="item" data-action="toggle-button#toggle">
//   </div>
//
// From your own code (no change event, like setting a checkbox from JavaScript):
//   const toggle = application.getControllerForElementAndIdentifier(element, "toggle-button");
//   toggle.press("week"); toggle.release("bold"); toggle.press(); // no value: standalone toggle
// Or set aria-pressed / aria-checked yourself: the group rules still apply.
export default class extends Controller {
  static targets = ["item", "indicator", "input"];

  static values = {
    multiple: { type: Boolean, default: false }, // Groups: allow several pressed items
    required: { type: Boolean, default: false }, // Groups: keep at least one item pressed
  };

  connect() {
    this.items.forEach((item) => this.prepare(item));

    if (this.isGroup) {
      this.updateTabStop();
      this.onKeydown = this.navigate.bind(this);
      this.element.addEventListener("keydown", this.onKeydown);
    }

    if (this.hasIndicatorTarget) {
      this.moveIndicator({ animate: false });
      this.resizeObserver = new ResizeObserver(() => this.moveIndicator({ animate: false }));
      this.resizeObserver.observe(this.element);
    }

    // Stay in sync when something else rewrites the markup (Turbo morphs, other scripts).
    // A morph also drops the tabindex values set here, which would turn every item into a tab stop.
    this.mutationObserver = new MutationObserver((records) => this.observe(records));
    this.mutationObserver.observe(this.element, {
      attributes: true,
      subtree: true,
      attributeFilter: ["aria-pressed", "aria-checked", "style", "tabindex", "disabled"],
    });

    this.syncInput();
    this.warnAboutSetup();
    this.ready = true;
  }

  // Items added or removed later (Turbo Streams, client-side rendering) join the group.
  itemTargetConnected(item) {
    this.prepare(item);
    if (this.ready) this.refresh();
  }

  itemTargetDisconnected() {
    if (this.ready) this.refresh();
  }

  disconnect() {
    this.ready = false;
    if (this.onKeydown) this.element.removeEventListener("keydown", this.onKeydown);
    this.resizeObserver?.disconnect();
    this.mutationObserver?.disconnect();
  }

  // Action: press or release the clicked item.
  toggle(event) {
    const item = event.currentTarget;
    // Keyboard presses (event.detail === 0) jump straight to the new state: no waiting on motion.
    this.userChange(item, !this.isPressed(item), { animate: event.detail > 0 });
  }

  // Public API: press an item by value (or the standalone toggle when no value is given).
  // Also works as an action: data-action="toggle-button#press" data-toggle-button-value-param="week"
  press(value) {
    this.setByValue(value, true);
  }

  // Public API: release an item by value. A required group keeps its last pressed item.
  release(value) {
    this.setByValue(value, false);
  }

  // Roving focus: arrows, Home and End move between enabled items. Space/Enter toggle natively.
  // In a radio group the arrows also select, like native radio buttons.
  navigate(event) {
    // Leave browser and OS shortcuts (Alt+Left to go back, Cmd+Arrow) alone.
    if (event.altKey || event.ctrlKey || event.metaKey) return;

    const items = this.enabledItems;
    const index = items.indexOf(document.activeElement);
    if (index === -1) return;

    const rtl = getComputedStyle(this.element).direction === "rtl";
    const steps = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: 1, ArrowUp: -1 };

    let next;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    else if (event.key in steps) next = (index + steps[event.key] + items.length) % items.length;
    else return;

    event.preventDefault();
    this.setTabStop(items[next]);
    items[next].focus();
    if (this.isRadioGroup && !this.isPressed(items[next])) this.userChange(items[next], true, { animate: false });
  }

  // Someone else changed the state (a script, a Turbo morph): apply the single-select rule, then re-sync.
  observe(records) {
    if (this.isSingle) {
      const pressed = records
        .filter((record) => record.attributeName === this.stateAttribute(record.target))
        .map((record) => record.target)
        .filter((item) => this.itemTargets.includes(item) && this.isPressed(item))
        .at(-1);
      if (pressed) this.itemTargets.forEach((other) => other !== pressed && this.setPressed(other, false));
    }
    this.refresh();
  }

  // Re-reads the DOM after an outside change. A no-op after our own updates.
  refresh() {
    if (this.isGroup) this.updateTabStop();
    this.syncInput();
    if (!this.hasIndicatorTarget) return;

    const item = this.pressedItems[0];
    const stale = item !== this.indicatorItem || (item && !this.indicatorTarget.style.width);
    if (stale) this.moveIndicator({ animate: false });
  }

  // A change made by the user: apply it, sync the hidden input and announce it.
  userChange(item, pressed, { animate }) {
    if (!this.apply(item, pressed, { animate })) return;

    if (this.isGroup) this.setTabStop(item);
    this.syncInput({ notify: true });
    this.dispatch("change", { detail: { item, pressed, value: item.value, values: this.values } });
  }

  // Sets one item and enforces the group rules. Returns false when the rules refuse the change.
  apply(item, pressed, { animate = false } = {}) {
    // A required group never ends up empty.
    if (!pressed && this.isRequired && this.isPressed(item) && this.pressedItems.length === 1) return false;

    if (this.isSingle && pressed) {
      this.items.forEach((other) => this.setPressed(other, other === item));
    } else {
      this.setPressed(item, pressed);
    }

    if (this.hasIndicatorTarget) this.moveIndicator({ animate });
    return true;
  }

  setByValue(valueOrEvent, pressed) {
    const fromAction = valueOrEvent instanceof Event;
    const value = fromAction ? valueOrEvent.params.value : valueOrEvent;
    const item = this.isGroup ? this.itemTargets.find((candidate) => candidate.value === String(value)) : this.element;

    if (!item) {
      console.warn(`[toggle-button] No item with value "${value}".`, this.element);
      return;
    }

    // From an action it is a user change (change event, form notified); from code it is silent.
    if (fromAction) {
      this.userChange(item, pressed, { animate: valueOrEvent.detail > 0 });
    } else if (this.apply(item, pressed)) {
      this.syncInput();
    }
  }

  // Slides the optional indicator under the pressed item (single-select groups).
  moveIndicator({ animate }) {
    const indicator = this.indicatorTarget;
    const item = this.pressedItems[0];
    this.indicatorItem = item;

    if (!item) {
      indicator.style.opacity = "0";
      return;
    }

    // Jump (don't slide) on first paint, on resize, and when reappearing.
    const jump = !animate || indicator.style.opacity === "0";
    if (jump) indicator.style.transition = "none";

    indicator.style.width = `${item.offsetWidth}px`;
    indicator.style.height = `${item.offsetHeight}px`;
    indicator.style.translate = `${item.offsetLeft}px ${item.offsetTop}px`;
    indicator.style.opacity = "1";

    if (jump) {
      indicator.offsetWidth; // Flush styles so the jump is not animated
      indicator.style.transition = "";
    }
  }

  // Mirrors the state into an optional hidden input so it submits with a form.
  // Standalone: "1" or "0". Group: pressed values joined with commas.
  syncInput({ notify = false } = {}) {
    if (!this.hasInputTarget) return;

    const value = this.isGroup ? this.values.join(",") : this.isPressed(this.element) ? "1" : "0";
    if (this.inputTarget.value === value) return;

    this.inputTarget.value = value;
    if (notify) this.inputTarget.dispatchEvent(new Event("change", { bubbles: true }));
  }

  setPressed(item, pressed) {
    const value = pressed ? "true" : "false";
    const attribute = this.stateAttribute(item);
    // Only write real changes: the mutation observer reacts to every write.
    if (item.getAttribute(attribute) !== value) item.setAttribute(attribute, value);
  }

  // Radios keep their state in aria-checked, every other toggle in aria-pressed.
  stateAttribute(item) {
    return item.getAttribute("role") === "radio" ? "aria-checked" : "aria-pressed";
  }

  // Setup warnings: common mistakes that are easy to miss because nothing visibly breaks.
  warnAboutSetup() {
    const warn = (message, element = this.element) => console.warn(`[toggle-button] ${message}`, element);
    const named = (element) =>
      element.hasAttribute("aria-label") || element.hasAttribute("aria-labelledby") || element.textContent.trim() !== "";

    this.items.forEach((item) => {
      if (item.tagName !== "BUTTON") warn("Toggles must be <button type=\"button\"> elements.", item);
      else if (item.type !== "button") warn('Add type="button" so the toggle does not submit its form.', item);
      if (!named(item)) warn('Icon-only toggles need an aria-label (for example "Bold").', item);
    });

    if (this.isGroup) {
      if (!this.element.hasAttribute("aria-label") && !this.element.hasAttribute("aria-labelledby")) {
        warn('Give the group an aria-label (for example "Text formatting") so screen readers can name it.');
      }
      if (this.itemTargets.some((item) => !item.value)) {
        warn("Give every item a value attribute: it is what the change event and the hidden input report.");
      }
      if (this.isRadioGroup && this.multipleValue) {
        warn('A radiogroup has one selected item; remove data-toggle-button-multiple-value or use role="toolbar".');
      }
      if (this.isRadioGroup && this.itemTargets.some((item) => item.getAttribute("role") !== "radio")) {
        warn('Items of a role="radiogroup" need role="radio" and aria-checked (not aria-pressed).');
      }
      if (!this.isRadioGroup && this.itemTargets.some((item) => item.getAttribute("role") === "radio")) {
        warn('role="radio" items belong in a role="radiogroup" wrapper.');
      }
      if (this.multipleValue && this.hasIndicatorTarget) {
        warn("The indicator follows a single pressed item; remove data-toggle-button-multiple-value or the indicator.");
      }
    } else if (this.requiredValue || this.multipleValue) {
      warn('"required" and "multiple" only apply to groups. Add item targets, or remove the values.');
    }

    if (this.hasIndicatorTarget && getComputedStyle(this.element).position === "static") {
      warn('The group must be positioned (add "relative") so the indicator lines up with the items.');
    }
  }

  prepare(item) {
    if (!item.hasAttribute(this.stateAttribute(item))) item.setAttribute(this.stateAttribute(item), "false");
  }

  // Keeps exactly one enabled item in the tab order: the current one if it is still usable,
  // otherwise the first pressed item, otherwise the first enabled item.
  updateTabStop() {
    const enabled = this.enabledItems;
    const current = enabled.find((item) => item.getAttribute("tabindex") === "0");
    this.setTabStop(current || enabled.find((item) => this.isPressed(item)) || enabled[0]);
  }

  setTabStop(active) {
    if (!active) return;
    this.items.forEach((item) => {
      const tabindex = item === active ? "0" : "-1";
      // Only write real changes: the mutation observer would otherwise loop forever.
      if (item.getAttribute("tabindex") !== tabindex) item.setAttribute("tabindex", tabindex);
    });
  }

  isPressed(item) {
    return item.getAttribute(this.stateAttribute(item)) === "true";
  }

  get isGroup() {
    return this.hasItemTarget;
  }

  get isRadioGroup() {
    return this.isGroup && this.element.getAttribute("role") === "radiogroup";
  }

  get isSingle() {
    return this.isGroup && !this.multipleValue;
  }

  // A radio group always keeps one item selected.
  get isRequired() {
    return this.requiredValue || this.isRadioGroup;
  }

  get items() {
    return this.isGroup ? this.itemTargets : [this.element];
  }

  get enabledItems() {
    return this.items.filter((item) => !item.disabled);
  }

  get pressedItems() {
    return this.items.filter((item) => this.isPressed(item));
  }

  get values() {
    return this.pressedItems.map((item) => item.value);
  }
}
