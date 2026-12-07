import { Controller } from "@hotwired/stimulus";

// Rating
//
// A rating input is a group of native radio buttons, so it submits a value in
// any form, works without JavaScript, and gets arrow keys and screen reader
// support for free. The star fill and the hover preview are pure CSS.
//
// This controller only adds what CSS cannot do:
//
//   1. Clearing - click the selected option again, or press Backspace or
//                 Delete, to remove the rating. Add an <input type="hidden">
//                 with the same name and an empty value before the radios so
//                 the param is still sent once cleared.
//   2. Label    - shows the name of the hovered or selected option ("Great")
//                 in an optional "label" target.
//
// Read-only ratings are plain HTML and do not need this controller.
export default class extends Controller {
  static targets = ["label"];

  static values = {
    // Whether clicking the selected option again clears the rating.
    clearable: { type: Boolean, default: true },
    // Text shown in the label target when nothing is selected.
    placeholder: { type: String, default: "" },
  };

  connect() {
    this.selectedValue = this.checkedInput?.value ?? "";
    this.render();
  }

  // ---- Actions -------------------------------------------------------------

  // click->rating#toggle on the element. Clicking a label also clicks its
  // radio, so only the click on the radio itself is handled.
  toggle(event) {
    const input = event.target;
    if (!this.isRadio(input)) return;

    if (this.clearableValue && input.value === this.selectedValue) this.clear();
  }

  // keydown->rating#keydown on the element: Backspace or Delete clears.
  keydown(event) {
    if (!this.clearableValue || !this.isRadio(event.target)) return;
    if (event.key !== "Backspace" && event.key !== "Delete") return;

    event.preventDefault();
    this.clear();
  }

  // Unchecks the selected option. Also usable as an action on a reset button.
  clear() {
    const input = this.checkedInput;
    if (!input) return;

    // Unchecking a radio from script does not fire "change", so fire it here.
    input.checked = false;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }

  // change->rating#change on the element.
  change() {
    this.selectedValue = this.checkedInput?.value ?? "";
    this.render();
    this.dispatch("change", { detail: { value: this.selectedValue } });
  }

  // mouseover->rating#preview on the element: shows the hovered option.
  preview(event) {
    const input = event.target.closest("label")?.querySelector('input[type="radio"]');
    if (input && this.element.contains(input)) this.render(input);
  }

  // mouseleave->rating#restore on the element: back to the selected option.
  restore() {
    this.render();
  }

  // ---- Helpers -------------------------------------------------------------

  render(input = this.checkedInput) {
    if (!this.hasLabelTarget) return;
    this.labelTarget.textContent = input ? this.textFor(input) : this.placeholderValue;
  }

  get checkedInput() {
    return this.element.querySelector('input[type="radio"]:checked');
  }

  isRadio(element) {
    return element instanceof HTMLInputElement && element.type === "radio";
  }

  // data-rating-label on the radio, or the text of its label.
  textFor(input) {
    return input.dataset.ratingLabel ?? input.labels?.[0]?.textContent.trim() ?? input.value;
  }
}
