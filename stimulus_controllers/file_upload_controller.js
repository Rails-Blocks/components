import { Controller } from "@hotwired/stimulus";

// File Upload
//
// Enhances a real <input type="file"> so files can be dropped, pasted, previewed, validated
// and removed one by one, while the input's FileList always mirrors what is on screen.
// That means the files submit with a normal Rails form, and Active Storage direct uploads
// (`direct_upload: true`) keep working: the controller listens for the `direct-upload:*`
// events and reflects their progress on each file. Add data-file-upload-auto-upload-value="true"
// to upload each file as soon as it is picked instead of when the form submits.
//
// Every file is rendered by cloning the <template> target into the list target. The
// controller only fills in text, sets a few data attributes and animates; all styling
// lives in your markup:
//
//   on the controller element   data-has-files, data-full, data-uploading (while the form's direct uploads run)
//   on the dropzone target      data-drag="accept" | "reject"
//   on each item target         data-state="idle" | "queued" | "uploading" | "success" | "error"
//                               data-kind="image" | "pdf" | "doc" | "sheet" | "archive" | "video" | "audio" | "code" | "file"
//
// Inside an item, elements marked with data-file-upload-field are filled in:
//   name, size, extension, preview (an <img>), bar (width), ring (stroke-dashoffset on a
//   pathLength="100" circle), percent, error, remove and retry (get an aria-label with the file name)
//   Add data-truncate="middle" (and the `flex` class) to a name field to shorten long names in the
//   middle, so the extension stays visible: "quarterly-report-…-final.pdf".
//
// The input's files follow the order of the items in the list, so a sortable list reorders them too.
//
// Events (on the controller element): file-upload:add { files, elements }, file-upload:remove
// { file, element, replaced }, file-upload:change { files }, file-upload:reject { errors } and
// file-upload:retry { file, element } (cancelable). Any uploader can drive the item states by
// dispatching Active Storage's direct-upload:initialize/start/progress/error/end events on the input.
//
// Accessibility is handled for you: buttons that open the picker get aria-disabled while the
// list is full or the input is disabled, error targets are linked to the input and to those
// buttons with aria-describedby, and role="progressbar" elements inside an item are hidden from
// screen readers unless that file is uploading.

// User-facing copy. %{…} placeholders are filled in. Translate it once for the whole app with
//   import FileUpload from "controllers/file_upload_controller"
//   Object.assign(FileUpload.messages, { removed: "%{name} supprimé." })
// or per element with data-file-upload-messages-value='{"removed": "%{name} supprimé."}'.
const MESSAGES = {
  type: "“%{name}” isn’t a supported file type.",
  size: "“%{name}” is larger than %{limit}.",
  count: "You can add up to %{max} files.",
  count_one: "You can add only one file.",
  added: "Added %{name}.",
  added_many: "Added %{count} files.",
  removed: "Removed %{name}.",
  uploaded: "%{name} uploaded.",
  failed: "Upload failed.",
  failed_named: "%{name}: %{error}",
  waiting: "Waiting for uploads to finish…",
  remove_label: "Remove %{name}",
  retry_label: "Retry %{name}",
  units: "B KB MB GB",
};

const EXTENSION_KINDS = {
  pdf: "pdf",
  doc: "doc", docx: "doc", txt: "doc", rtf: "doc", md: "doc", pages: "doc",
  xls: "sheet", xlsx: "sheet", csv: "sheet", numbers: "sheet",
  zip: "archive", rar: "archive", "7z": "archive", tar: "archive", gz: "archive",
  js: "code", ts: "code", rb: "code", erb: "code", py: "code", html: "code", css: "code", json: "code",
};

// Some files arrive without a MIME type (.md, .heic on Windows, most types during a Safari drag),
// and `accept` treats .jpg and .jpeg as the same thing. This table fills those gaps.
const MIME_TYPES = {
  jpg: "image/jpeg", jpeg: "image/jpeg", jpe: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp",
  avif: "image/avif", svg: "image/svg+xml", heic: "image/heic", heif: "image/heif", tif: "image/tiff", tiff: "image/tiff",
  pdf: "application/pdf", txt: "text/plain", md: "text/markdown", csv: "text/csv", json: "application/json",
  htm: "text/html", html: "text/html", zip: "application/zip", mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm",
  mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/mp4",
  doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";

// How many files upload at the same time with autoUpload.
const UPLOAD_CONCURRENCY = 3;
let autoUploadId = 0;

// Loaded only when autoUpload is used, so the controller works without Active Storage.
let activeStorage;
const loadActiveStorage = () => (activeStorage ||= import("@rails/activestorage"));

const LOCKED_BUTTONS = ["remove", "clear", "retry"].map((action) => `button[data-action*='file-upload#${action}']`).join(", ");

// A file dropped a few pixels outside a dropzone would make the browser open it and throw away
// the form. While any file upload is on the page, such drops do nothing instead. Drops that
// another handler accepts (it called preventDefault) and native file inputs are left alone.
let pageGuards = 0;

const unhandledFileDrag = (event) =>
  !event.defaultPrevented && Array.from(event.dataTransfer?.types || []).includes("Files") && !event.target.closest?.("input[type='file']");

const guardPageDragOver = (event) => {
  if (!unhandledFileDrag(event)) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = "none";
};

const guardPageDrop = (event) => {
  if (unhandledFileDrag(event)) event.preventDefault();
};

function guardPage(on) {
  pageGuards += on ? 1 : -1;
  if (on && pageGuards === 1) {
    window.addEventListener("dragover", guardPageDragOver);
    window.addEventListener("drop", guardPageDrop);
  } else if (!on && pageGuards === 0) {
    window.removeEventListener("dragover", guardPageDragOver);
    window.removeEventListener("drop", guardPageDrop);
  }
}

export default class extends Controller {
  static targets = ["input", "dropzone", "list", "template", "item", "error", "status", "count"];
  static values = {
    maxFiles: { type: Number, default: 0 }, // 0 = no limit (only applies to `multiple` inputs)
    maxSize: { type: Number, default: 0 }, // bytes, 0 = no limit
    accept: String, // falls back to the input's own `accept` attribute
    autoUpload: Boolean, // direct-upload each file as soon as it is added (needs `direct_upload: true` on the input)
    messages: Object, // overrides for MESSAGES, e.g. { "removed": "%{name} supprimé." }
  };

  static messages = MESSAGES;

  connect() {
    // Files picked in this session: { file, element, url, state, progress, directUploadId, signedIdInput, transfer, xhr }
    this.records = [];
    this.dragDepth = 0;
    this.element.addEventListener("direct-upload:initialize", this.onDirectUploadInitialize);
    this.element.addEventListener("direct-upload:start", this.onDirectUploadStart);
    this.element.addEventListener("direct-upload:progress", this.onDirectUploadProgress);
    this.element.addEventListener("direct-upload:error", this.onDirectUploadError);
    this.element.addEventListener("direct-upload:end", this.onDirectUploadEnd);
    document.addEventListener("turbo:before-cache", this.onBeforeCache);
    guardPage(true);
    this.describeErrors();
    this.refresh();
    this.checkSetup();
  }

  disconnect() {
    this.listObserver?.disconnect();
    this.element.removeEventListener("direct-upload:initialize", this.onDirectUploadInitialize);
    this.element.removeEventListener("direct-upload:start", this.onDirectUploadStart);
    this.element.removeEventListener("direct-upload:progress", this.onDirectUploadProgress);
    this.element.removeEventListener("direct-upload:error", this.onDirectUploadError);
    this.element.removeEventListener("direct-upload:end", this.onDirectUploadEnd);
    document.removeEventListener("turbo:before-cache", this.onBeforeCache);
    guardPage(false);
    this.reset();
  }

  inputTargetConnected(input) {
    input.addEventListener("change", this.onInputChange);
    input.addEventListener("invalid", this.onInvalid);
    if (this.autoUploadValue && !input.dataset.directUploadUrl) {
      console.warn("file-upload: autoUpload needs an input with direct_upload: true (data-direct-upload-url). Files will upload when the form submits.", input);
    }
    this.required = input.required;
    this.form = input.form;
    this.form?.addEventListener("reset", this.onFormReset);
    this.form?.addEventListener("submit", this.onSubmit);
    this.form?.addEventListener("direct-uploads:start", this.onDirectUploadsStart);
    this.form?.addEventListener("direct-uploads:end", this.onDirectUploadsEnd);
  }

  inputTargetDisconnected(input) {
    input.removeEventListener("change", this.onInputChange);
    input.removeEventListener("invalid", this.onInvalid);
    if (this.required) input.required = true;
    this.form?.removeEventListener("reset", this.onFormReset);
    this.form?.removeEventListener("submit", this.onSubmit);
    this.form?.removeEventListener("direct-uploads:start", this.onDirectUploadsStart);
    this.form?.removeEventListener("direct-uploads:end", this.onDirectUploadsEnd);
    this.form = null;
  }

  // Watches for items being moved (by a sortable list, for example) and reorders the input to match.
  listTargetConnected(list) {
    this.listObserver?.disconnect();
    this.listObserver = new MutationObserver(() => this.syncIfReordered());
    this.listObserver.observe(list, { childList: true, subtree: true });
  }

  listTargetDisconnected() {
    this.listObserver?.disconnect();
    this.listObserver = null;
  }

  // Server-rendered items get the same name treatment as the ones built from the template.
  itemTargetConnected(item) {
    this.fields(item, "name").forEach((field) => {
      if (field.dataset.truncate === "middle" && field.childElementCount === 0) this.writeName(field, field.textContent.trim());
    });
  }

  dropzoneTargetConnected(dropzone) {
    // A dropzone that is a button (or has role="button") opens the picker on click, Enter and Space
    // without any data-action. Dropzones that already wire file-upload#open themselves are left alone.
    if (dropzone.matches("button, [role='button']") && !(dropzone.dataset.action || "").includes("file-upload#open")) {
      dropzone.addEventListener("click", this.onDropzoneActivate);
      dropzone.addEventListener("keydown", this.onDropzoneActivate);
    }
    dropzone.addEventListener("dragenter", this.onDragEnter);
    dropzone.addEventListener("dragover", this.onDragOver);
    dropzone.addEventListener("dragleave", this.onDragLeave);
    dropzone.addEventListener("drop", this.onDrop);
  }

  dropzoneTargetDisconnected(dropzone) {
    dropzone.removeEventListener("click", this.onDropzoneActivate);
    dropzone.removeEventListener("keydown", this.onDropzoneActivate);
    dropzone.removeEventListener("dragenter", this.onDragEnter);
    dropzone.removeEventListener("dragover", this.onDragOver);
    dropzone.removeEventListener("dragleave", this.onDragLeave);
    dropzone.removeEventListener("drop", this.onDrop);
  }

  // ---------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------

  // Opens the native file picker. Use on a button, or on a dropzone with
  // data-action="click->file-upload#open keydown.enter->file-upload#open keydown.space->file-upload#open:prevent"
  open(event) {
    if (this.inputTarget.disabled) return;

    if (event) {
      const origin = event.target.closest("button, a, input, label, [data-file-upload-target~='item']");
      const nested = origin && origin !== event.currentTarget && event.currentTarget.contains(origin);
      // Ignore clicks on things inside a dropzone (remove buttons, file rows) and key presses that bubbled up.
      if (nested || (event.type === "keydown" && event.target !== event.currentTarget)) return;
    }

    if (this.element.hasAttribute("data-full")) {
      // The button stays focusable (aria-disabled, not disabled) so it can say why nothing happens.
      const message = this.countMessage;
      this.reflow(() => this.showError([message]));
      return this.reject([message]);
    }

    this.inputTarget.click();
  }

  // data-action="paste->file-upload#paste" on a textarea (or the whole element)
  paste(event) {
    const files = event.clipboardData?.files;
    if (!files?.length) return; // plain text paste, leave it alone
    // Excel, Numbers, Word and Pages put a picture of the selection on the clipboard next to the
    // text. They always add RTF, so when it's there the text is what the user meant to paste.
    if (Array.from(event.clipboardData.types || []).includes("text/rtf")) return;

    event.preventDefault();
    if (this.inputTarget.disabled) return;
    this.add(files);
  }

  remove(event) {
    const item = event.target.closest("[data-file-upload-target~='item']");
    if (!item || this.uploading) return; // a file can't be taken back while the form is uploading it

    const field = item.querySelector("[data-file-upload-field~='name']");
    const name = this.recordFor(item)?.file.name || field?.title || field?.textContent?.trim();
    const neighbour = this.itemTargets[this.itemTargets.indexOf(item) + 1] || this.itemTargets[this.itemTargets.indexOf(item) - 1];

    this.discard(item);
    this.sync();
    if (name) this.announce(this.t("removed", { name }));

    // Keep keyboard users in place: next file's first button, otherwise whatever opens the picker.
    const fallback = this.hasDropzoneTarget && this.dropzoneTarget.tabIndex >= 0 ? this.dropzoneTarget : this.element.querySelector("[data-action*='file-upload#open']");
    (neighbour?.querySelector("button") || fallback)?.focus({ preventScroll: true });
  }

  clear() {
    if (this.uploading) return;

    this.discard(this.itemTargets);
    this.sync();
    // The button that triggered this may hide itself now, so hand focus back to the picker button.
    this.element.querySelector("[data-action*='file-upload#open']")?.focus({ preventScroll: true });
  }

  // Uploads a failed file again: on its own with autoUpload, otherwise by resubmitting the form.
  // Files that already uploaded have left the input (their signed id stays in the form), so only
  // the failed file and the ones queued behind it are sent again. A custom uploader can listen for
  // "file-upload:retry" and call event.preventDefault() to handle the retry itself.
  retry(event) {
    const record = this.recordFor(event.target.closest("[data-file-upload-target~='item']"));
    if (!record || this.uploading) return;

    const retry = this.dispatch("retry", { detail: { file: record.file, element: record.element }, cancelable: true });
    if (retry.defaultPrevented) return;
    if (this.autoUploading) {
      this.enqueue(record);
      this.sync();
      this.pump();
    } else {
      this.inputTarget.form?.requestSubmit();
    }
  }

  // ---------------------------------------------------------------------------
  // Adding and removing files
  // ---------------------------------------------------------------------------

  // Public: validates files and adds the ones that pass. Accepts a FileList or an array.
  add(files) {
    let candidates = Array.from(files);
    const errors = [];

    if (!this.multiple) candidates = candidates.slice(0, 1);

    let accepted = candidates.filter((file) => {
      const error = this.validate(file);
      if (error) errors.push(error);
      return !error;
    });

    if (this.multiple) {
      // Picking the same file twice is a no-op, not an error.
      accepted = accepted.filter((file) => !this.records.some((record) => this.sameFile(record.file, file)));

      if (this.maxFilesValue > 0) {
        const room = Math.max(this.maxFilesValue - this.count, 0);
        if (accepted.length > room) {
          accepted = accepted.slice(0, room);
          errors.push(this.countMessage);
        }
      }
    }

    const records = accepted.map((file) => this.build(file));

    // Everything that changes the layout happens in one step, so the list, the empty state,
    // the error message and the container's height all animate together instead of jumping.
    this.reflow(() => {
      if (!this.multiple && records.length > 0) {
        // A single-file input replaces whatever was there.
        this.discard(this.itemTargets, { replaced: true });
        this.records.forEach((record) => this.release(record));
        this.records = [];
      }

      records.forEach((record) => record.element && this.listTarget.append(record.element));
      this.records.push(...records);
      this.showError(errors);
      this.refresh();
    });

    records.forEach((record, index) => this.enter(record.element, index));
    if (records.length > 0) {
      this.announce(records.length === 1 ? this.t("added", { name: records[0].file.name }) : this.t("added_many", { count: records.length }));
      this.dispatch("add", { detail: { files: records.map((record) => record.file), elements: records.map((record) => record.element).filter(Boolean) } });
    }

    if (this.autoUploading) records.forEach((record) => this.enqueue(record));
    this.sync();
    if (this.autoUploading) this.pump();
    if (errors.length > 0) this.reject(errors);
  }

  validate(file) {
    if (!this.accepts(file)) return this.t("type", { name: file.name });
    if (this.maxSizeValue > 0 && file.size > this.maxSizeValue) return this.t("size", { name: file.name, limit: this.formatBytes(this.maxSizeValue) });
    return null;
  }

  // Mirrors the browser's `accept` matching: ".pdf", "image/*" and "image/png" tokens.
  // A missing MIME type is looked up from the extension, and ".jpg" also accepts "photo.jpeg".
  // During a drag there is no name and often no type yet: anything unknown gets the benefit of
  // the doubt, and is checked properly once it is dropped.
  accepts({ name, type }) {
    const tokens = (this.acceptValue || this.inputTarget.accept || "").split(",").map((token) => token.trim().toLowerCase()).filter(Boolean);
    if (tokens.length === 0) return true;

    const lowerName = (name || "").toLowerCase();
    const extension = lowerName.includes(".") ? lowerName.split(".").pop() : "";
    const mime = (type || MIME_TYPES[extension] || "").toLowerCase();
    if (!name && !mime) return true;

    return tokens.some((token) => {
      if (token.startsWith(".")) return name ? lowerName.endsWith(token) || (mime !== "" && MIME_TYPES[token.slice(1)] === mime) : true;
      if (token.endsWith("/*")) return mime.startsWith(token.slice(0, -1));
      return mime === token;
    });
  }

  // Creates the record and its list item from the <template>.
  build(file) {
    const record = { file, element: null, url: null, state: "idle", progress: 0 };
    if (!this.hasTemplateTarget || !this.hasListTarget) return record;

    const element = this.templateTarget.content.firstElementChild.cloneNode(true);
    const extension = file.name.includes(".") ? file.name.split(".").pop().toLowerCase() : "";
    record.element = element;
    element.dataset.state = "idle";
    element.dataset.kind = this.kindOf(file, extension);

    this.fields(element, "name").forEach((field) => this.writeName(field, file.name));
    this.fields(element, "size").forEach((field) => (field.textContent = this.formatBytes(file.size)));
    this.fields(element, "extension").forEach((field) => (field.textContent = (extension || "file").slice(0, 4)));
    this.fields(element, "remove").forEach((field) => field.setAttribute("aria-label", this.t("remove_label", { name: file.name })));
    this.fields(element, "retry").forEach((field) => field.setAttribute("aria-label", this.t("retry_label", { name: file.name })));
    this.progressBars(element).forEach((bar) => bar.setAttribute("aria-hidden", "true"));

    this.fields(element, "preview").forEach((image) => {
      if (!file.type.startsWith("image/")) return (image.hidden = true);

      record.url ||= URL.createObjectURL(file);
      image.decoding = "async"; // big photos decode off the main thread, so adding them doesn't stutter
      image.src = record.url;
      // Some image formats (HEIC, for example) can't be rendered by every browser.
      image.addEventListener("error", () => {
        image.hidden = true;
        element.dataset.kind = "file";
      }, { once: true });
    });

    return record;
  }

  // Fills a name field. With data-truncate="middle" the name is split in two: the start shrinks
  // with an ellipsis and the end (the last few characters and the extension) always shows.
  // Screen readers get the full name once, from a visually hidden copy.
  writeName(field, name) {
    field.title = name;
    const extension = name.includes(".") ? name.slice(name.lastIndexOf(".")) : "";
    const tail = Math.min(extension.length + 5, 16);
    if (field.dataset.truncate !== "middle" || name.length <= tail + 3) return (field.textContent = name);

    const start = document.createElement("span");
    const end = document.createElement("span");
    const full = document.createElement("span");
    start.textContent = name.slice(0, -tail);
    end.textContent = name.slice(-tail);
    full.textContent = name;
    start.setAttribute("aria-hidden", "true");
    end.setAttribute("aria-hidden", "true");
    start.style.cssText = "min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: pre;";
    end.style.cssText = "flex-shrink: 0; white-space: pre;";
    full.style.cssText = "position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap;";
    field.replaceChildren(start, end, full);
  }

  // Removes items from the list. Works for picked files and for server-rendered items.
  discard(items, { replaced = false } = {}) {
    items = [].concat(items);

    // Stop counting them as files right away, then let them animate out.
    items.forEach((item) => {
      const record = this.recordFor(item);
      this.dispatch("remove", { detail: { file: record?.file || null, element: item, replaced } });
      if (record) {
        this.records = this.records.filter((other) => other !== record);
        this.release(record);
      }
      item.removeAttribute("data-file-upload-target");
      // Its signed_id field must not be submitted while the item animates out.
      item.querySelectorAll("input").forEach((field) => (field.disabled = true));
    });

    const overlaid = (item) => getComputedStyle(item).position === "absolute";
    const instant = (item) => this.reducedMotion || !this.hasListTarget || (replaced && !overlaid(item));
    const leaving = items.filter((item) => !instant(item));

    // Take each item out of the flow where it stands so its neighbours can slide into the gap while it fades.
    const geometry = leaving.map((item) => {
      const list = item.parentElement;
      if (getComputedStyle(list).position === "static") list.style.position = "relative";
      return { item, overlay: overlaid(item), top: item.offsetTop, left: item.offsetLeft, width: item.offsetWidth, height: item.offsetHeight };
    });

    this.reflow(() => {
      items.filter(instant).forEach((item) => item.remove());
      geometry.forEach(({ item, overlay, top, left, width, height }) => {
        if (overlay) return; // already out of the flow
        Object.assign(item.style, { position: "absolute", top: `${top}px`, left: `${left}px`, width: `${width}px`, height: `${height}px`, margin: "0" });
      });
      geometry.forEach(({ item }) => (item.style.pointerEvents = "none"));
      this.showError([]);
      this.refresh();
    });

    geometry.forEach(({ item }) => {
      const exit = item.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(0.95)" }], { duration: 160, easing: "ease-out", fill: "forwards" });
      exit.finished.then(() => item.remove(), () => item.remove());
      setTimeout(() => item.remove(), 400); // animations pause in background tabs; never leave a ghost behind
    });
  }

  // Drops every picked file (form reset, Turbo cache). Server-rendered items stay.
  reset() {
    this.records.forEach((record) => {
      this.release(record);
      record.element?.remove();
    });
    this.records = [];
    this.showError([]);
    this.dropzoneTargets.forEach((dropzone) => delete dropzone.dataset.drag);
    this.refresh();
  }

  release(record) {
    record.xhr?.abort(); // an autoUpload still in flight
    record.xhr = null;
    record.transfer = null;
    if (record.url) URL.revokeObjectURL(record.url);
    record.url = null;
    // A file that was already direct-uploaded is attached through this hidden field, so
    // removing the file from the list must remove the field too.
    record.signedIdInput?.remove();
    record.signedIdInput = null;
  }

  // Writes the current files back into the real input, in list order, so the form submits exactly
  // what is listed. Files that were already direct-uploaded are left out (their signed id is in the
  // form instead), and so are files an autoUpload is still sending.
  sync() {
    const records = this.orderedRecords;
    if (this.hasInputTarget && typeof DataTransfer !== "undefined") {
      const transfer = new DataTransfer();
      records.filter((record) => !record.signedIdInput && !record.transfer).forEach((record) => transfer.items.add(record.file));
      this.inputTarget.files = transfer.files;
    }

    this.syncedFiles = records.map((record) => record.file);
    this.refresh();
    this.dispatch("change", { detail: { files: this.syncedFiles } });
    this.resumeSubmit(); // a file removed mid-upload may have been the last one the form was waiting for
  }

  // Called when the list changes. Adding and removing already sync; this only catches items that moved.
  syncIfReordered() {
    const files = this.orderedRecords.map((record) => record.file);
    const synced = this.syncedFiles || [];
    const sameFiles = files.length === synced.length && files.every((file) => synced.includes(file));
    if (sameFiles && files.some((file, index) => file !== synced[index])) this.sync();
  }

  refresh() {
    const count = this.count;
    // A required input is satisfied by any listed file, including server-rendered ones
    // that aren't in the input (an existing attachment, a file that already direct-uploaded).
    if (this.required && this.hasInputTarget) this.inputTarget.required = count === 0;
    this.element.toggleAttribute("data-has-files", count > 0);
    this.element.toggleAttribute("data-full", this.multiple && this.maxFilesValue > 0 && count >= this.maxFilesValue);
    this.countTargets.forEach((target) => (target.textContent = count));

    const unavailable = this.element.hasAttribute("data-full") || (this.hasInputTarget && this.inputTarget.disabled);
    this.openers.forEach((opener) => {
      if (unavailable) opener.setAttribute("aria-disabled", "true");
      else opener.removeAttribute("aria-disabled");
    });
  }

  // Links every error target to the input and to the buttons that open the picker, so a screen
  // reader reads the current error when one of them is focused. An empty error adds nothing.
  describeErrors() {
    if (!this.hasInputTarget) return;

    this.errorTargets.forEach((error, index) => {
      const base = this.inputTarget.id || `file_upload_${Math.random().toString(36).slice(2, 8)}`;
      error.id ||= `${base}_error${index > 0 ? `_${index}` : ""}`;
      [this.inputTarget, ...this.openers].forEach((control) => {
        const ids = (control.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
        if (!ids.includes(error.id)) control.setAttribute("aria-describedby", [...ids, error.id].join(" "));
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Feedback
  // ---------------------------------------------------------------------------

  // Writes the error text (or hides the element when there is none). Call inside reflow() so it animates.
  showError(errors) {
    const message = [...new Set(errors)].join(" ");
    this.errorTargets.forEach((target) => {
      target.textContent = message;
      target.hidden = message === "";
    });
    // A server-side error (aria-invalid from the form) is resolved once the user changes the files.
    if (this.hasInputTarget) {
      if (message) this.inputTarget.setAttribute("aria-invalid", "true");
      else this.inputTarget.removeAttribute("aria-invalid");
    }
  }

  reject(errors) {
    const messages = [...new Set(errors)];

    if (!this.reducedMotion) {
      this.errorTargets.forEach((target) => target.animate([{ opacity: 0, transform: "translateY(-4px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 200, easing: EASE_OUT }));
    }

    // A short horizontal shake reads as "no" without needing to read the message first.
    if (this.hasDropzoneTarget && !this.reducedMotion) {
      this.dropzoneTarget.animate({ transform: ["translateX(0)", "translateX(-5px)", "translateX(4px)", "translateX(-2px)", "translateX(0)"] }, { duration: 320, easing: "ease-out" });
    }

    this.announce(messages.join(" "));
    this.dispatch("reject", { detail: { errors: messages } });
  }

  announce(message) {
    if (this.hasStatusTarget) this.statusTarget.textContent = message;
  }

  setState(record, state, error = "") {
    record.state = state;
    if (!record.element) return;

    // The error line can change the row's height, so let the rows below slide instead of jump.
    this.reflow(() => {
      record.element.dataset.state = state;
      this.fields(record.element, "error").forEach((field) => (field.textContent = error));
    });
    this.progressBars(record.element).forEach((bar) => bar.setAttribute("aria-hidden", state === "uploading" ? "false" : "true"));
  }

  setProgress(record, progress) {
    record.progress = Math.max(0, Math.min(100, progress));
    if (!record.element) return;

    const rounded = Math.round(record.progress);
    this.fields(record.element, "bar").forEach((bar) => (bar.style.width = `${record.progress}%`));
    this.fields(record.element, "ring").forEach((ring) => (ring.style.strokeDashoffset = 100 - record.progress));
    this.fields(record.element, "percent").forEach((field) => (field.textContent = `${rounded}%`));
    record.element.querySelectorAll("[role='progressbar']").forEach((bar) => bar.setAttribute("aria-valuenow", rounded));
  }

  // ---------------------------------------------------------------------------
  // Motion (Web Animations API; movement is skipped for prefers-reduced-motion)
  // ---------------------------------------------------------------------------

  enter(element, index = 0) {
    if (!element) return;

    // Reduced motion keeps the fade (it helps to see what changed) but drops the movement.
    const from = this.reducedMotion ? { opacity: 0 } : { opacity: 0, transform: "translateY(6px) scale(0.97)" };
    const to = this.reducedMotion ? { opacity: 1 } : { opacity: 1, transform: "translateY(0) scale(1)" };

    element.animate([from, to], {
      duration: 260,
      delay: Math.min(index, 5) * 35,
      easing: EASE_OUT,
      fill: "backwards",
    });
  }

  // FLIP: remembers where everything in the list is, applies a DOM change, then animates the
  // children (and the container's height) from the old layout to the new one. Works for rows,
  // grids and chips, and for anything outside the list that the change shows or hides
  // (an empty state, an error message). Nested calls just run their change.
  reflow(change) {
    if (this.reflowing || !this.hasListTarget || this.reducedMotion) return change();

    this.reflowing = true;
    try {
      const element = this.element;
      const children = () => Array.from(this.listTarget.children).filter((child) => child.getClientRects().length > 0);
      const before = new Map(children().map((child) => [child, child.getBoundingClientRect()]));
      const heightBefore = element.getBoundingClientRect().height;

      change();

      const options = { duration: 240, easing: EASE_OUT };
      const heightAfter = element.getBoundingClientRect().height;
      if (Math.abs(heightBefore - heightAfter) > 0.5) {
        // Clip while the height catches up so rows that have already left (or not yet arrived) don't spill out.
        element.animate({ height: [`${heightBefore}px`, `${heightAfter}px`], overflow: ["clip", "clip"], overflowClipMargin: ["8px", "8px"] }, options);
      }

      before.forEach((from, child) => {
        if (!child.isConnected || child.style.position === "absolute") return;
        const to = child.getBoundingClientRect();
        const x = from.left - to.left;
        const y = from.top - to.top;
        if (x || y) child.animate({ transform: [`translate(${x}px, ${y}px)`, "translate(0, 0)"] }, options);
      });
    } finally {
      this.reflowing = false;
    }
  }

  // ---------------------------------------------------------------------------
  // Drag and drop
  // ---------------------------------------------------------------------------

  onDropzoneActivate = (event) => {
    if (event.type === "keydown") {
      if (event.key !== "Enter" && event.key !== " ") return;
      if (event.target !== event.currentTarget) return; // a key press inside, on a remove button for example
      event.preventDefault(); // Space would scroll the page, Enter would also click a <button>
    }
    this.open(event);
  };

  onDragEnter = (event) => {
    if (!this.carriesFiles(event) || this.inputTarget.disabled) return;

    event.preventDefault();
    this.dragDepth += 1;

    const dragged = Array.from(event.dataTransfer.items || []).filter((item) => item.kind === "file");
    const full = this.element.hasAttribute("data-full");
    const supported = dragged.length === 0 || dragged.some((item) => this.accepts({ type: item.type }));
    event.currentTarget.dataset.drag = full || !supported ? "reject" : "accept";
  };

  onDragOver = (event) => {
    if (!this.carriesFiles(event) || this.inputTarget.disabled) return;

    event.preventDefault(); // required, otherwise the browser never fires `drop`
    event.dataTransfer.dropEffect = event.currentTarget.dataset.drag === "reject" ? "none" : "copy";
  };

  onDragLeave = (event) => {
    if (!this.carriesFiles(event)) return;

    // dragenter/dragleave fire for every child element, so count them instead of trusting one event.
    this.dragDepth = Math.max(this.dragDepth - 1, 0);
    if (this.dragDepth === 0) delete event.currentTarget.dataset.drag;
  };

  onDrop = (event) => {
    if (!this.carriesFiles(event)) return;

    event.preventDefault();
    this.dragDepth = 0;
    delete event.currentTarget.dataset.drag;
    if (!this.inputTarget.disabled) this.add(event.dataTransfer.files);
  };

  carriesFiles(event) {
    return Array.from(event.dataTransfer?.types || []).includes("Files");
  }

  // ---------------------------------------------------------------------------
  // Native input
  // ---------------------------------------------------------------------------

  // The browser has just replaced the input's FileList with the new selection.
  // add() merges it with the files already listed and writes the result back.
  onInputChange = () => this.add(this.inputTarget.files);

  onFormReset = () => this.reset();

  // The input is visually hidden, so the browser's "Please select a file" bubble would point at
  // nothing. Show the browser's own (translated) message inline instead, and move focus to
  // whatever opens the picker if this is the first invalid field in the form.
  onInvalid = (event) => {
    event.preventDefault();
    this.reflow(() => this.showError([this.inputTarget.validationMessage]));
    this.reject([this.inputTarget.validationMessage]);

    const firstInvalid = Array.from(this.inputTarget.form?.elements || []).find((element) => element.willValidate && !element.validity.valid);
    if (firstInvalid !== this.inputTarget) return;

    const opener = this.hasDropzoneTarget && this.dropzoneTarget.tabIndex >= 0 ? this.dropzoneTarget : this.element.querySelector("[data-action*='file-upload#open']");
    opener?.focus();
  };

  // Turbo snapshots the page before it leaves. Picked files can't be restored (a file input
  // always comes back empty), so they are taken out first. Server-rendered items stay.
  onBeforeCache = () => this.reset();

  // ---------------------------------------------------------------------------
  // Active Storage direct uploads (https://guides.rubyonrails.org/active_storage_overview.html#direct-uploads)
  // These events only fire when the input has `direct_upload: true` and the form submits.
  // Active Storage initializes every file up front but uploads them one at a time and stops
  // at the first error, so a file only counts as uploading once its own upload starts.
  // ---------------------------------------------------------------------------

  onDirectUploadsStart = () => {
    this.element.toggleAttribute("data-uploading", true);
    // Remove, Clear and Retry can't change anything mid-upload, so they are disabled until it ends.
    this.lockedButtons = Array.from(this.element.querySelectorAll(LOCKED_BUTTONS)).filter((button) => !button.disabled);
    this.lockedButtons.forEach((button) => (button.disabled = true));
    this.refresh(); // Active Storage has disabled the input by now
  };

  onDirectUploadsEnd = () => {
    this.element.toggleAttribute("data-uploading", false);
    this.lockedButtons?.forEach((button) => (button.disabled = false));
    this.lockedButtons = null;
    this.refresh();
    // Active Storage stops at the first error, so files queued behind it go back to idle.
    this.records.filter((record) => ["queued", "uploading"].includes(record.state) && !record.transfer).forEach((record) => {
      this.setState(record, "idle");
      this.setProgress(record, 0);
    });
  };

  onDirectUploadInitialize = ({ detail }) => {
    const record = this.records.find((other) => other.file === detail.file);
    if (!record) return;

    record.directUploadId = detail.id;
    this.setState(record, "queued"); // its upload starts once the ones ahead of it are done
    this.setProgress(record, 0);
  };

  onDirectUploadStart = ({ detail }) => {
    const record = this.records.find((other) => other.directUploadId === detail.id);
    if (record) this.setState(record, "uploading");
  };

  onDirectUploadProgress = ({ detail }) => {
    const record = this.records.find((other) => other.directUploadId === detail.id);
    if (!record) return;

    if (record.state !== "uploading") this.setState(record, "uploading"); // uploaders that skip `start`
    this.setProgress(record, detail.progress);
  };

  onDirectUploadError = (event) => {
    const record = this.records.find((other) => other.directUploadId === event.detail.id);
    if (!record) return;

    event.preventDefault(); // replaces Active Storage's default alert() with the inline error
    this.fail(record, event.detail.error || this.t("failed"));
  };

  onDirectUploadEnd = ({ detail, target }) => {
    const record = this.records.find((other) => other.directUploadId === detail.id);
    if (!record || record.state === "error") return;

    // Active Storage has just written the blob's signed id into a hidden field it inserted
    // right before the input. Keep hold of it and take the file out of the input, so a retry
    // doesn't upload (and attach) this file a second time, and removing the row detaches it.
    const hidden = target.previousElementSibling;
    if (hidden?.type === "hidden" && hidden.name === target.name && hidden.value && !this.records.some((other) => other.signedIdInput === hidden)) {
      record.signedIdInput = hidden;
      this.sync();
    }

    this.succeed(record);
  };

  // ---------------------------------------------------------------------------
  // autoUpload: each file is direct-uploaded as soon as it is added, a few at a time. It reports
  // through the same direct-upload:* events Active Storage uses, so everything above (and your own
  // listeners) works the same way, and the signed id lands in the same hidden field.
  // ---------------------------------------------------------------------------

  enqueue(record) {
    record.transfer = "queued";
    record.directUploadId = `auto-${++autoUploadId}`;
    this.emit("initialize", record);
  }

  pump() {
    const active = this.records.filter((record) => record.transfer === "active").length;
    const room = Math.max(UPLOAD_CONCURRENCY - active, 0);
    this.records.filter((record) => record.transfer === "queued").slice(0, room).forEach((record) => this.upload(record));
  }

  async upload(record) {
    record.transfer = "active";
    const id = record.directUploadId;
    const current = () => this.records.includes(record) && record.directUploadId === id; // not removed or retried meanwhile
    this.emit("start", record);

    let DirectUpload;
    try {
      ({ DirectUpload } = await loadActiveStorage());
    } catch (error) {
      return this.uploaded(record, "Active Storage couldn’t be loaded.", current);
    }
    if (!current()) return;

    const watch = (xhr) => {
      record.xhr = xhr;
      xhr.upload.addEventListener("progress", (event) => {
        if (event.lengthComputable && current()) this.emit("progress", record, { progress: (event.loaded / event.total) * 100 });
      });
    };
    const upload = new DirectUpload(record.file, this.inputTarget.dataset.directUploadUrl, {
      directUploadWillCreateBlobWithXHR: (xhr) => (record.xhr = xhr),
      directUploadWillStoreFileWithXHR: watch,
    });
    upload.create((error, blob) => this.uploaded(record, error, current, blob));
  }

  uploaded(record, error, current, blob) {
    if (!current()) return;
    record.xhr = null;
    record.transfer = null;

    if (error) {
      this.emit("error", record, { error: String(error) });
      this.emit("end", record);
      this.sync(); // back in the input, so submitting the form tries it once more
    } else {
      // Same hidden field Active Storage adds for form direct uploads; onDirectUploadEnd claims it.
      const hidden = Object.assign(document.createElement("input"), { type: "hidden", name: this.inputTarget.name, value: blob.signed_id });
      this.inputTarget.insertAdjacentElement("beforebegin", hidden);
      this.emit("end", record);
    }

    this.pump();
    this.resumeSubmit();
  }

  emit(name, record, detail = {}) {
    this.inputTarget.dispatchEvent(new CustomEvent(`direct-upload:${name}`, { bubbles: true, cancelable: true, detail: { id: record.directUploadId, file: record.file, ...detail } }));
  }

  // Submitting while files are still uploading waits for them, then submits for real.
  // If one of them fails, the form stays put so the user can retry or remove it.
  onSubmit = (event) => {
    if (event.defaultPrevented || !this.records.some((record) => record.transfer)) return;

    event.preventDefault();
    this.pendingSubmit = { submitter: event.submitter };
    this.announce(this.t("waiting"));
  };

  resumeSubmit() {
    if (!this.pendingSubmit || this.records.some((record) => record.transfer)) return;

    const { submitter } = this.pendingSubmit;
    this.pendingSubmit = null;
    if (!this.form || this.records.some((record) => record.state === "error")) return;
    this.form.requestSubmit(submitter?.isConnected && submitter.form === this.form ? submitter : undefined);
  }

  succeed(record) {
    this.setProgress(record, 100);
    this.setState(record, "success");
    this.announce(this.t("uploaded", { name: record.file.name }));
  }

  fail(record, message) {
    this.setState(record, "error", message);
    this.announce(this.t("failed_named", { name: record.file.name, error: message }));
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  // Points out markup that would silently not work. Only logs; nothing changes.
  checkSetup() {
    const warn = (message, ...context) => console.warn(`file-upload: ${message}`, ...context);

    if (!this.hasInputTarget) return warn('add data-file-upload-target="input" to the <input type="file">.', this.element);
    const input = this.inputTarget;
    if (input.type !== "file") warn('the input target must be an <input type="file">.', input);
    if (!input.name && !input.form) warn("the file input has no name and no form, so its files won't be submitted.", input);
    if (input.multiple && !input.name.endsWith("[]")) warn(`"${input.name}" is a multiple input, so Rails needs its name to end with [] to receive every file.`, input);
    if (this.maxFilesValue > 0 && !input.multiple) warn("maxFiles only applies to inputs with the multiple attribute.", input);
    if (this.hasTemplateTarget !== this.hasListTarget) warn("the template and list targets work together; add both or neither.", this.element);
    if (this.hasTemplateTarget) {
      const item = this.templateTarget.content?.firstElementChild;
      if (this.templateTarget.tagName !== "TEMPLATE") warn("the template target must be a <template> element.", this.templateTarget);
      else if (!item?.matches("[data-file-upload-target~='item']")) warn('the first element inside the <template> needs data-file-upload-target="item".', this.templateTarget);
    }
    if (this.hasStatusTarget && !this.statusTarget.hasAttribute("aria-live") && this.statusTarget.getAttribute("role") !== "status") {
      warn('the status target needs aria-live="polite" (or role="status") so screen readers announce changes.', this.statusTarget);
    }
    this.dropzoneTargets.forEach((dropzone) => {
      if (dropzone.tabIndex < 0 && !dropzone.matches("button") && (dropzone.dataset.action || "").includes("file-upload#open")) {
        warn('this dropzone opens the picker but can\'t be reached with the keyboard; add role="button" and tabindex="0".', dropzone);
      }
    });
  }

  get multiple() {
    return this.hasInputTarget && this.inputTarget.multiple;
  }

  // Picked files plus any server-rendered items that are still in the list.
  get count() {
    return this.hasListTarget ? this.itemTargets.length : this.records.length;
  }

  // True while Active Storage uploads the form's files; the list is locked until it finishes.
  get uploading() {
    return this.element.hasAttribute("data-uploading");
  }

  get autoUploading() {
    return this.autoUploadValue && this.hasInputTarget && Boolean(this.inputTarget.dataset.directUploadUrl);
  }

  // Records in the order their items appear in the list.
  get orderedRecords() {
    const before = (a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
    return [...this.records].sort((a, b) => (a.element && b.element && a.element !== b.element ? before(a.element, b.element) : 0));
  }

  get reducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  // Buttons (and button-like dropzones) that open the file picker.
  get openers() {
    const dropzones = this.dropzoneTargets.filter((dropzone) => dropzone.matches("button, [role='button']"));
    return [...new Set([...dropzones, ...this.element.querySelectorAll("[data-action*='file-upload#open']")])];
  }

  progressBars(element) {
    return element.querySelectorAll("[role='progressbar']");
  }

  recordFor(element) {
    return this.records.find((record) => record.element === element);
  }

  sameFile(a, b) {
    return a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;
  }

  // Matches the item itself as well as anything inside it.
  fields(element, name) {
    const selector = `[data-file-upload-field~='${name}']`;
    return [...(element.matches(selector) ? [element] : []), ...element.querySelectorAll(selector)];
  }

  kindOf(file, extension) {
    const group = file.type.split("/")[0];
    if (["image", "video", "audio"].includes(group)) return group;
    return EXTENSION_KINDS[extension] || "file";
  }

  // Sizes use the page's locale for the number ("1,5 MB" on a French page).
  formatBytes(bytes) {
    const units = this.t("units").split(/\s+/);
    let value = bytes;
    let unit = 0;
    while (value >= 1024 && unit < units.length - 1) {
      value /= 1024;
      unit += 1;
    }
    const digits = unit === 0 || value >= 10 ? 0 : 1;
    return `${new Intl.NumberFormat(this.locale, { maximumFractionDigits: digits }).format(value)} ${units[unit]}`;
  }

  get locale() {
    return this.element.closest("[lang]")?.lang || undefined;
  }

  // Looks a message up in the element's overrides, then the app-wide table, and fills in %{…}.
  t(key, values = {}) {
    const template = this.messagesValue[key] ?? this.constructor.messages[key] ?? MESSAGES[key] ?? key;
    return template.replace(/%\{(\w+)\}/g, (match, name) => (name in values ? values[name] : match));
  }

  get countMessage() {
    return this.maxFilesValue === 1 ? this.t("count_one") : this.t("count", { max: this.maxFilesValue });
  }
}
