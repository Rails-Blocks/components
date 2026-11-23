import { Controller } from "@hotwired/stimulus";

// Message controller
//
// Most message layouts are plain HTML and need no JavaScript. Add this controller
// when you want any of these behaviors:
//
//   1. Reactions   Toggle an existing pill or add a new one (message#react).
//   2. Actions     A WhatsApp-style menu: hover toolbar on desktop, press and hold
//                  on touch screens, Shift+F10 / the context menu key on keyboards.
//                  Reactions, Reply, Copy and your own actions (message#act).
//   3. Toggles     Pressed-state buttons such as thumbs up / down (message#toggle).
//   4. Thread      A scrollable list that never moves the reader against their intent:
//                  follows new and streamed messages only while you are at the bottom,
//                  keeps your place otherwise, anchors new turns near the top, keeps the
//                  typing indicator last and animates messages appended by Turbo Streams.
//   5. Composer    Grows as you type, Enter to send, reply preview, then either
//                  appends the message in the browser (optimistic) or lets the form
//                  submit to Rails.
//
// Markup conventions:
//   data-message-target="item"     One message row. Optional data-message-id and
//                                  data-message-author are passed to events and replies.
//   data-message-outgoing          On an item sent by the current user.
//   data-message-target="bubble"   The bubble inside an item: press and hold opens the menu.
//   data-message-slot="text"       The message text inside a bubble (used by Copy and Reply).
//
// Every action dispatches an event (message:react, message:reply, message:sent…) so you
// can persist it with fetch or a form submit. Templates keep all markup in your views.
const BUBBLE = '[data-message-target~="bubble"]';
const ITEM = '[data-message-target~="item"]';
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";

export default class extends Controller {
  static targets = [
    "list", // Scrollable element that holds the messages
    "jump", // Button shown while scrolled away from the bottom (hidden). Gets data-unread when messages arrive
    "typing", // Typing indicator, kept as the last child of the list (hidden)
    "item", // One message row
    "bubble", // The bubble of a message row
    "reactions", // Container that holds the reaction pills of a message
    "reactionTemplate", // <template> for a new reaction pill. Slots: emoji, count
    "menu", // popover="auto" element with the reactions and actions menu, shared by every message
    "menuPanel", // Positioned wrapper inside the menu
    "menuPreview", // Holds the lifted bubble (press and hold) or a spacer the size of the bubble (More)
    "input", // Composer <textarea>
    "submit", // Send button (disabled while the input is empty)
    "outgoingTemplate", // <template> for a message sent by the current user. Slots: text, time, status, quote
    "replyPreview", // "Replying to…" bar above the composer (hidden). Slots: reply-author, reply-text
    "replyInput", // Hidden field that receives the id of the message being replied to
  ];

  static values = {
    maxInputHeight: { type: Number, default: 144 }, // px the composer can grow to
    optimistic: { type: Boolean, default: true }, // true: append in the browser. false: submit the form
    sendOnTouchEnter: { type: Boolean, default: false }, // Enter sends on touch keyboards too
    longPressDelay: { type: Number, default: 450 }, // ms to press and hold a bubble
    stickThreshold: { type: Number, default: 96 }, // px from the bottom that still counts as "at the bottom"
    anchorPeek: { type: Number, default: 48 }, // px of the previous message kept in view above an anchored turn
    copiedLabel: { type: String, default: "Message copied" }, // Announced to screen readers after Copy
  };

  initialize() {
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.coarsePointer = window.matchMedia("(pointer: coarse)");
    this.pinned = true;
    this.replyTo = null;

    this.onPointerDown = this.onPointerDown.bind(this);
    this.onPointerMove = this.onPointerMove.bind(this);
    this.cancelPress = this.cancelPress.bind(this);
    this.onContextMenu = this.onContextMenu.bind(this);
    this.onKeydown = this.onKeydown.bind(this);
    this.onScroll = this.onScroll.bind(this);
    this.onSelectionChange = this.onSelectionChange.bind(this);
    this.onListFocusIn = this.onListFocusIn.bind(this);
    this.onListFocusOut = this.onListFocusOut.bind(this);
    this.onMenuClick = this.onMenuClick.bind(this);
    this.onMenuKeydown = this.onMenuKeydown.bind(this);
    this.onMenuBeforeToggle = this.onMenuBeforeToggle.bind(this);
    this.onMenuToggle = this.onMenuToggle.bind(this);
    this.onMenuScroll = this.onMenuScroll.bind(this);
    this.suppressClick = this.suppressClick.bind(this);
    this.closeMenu = this.closeMenu.bind(this);
  }

  connect() {
    this.element.addEventListener("pointerdown", this.onPointerDown);
    this.element.addEventListener("contextmenu", this.onContextMenu);
    this.element.addEventListener("keydown", this.onKeydown);

    if (this.hasInputTarget) {
      // Touch keyboards insert a new line on Enter, like WhatsApp and iMessage.
      if (this.enterInsertsNewLine && this.inputTarget.enterKeyHint === "send") this.inputTarget.enterKeyHint = "enter";
      this.resize();
    }
  }

  disconnect() {
    this.element.removeEventListener("pointerdown", this.onPointerDown);
    this.element.removeEventListener("contextmenu", this.onContextMenu);
    this.element.removeEventListener("keydown", this.onKeydown);
    this.cancelPress();
    this.closeMenu();
    if (this.hasTypingTarget) this.typingTarget.hidden = true;
  }

  // ---------------------------------------------------------------------------
  // Thread: never move the reader against their intent
  // ---------------------------------------------------------------------------
  //
  // - Follows new and growing messages (Turbo Stream appends, streamed AI replies) only
  //   while the reader is at the bottom and not selecting text or using the keyboard.
  // - Otherwise keeps the reader's place when content changes above or inside the view
  //   (older messages prepended, images loading, a message re-rendered), in every browser.
  // - A message with data-message-anchor (e.g. the user's prompt in an AI chat) scrolls
  //   near the top with a peek of the previous message, and the reply grows into the screen.
  // - Opens at an element with data-message-start (e.g. the unread marker), else at the bottom.

  listTargetConnected(list) {
    // We keep the reader's place ourselves, the same way in every browser.
    list.style.overflowAnchor = "none";
    this.basePadding = parseFloat(getComputedStyle(list).paddingBottom) || 0;

    // Anything added to the list (Turbo Streams, the composer, your own JS) goes through
    // listChanged, so streamed messages behave exactly like local ones.
    this.listObserver = new MutationObserver((records) => this.listChanged(records));
    this.listObserver.observe(list, { childList: true });

    // The list box (composer grows, keyboard opens) and every row (streamed text, images,
    // code blocks rendering) can change size.
    this.sizeObserver = new ResizeObserver(() => this.contentResized());
    this.sizeObserver.observe(list);
    Array.from(list.children).forEach((child) => this.sizeObserver.observe(child));

    list.addEventListener("scroll", this.onScroll, { passive: true });
    list.addEventListener("focusin", this.onListFocusIn);
    list.addEventListener("focusout", this.onListFocusOut);
    document.addEventListener("selectionchange", this.onSelectionChange);

    this.openAtStart(list);
  }

  listTargetDisconnected(list) {
    this.listObserver?.disconnect();
    this.sizeObserver?.disconnect();
    list.removeEventListener("scroll", this.onScroll);
    list.removeEventListener("focusin", this.onListFocusIn);
    list.removeEventListener("focusout", this.onListFocusOut);
    document.removeEventListener("selectionchange", this.onSelectionChange);
    clearTimeout(this.rememberTimer);
  }

  openAtStart(list) {
    const start = list.querySelector("[data-message-start]");
    if (!start) {
      this.scrollToBottom({ smooth: false });
      return;
    }

    list.scrollTop = this.offsetInList(start) - this.anchorPeekValue;
    this.updatePinned();
    this.rememberPosition();
    this.toggleJump(!this.pinned);
  }

  listChanged(records) {
    const typing = this.hasTypingTarget ? this.typingTarget : null;
    const added = [];

    records.forEach((record) => {
      record.removedNodes.forEach((node) => node.nodeType === Node.ELEMENT_NODE && this.sizeObserver?.unobserve(node));
      record.addedNodes.forEach((node) => {
        if (node.nodeType !== Node.ELEMENT_NODE || node.parentElement !== this.listTarget) return;
        this.sizeObserver?.observe(node);
        // A node removed and added in the same record is a replace (an edit or a streamed
        // update), not a new message.
        if (record.removedNodes.length === 0 && node !== typing) added.push(node);
      });
    });

    if (added.length === 0) {
      this.contentResized();
      return;
    }

    this.keepTypingLast();

    let follow = this.following;
    let anchor = null;
    let unseen = false;

    added.filter((node) => this.isLast(node)).forEach((node) => {
      const outgoing = node.matches("[data-message-outgoing]");
      this.enter(node, outgoing ? "end" : "start");
      if (node.matches("[data-message-anchor]")) anchor = node;

      if (outgoing) {
        follow = true; // Always show the message you just sent.
      } else {
        this.hideTyping();
        unseen = true;
        this.dispatch("received", { detail: { element: node, id: node.dataset.messageId } });
      }
    });

    if (anchor) {
      this.anchorTo(anchor);
    } else if (follow) {
      this.scrollToBottom();
    } else {
      // Older messages prepended above: stay on what you were reading (unless our own scroll is still landing).
      if (performance.now() >= this.autoScrollUntil) this.restorePosition();
      if (unseen) this.toggleJump(true, { unread: true });
    }
  }

  // Public: show or hide the typing indicator, e.g. from an Action Cable subscription.
  showTyping() {
    if (!this.hasTypingTarget || !this.typingTarget.hidden) return;
    this.keepTypingLast();
    this.typingTarget.hidden = false;
    this.enter(this.typingTarget, "start");
    if (this.following) this.scrollToBottom();
  }

  hideTyping() {
    if (this.hasTypingTarget) this.typingTarget.hidden = true;
  }

  // data-action="message#jumpToBottom" on the jump button
  jumpToBottom() {
    this.anchoredTurn = null;
    this.scrollToBottom();
    this.toggleJump(false);
  }

  // Public: scrolls a message near the top of the thread, keeping a peek of the one before.
  anchorTo(element) {
    if (!this.hasListTarget) return;

    this.anchoredTurn = element;
    this.pinned = false;
    // Where the reader will be once the scroll lands, so a reply arriving mid-scroll keeps it.
    this.position = { row: element, offset: this.anchorPeekValue };
    this.updateSpacer();
    this.scrollList(this.offsetInList(element) - this.anchorPeekValue);
  }

  scrollToBottom({ smooth = true } = {}) {
    if (!this.hasListTarget) return;
    this.pinned = true;
    this.scrollList(this.listTarget.scrollHeight, { smooth });
  }

  scrollList(top, { smooth = true } = {}) {
    const list = this.listTarget;
    const animate = smooth && !this.reducedMotion.matches;

    // Smooth scrolling fires scroll events on the way; they are not the reader scrolling.
    this.autoScrollUntil = performance.now() + (animate ? 600 : 50);
    list.scrollTo({ top, behavior: animate ? "smooth" : "auto" });

    clearTimeout(this.rememberTimer);
    this.rememberTimer = setTimeout(() => this.rememberPosition(), animate ? 650 : 60);
  }

  onScroll() {
    if (performance.now() < this.autoScrollUntil) return;

    this.updatePinned();
    if (this.pinned) this.anchoredTurn = null;
    this.rememberPosition();
    this.toggleJump(!this.pinned, { unread: this.jumpUnread });
  }

  // Something changed size: a streamed reply grew, an image loaded, the composer grew.
  contentResized() {
    if (!this.hasListTarget) return;
    if (this.anchoredTurn) this.updateSpacer();

    if (performance.now() < this.autoScrollUntil) return; // let our own scroll finish
    if (this.following) {
      this.scrollToBottom({ smooth: false });
    } else {
      this.restorePosition();
      this.toggleJump(!this.atBottom(), { unread: this.jumpUnread });
    }
  }

  // Not selecting text, not using the keyboard in the thread, at the bottom, no anchored turn.
  get following() {
    return this.pinned && !this.anchoredTurn && !this.selecting && !this.keyboardInside;
  }

  updatePinned() {
    this.pinned = this.atBottom();
  }

  atBottom() {
    const list = this.listTarget;
    return list.scrollHeight - list.scrollTop - list.clientHeight <= this.stickThresholdValue;
  }

  // The first row in view and where it sits, so it can be put back after layout changes.
  rememberPosition() {
    if (!this.hasListTarget) return;

    const list = this.listTarget;
    const top = list.getBoundingClientRect().top;
    const row = Array.from(list.children).find((child) => child.getBoundingClientRect().bottom > top && child.getClientRects().length > 0);
    this.position = row ? { row, offset: row.getBoundingClientRect().top - top } : null;
  }

  restorePosition() {
    const { row, offset } = this.position || {};
    if (!row?.isConnected) return this.rememberPosition();

    const delta = row.getBoundingClientRect().top - this.listTarget.getBoundingClientRect().top - offset;
    if (Math.abs(delta) < 1) return;

    this.autoScrollUntil = performance.now() + 50;
    this.listTarget.scrollTop += delta;
  }

  // Extra room below an anchored turn, so it can sit near the top before the reply fills the screen.
  updateSpacer() {
    const list = this.listTarget;
    const anchor = this.anchoredTurn;
    let room = 0;

    if (anchor?.isConnected) {
      const below = list.scrollHeight - parseFloat(list.style.paddingBottom || this.basePadding) - this.offsetInList(anchor);
      room = Math.max(0, list.clientHeight - this.anchorPeekValue - below);
    }
    list.style.paddingBottom = room > 0 ? `${this.basePadding + room}px` : "";
  }

  offsetInList(element) {
    const list = this.listTarget;
    return element.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
  }

  // Selecting text or moving through the thread with the keyboard holds it still.
  onSelectionChange() {
    const selection = document.getSelection();
    this.selecting = !!selection && !selection.isCollapsed && this.listTarget.contains(selection.anchorNode);
  }

  onListFocusIn(event) {
    this.keyboardInside = event.target !== this.listTarget && event.target.matches(":focus-visible");
  }

  onListFocusOut(event) {
    if (!this.listTarget.contains(event.relatedTarget)) this.keyboardInside = false;
  }

  // The jump button shows whenever you are away from the bottom; data-unread is set when
  // messages arrived meanwhile, so the button can say "New messages".
  toggleJump(show, { unread = false } = {}) {
    if (!this.hasJumpTarget) return;

    const jump = this.jumpTarget;
    this.jumpUnread = show && (unread || this.jumpUnread);
    jump.toggleAttribute("data-unread", this.jumpUnread);
    if (jump.hidden === !show) return;

    jump.hidden = !show;
    if (show) this.enter(jump, "bottom");
  }

  keepTypingLast() {
    const typing = this.hasTypingTarget ? this.typingTarget : null;
    if (typing && typing.parentElement === this.listTarget && this.listTarget.lastElementChild !== typing) {
      this.listTarget.append(typing);
    }
  }

  isLast(node) {
    let next = node.nextElementSibling;
    while (next && this.hasTypingTarget && next === this.typingTarget) next = next.nextElementSibling;
    return !next;
  }

  // ---------------------------------------------------------------------------
  // Reactions
  // ---------------------------------------------------------------------------

  // data-action="message#react" data-message-emoji-param="👍"
  // Works on quick reactions, menu reactions and the pills themselves.
  react(event) {
    const emoji = event.params.emoji;
    if (!emoji) return;

    const button = event.currentTarget;
    const item = this.itemFor(button);
    const reactions = this.reactionsFor(item);

    if (this.inMenu(button)) {
      this.closeMenu();
    } else if (event.detail > 0 && !reactions?.contains(button)) {
      // After a pointer pick from an inline quick-reaction bar, drop focus so the bar
      // closes. Keyboard users (event.detail === 0) keep their place.
      button.blur();
    }

    let pressed = true;
    let count = null;

    if (reactions) {
      const pill = this.findReaction(reactions, emoji);

      if (!pill) {
        count = 1;
        this.addReaction(reactions, emoji);
      } else {
        pressed = pill.getAttribute("aria-pressed") !== "true";
        count = this.readCount(pill) + (pressed ? 1 : -1);

        if (count <= 0) {
          this.removeReaction(reactions, pill);
        } else {
          pill.setAttribute("aria-pressed", String(pressed));
          this.writeCount(pill, count);
          if (pressed) this.pop(pill);
        }
      }
    }

    this.dispatch("react", { detail: { emoji, pressed, count: Math.max(count ?? 0, 0), id: item?.dataset.messageId, element: item } });
  }

  findReaction(reactions, emoji) {
    return Array.from(reactions.querySelectorAll("[data-message-emoji-param]")).find(
      (element) => element.dataset.messageEmojiParam === emoji && !element.dataset.messageLeaving,
    );
  }

  addReaction(reactions, emoji) {
    if (!this.hasReactionTemplateTarget) return;

    const pill = this.reactionTemplateTarget.content.firstElementChild.cloneNode(true);
    pill.dataset.messageEmojiParam = emoji;
    pill.setAttribute("aria-pressed", "true");
    this.fill(pill, "emoji", emoji);
    this.writeCount(pill, 1);

    // Keep an "add reaction" button (or anything marked as trailing) at the end.
    reactions.insertBefore(pill, reactions.querySelector("[data-message-trailing]"));
    reactions.hidden = false;
    this.enter(pill, "center");
  }

  removeReaction(reactions, pill) {
    const remove = () => {
      pill.remove();
      if (!reactions.querySelector("[data-message-emoji-param]") && reactions.dataset.messageHideWhenEmpty !== undefined) {
        reactions.hidden = true;
      }
    };

    if (this.reducedMotion.matches) return remove();

    // Exits are quicker and quieter than entrances.
    pill.dataset.messageLeaving = "true";
    pill.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(0.9)" }], {
      duration: 120,
      easing: "ease-out",
      fill: "forwards",
    }).onfinish = remove;
  }

  // ---------------------------------------------------------------------------
  // Actions menu: hover toolbar, press and hold, keyboard
  // ---------------------------------------------------------------------------

  // The menu is a popover="auto" element: it sits in the top layer, closes on Escape and
  // on a click outside, and never locks or dims the page. It has three modes:
  //   "reactions"  The emoji row above the bubble (toolbar smiley).
  //   "menu"       The emoji row above the bubble and the actions below it (More, Shift+F10).
  //   "full"       Press and hold on touch screens: the page dims and the bubble is lifted, like WhatsApp.

  // data-action="message#openReactions" on a toolbar button.
  openReactions(event) {
    this.toggleMenu(this.itemFor(event.currentTarget), "reactions", event.currentTarget);
  }

  // data-action="message#openMenu" on a toolbar button. Can also be called with a message row and a mode.
  openMenu(itemOrEvent, mode = "menu") {
    if (itemOrEvent instanceof Event) {
      this.toggleMenu(this.itemFor(itemOrEvent.currentTarget), "menu", itemOrEvent.currentTarget);
    } else {
      this.showMenu(itemOrEvent, mode);
    }
  }

  // A second click on the button that opened the menu closes it, like a dropdown. The click
  // outside already closed it (light dismiss), so a close that just happened counts too.
  toggleMenu(item, mode, opener) {
    const last = this.lastMenuClose;
    const sameMenu = (state) => state && state.item === item && state.mode === mode;
    if ((this.menuOpen && sameMenu({ item: this.menuItem, mode: this.menuMode })) || (sameMenu(last) && performance.now() - last.at < 300)) {
      this.closeMenu();
      return;
    }
    this.showMenu(item, mode, opener);
  }

  showMenu(item, mode, opener = document.activeElement) {
    const bubble = item && this.bubbleFor(item);
    if (!this.hasMenuTarget || !bubble) return;

    const menu = this.menuTarget;
    if (this.menuOpen) menu.hidePopover();

    this.menuItem = item;
    this.menuMode = mode;
    this.menuOpener = opener;
    menu.dataset.mode = mode;
    this.mirror(bubble, mode);

    menu.showPopover();
    this.positionMenu(item, bubble, mode);
    this.animateMenu(mode);
    menu.querySelector("button:not([disabled])")?.focus({ preventScroll: true });

    window.addEventListener("resize", this.closeMenu);
    window.addEventListener("scroll", this.onMenuScroll, { capture: true, passive: true });
  }

  closeMenu() {
    if (this.menuOpen) this.menuTarget.hidePopover();
  }

  get menuOpen() {
    return this.hasMenuTarget && this.menuTarget.matches(":popover-open");
  }

  menuTargetConnected(menu) {
    menu.addEventListener("click", this.onMenuClick);
    menu.addEventListener("keydown", this.onMenuKeydown);
    menu.addEventListener("beforetoggle", this.onMenuBeforeToggle);
    menu.addEventListener("toggle", this.onMenuToggle);
  }

  menuTargetDisconnected(menu) {
    menu.removeEventListener("click", this.onMenuClick);
    menu.removeEventListener("keydown", this.onMenuKeydown);
    menu.removeEventListener("beforetoggle", this.onMenuBeforeToggle);
    menu.removeEventListener("toggle", this.onMenuToggle);
  }

  onMenuClick(event) {
    // In "full" mode the dimmed page belongs to the menu: a tap on it, or on the lifted bubble, closes the menu.
    const panel = this.hasMenuPanelTarget ? this.menuPanelTarget : this.menuTarget;
    if (!panel.contains(event.target) || this.previewElement?.contains(event.target)) this.closeMenu();
  }

  // Runs before the menu hides, while focus is still inside it.
  onMenuBeforeToggle(event) {
    if (event.newState === "closed") this.restoreMenuFocus = this.menuTarget.contains(document.activeElement);
  }

  onMenuToggle(event) {
    if (event.newState !== "closed" || this.menuOpen) return; // Reopened for another message in the meantime

    window.removeEventListener("resize", this.closeMenu);
    window.removeEventListener("scroll", this.onMenuScroll, { capture: true });
    if (this.menuFrame) cancelAnimationFrame(this.menuFrame);
    this.menuFrame = null;
    if (this.hasMenuPreviewTarget) this.menuPreviewTarget.replaceChildren();
    delete this.menuTarget.dataset.mode;

    // Escape, Copy and custom actions hand focus back to the button that opened the menu.
    // Reply moves it to the composer, and a click elsewhere keeps it where the click put it.
    const focusLost = !document.activeElement || document.activeElement === document.body;
    if (this.restoreMenuFocus && focusLost && this.menuOpener?.isConnected) this.menuOpener.focus({ preventScroll: true });

    this.lastMenuClose = { item: this.menuItem, mode: this.menuMode, at: performance.now() };
    this.menuItem = null;
    this.menuMode = null;
    this.menuOpener = null;
    this.restoreMenuFocus = false;
  }

  // The menu follows its message while the page or the thread scrolls, and closes once the
  // message is out of view. The lifted bubble of "full" mode can't follow, so it closes.
  onMenuScroll(event) {
    if (event.target instanceof Node && this.menuTarget.contains(event.target)) return;
    if (this.menuMode === "full") {
      this.closeMenu();
      return;
    }
    if (this.menuFrame) return;

    this.menuFrame = requestAnimationFrame(() => {
      this.menuFrame = null;
      const bubble = this.menuItem && this.bubbleFor(this.menuItem);
      if (!this.menuOpen || !bubble?.isConnected || this.outOfView(bubble)) {
        this.closeMenu();
        return;
      }
      this.positionMenu(this.menuItem, bubble, this.menuMode);
    });
  }

  outOfView(element) {
    const rect = element.getBoundingClientRect();
    const view = this.hasListTarget && this.listTarget.contains(element) ? this.listTarget.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
    return rect.bottom < view.top || rect.top > view.bottom;
  }

  // Arrow keys move between the menu buttons; Home and End jump to the ends.
  onMenuKeydown(event) {
    const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: "first", End: "last" };
    if (!(event.key in keys)) return;

    const buttons = Array.from(this.menuTarget.querySelectorAll("button:not([disabled])")).filter(
      (button) => button.getClientRects().length > 0 && !this.previewElement?.contains(button),
    );
    if (buttons.length === 0) return;

    event.preventDefault();
    const index = buttons.indexOf(document.activeElement);
    const step = keys[event.key];
    const next = step === "first" ? 0 : step === "last" ? buttons.length - 1 : (index + step + buttons.length) % buttons.length;
    buttons[next].focus();
  }

  // "full": the pressed bubble is copied into the menu, above the dimmed page, the way WhatsApp
  // lifts a message. Events and ids are stripped from the copy.
  // "menu": an empty spacer the size of the bubble, so the reactions sit above the real bubble
  // and the actions below it. Clicks pass through it.
  mirror(bubble, mode) {
    if (!this.hasMenuPreviewTarget) return;

    const preview = this.menuPreviewTarget;
    const rect = bubble.getBoundingClientRect();
    preview.replaceChildren();
    preview.hidden = mode === "reactions";
    preview.style.height = mode === "menu" ? `${rect.height}px` : "";
    preview.style.width = mode === "menu" ? `${rect.width}px` : "";
    preview.style.pointerEvents = mode === "menu" ? "none" : "";
    if (mode !== "full") return;

    const copy = bubble.cloneNode(true);
    [copy, ...copy.querySelectorAll("*")].forEach((element) => {
      ["id", "data-action", "data-controller", "data-message-target", "tabindex"].forEach((name) => element.removeAttribute(name));
    });
    copy.inert = true;
    copy.setAttribute("aria-hidden", "true");
    copy.style.width = `${rect.width}px`;
    copy.style.maxWidth = "100%";
    copy.style.margin = "0";
    preview.append(copy);
  }

  positionMenu(item, bubble, mode) {
    if (!this.hasMenuPanelTarget) return;

    const panel = this.menuPanelTarget;
    const preview = this.hasMenuPreviewTarget ? this.menuPreviewTarget : null;
    const rect = bubble.getBoundingClientRect();
    const gap = 6;
    const edge = 8;
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = window.innerHeight;

    // Outgoing messages open their menu aligned to the end side (right, or left in RTL).
    const outgoing = item.matches("[data-message-outgoing]");
    const alignRight = outgoing !== (getComputedStyle(bubble).direction === "rtl");
    panel.style.alignItems = alignRight ? "flex-end" : "flex-start";
    panel.style.maxWidth = `${viewportWidth - edge * 2}px`;
    if (preview && mode === "menu") {
      preview.hidden = false;
      preview.style.height = `${rect.height}px`;
    }

    let height = panel.offsetHeight;
    let top = null;
    let below = false;

    if (preview && mode !== "reactions") {
      // Wrap the bubble: reactions above, actions below, the bubble (real or lifted) in between.
      top = rect.top - preview.offsetTop;
      if (mode === "menu" && (top < edge || top + height > viewportHeight - edge)) {
        // No room around the bubble: stack the reactions and actions above it, or below it.
        preview.hidden = true;
        height = panel.offsetHeight;
        top = null;
      }
    }

    if (top === null) {
      top = rect.top - height - gap;
      if (top < edge) {
        top = rect.bottom + gap;
        below = true;
      }
    }

    const width = panel.offsetWidth;
    const left = alignRight ? rect.right - width : rect.left;
    panel.style.left = `${this.clamp(left, edge, viewportWidth - width - edge)}px`;
    panel.style.top = `${this.clamp(top, edge, viewportHeight - height - edge)}px`;
    panel.style.transformOrigin = `${alignRight ? "right" : "left"} ${below ? "top" : "bottom"}`;
  }

  animateMenu(mode) {
    if (this.reducedMotion.matches) return;

    if (mode === "full") this.menuTarget.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: "ease-out" });

    const panel = this.hasMenuPanelTarget ? this.menuPanelTarget : this.menuTarget;
    Array.from(panel.children)
      .filter((child) => child !== this.previewElement && child.getClientRects().length > 0)
      .forEach((child) => {
        child.animate(
          [
            { opacity: 0, transform: "scale(0.96)" },
            { opacity: 1, transform: "scale(1)" },
          ],
          { duration: 180, easing: EASE_OUT },
        );
      });
  }

  // Press and hold on touch screens
  onPointerDown(event) {
    if (event.pointerType === "mouse" || !event.isPrimary || !this.hasMenuTarget) return;

    const bubble = event.target.closest(BUBBLE);
    if (!bubble || !this.owns(bubble)) return;

    this.cancelPress();
    this.press = {
      bubble,
      x: event.clientX,
      y: event.clientY,
      timer: setTimeout(() => this.longPress(), this.longPressDelayValue),
    };

    window.addEventListener("pointermove", this.onPointerMove, { passive: true });
    window.addEventListener("pointerup", this.cancelPress);
    window.addEventListener("pointercancel", this.cancelPress); // fired when the browser starts scrolling
    window.addEventListener("scroll", this.cancelPress, { capture: true, passive: true });
  }

  onPointerMove(event) {
    if (this.press && Math.hypot(event.clientX - this.press.x, event.clientY - this.press.y) > 10) this.cancelPress();
  }

  cancelPress() {
    if (this.press) clearTimeout(this.press.timer);
    this.press = null;
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.cancelPress);
    window.removeEventListener("pointercancel", this.cancelPress);
    window.removeEventListener("scroll", this.cancelPress, { capture: true });
  }

  longPress() {
    const bubble = this.press?.bubble;
    this.cancelPress();
    if (!bubble) return;

    try {
      navigator.vibrate?.(10); // Android only; iOS ignores it
    } catch {
      // Vibration can be blocked by permissions policy
    }

    // Lifting the finger must not also follow a link inside the bubble.
    this.suppressClickUntil = performance.now() + 700;
    document.addEventListener("click", this.suppressClick, { capture: true, once: true });

    this.openMenu(this.itemFor(bubble), "full");
  }

  suppressClick(event) {
    if (performance.now() > this.suppressClickUntil || this.inMenu(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
  }

  // Android fires contextmenu on a long press: use it and keep the native menu away.
  onContextMenu(event) {
    const bubble = event.target.closest(BUBBLE);
    if (!bubble || !this.owns(bubble) || !this.hasMenuTarget) return;
    if (!this.press && !this.coarsePointer.matches) return; // Right-click with a mouse keeps the browser menu

    event.preventDefault();
    if (this.press) this.longPress();
  }

  // Shift+F10 or the context menu key opens the menu of the focused message.
  onKeydown(event) {
    if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return;

    const item = document.activeElement?.closest(ITEM);
    if (!item || !this.owns(item) || !this.hasMenuTarget) return;

    event.preventDefault();
    this.showMenu(item, "menu");
  }

  // ---------------------------------------------------------------------------
  // Message actions
  // ---------------------------------------------------------------------------

  // data-action="message#reply". Cancel the message:reply event to handle it yourself.
  reply(event) {
    const item = this.itemFor(event.currentTarget);
    this.closeMenu();
    if (!item) return;

    const detail = {
      id: item.dataset.messageId,
      author: item.dataset.messageAuthor || "",
      text: this.textOf(this.bubbleFor(item)),
      href: item.id ? `#${item.id}` : null,
      element: item,
    };

    if (this.dispatch("reply", { detail, cancelable: true }).defaultPrevented) return;
    this.startReply(detail);
  }

  startReply(detail) {
    if (!this.hasInputTarget) return;

    this.replyTo = detail;
    if (this.hasReplyInputTarget) this.replyInputTarget.value = detail.id || "";

    if (this.hasReplyPreviewTarget) {
      const preview = this.replyPreviewTarget;
      this.fill(preview, "reply-author", detail.author);
      this.fill(preview, "reply-text", detail.text);
      if (preview.hidden) {
        preview.hidden = false;
        this.enter(preview, "bottom");
      }
    }

    this.inputTarget.focus();
  }

  // data-action="message#cancelReply" on the reply preview's close button. Escape in the input also works.
  cancelReply(event) {
    this.replyTo = null;
    if (this.hasReplyInputTarget) this.replyInputTarget.value = "";
    if (this.hasReplyPreviewTarget) this.replyPreviewTarget.hidden = true;
    if (event?.type === "click" && this.hasInputTarget) this.inputTarget.focus();
  }

  // data-action="message#copy". Copies the text slot (or the bubble's text).
  async copy(event) {
    const item = this.itemFor(event.currentTarget);
    this.closeMenu();
    if (!item) return;

    const text = this.textOf(this.bubbleFor(item));
    try {
      await navigator.clipboard.writeText(text);
      this.announce(this.copiedLabelValue);
    } catch {
      // Clipboard needs a secure context (https or localhost)
    }

    this.dispatch("copy", { detail: { text, id: item.dataset.messageId, element: item } });
  }

  // data-action="message#act" data-message-name-param="delete": closes the menu and
  // dispatches message:action with the name, so you can wire up edit, delete, pin…
  act(event) {
    const item = this.itemFor(event.currentTarget);
    this.closeMenu();
    this.dispatch("action", { detail: { name: event.params.name, id: item?.dataset.messageId, element: item } });
  }

  // ---------------------------------------------------------------------------
  // Show more / show less
  // ---------------------------------------------------------------------------

  // data-action="message#expand" aria-controls="<id of the text>" aria-expanded="false"
  // Toggles data-expanded on the text (style it with line-clamp-6 data-expanded:line-clamp-none).
  expand(event) {
    const button = event.currentTarget;
    const text = document.getElementById(button.getAttribute("aria-controls"));
    const expanded = button.getAttribute("aria-expanded") !== "true";

    button.setAttribute("aria-expanded", String(expanded));
    text?.toggleAttribute("data-expanded", expanded);
    if (!expanded) this.revealIfOffscreen(text);
  }

  // After collapsing a long message, bring its start back into view if it scrolled away.
  revealIfOffscreen(element) {
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const viewport = this.hasListTarget ? this.listTarget.getBoundingClientRect() : { top: 0 };
    if (rect.top < viewport.top) element.scrollIntoView({ block: "nearest", behavior: this.reducedMotion.matches ? "auto" : "smooth" });
  }

  // ---------------------------------------------------------------------------
  // Pressed-state buttons (feedback, bookmark, pin...)
  // ---------------------------------------------------------------------------

  // data-action="message#toggle"
  // Add data-message-group="feedback" to make buttons mutually exclusive.
  toggle(event) {
    const button = event.currentTarget;
    const pressed = button.getAttribute("aria-pressed") !== "true";
    const group = button.dataset.messageGroup;

    if (pressed && group) {
      this.element.querySelectorAll(`[data-message-group="${group}"][aria-pressed="true"]`).forEach((other) => {
        if (other !== button) other.setAttribute("aria-pressed", "false");
      });
    }

    button.setAttribute("aria-pressed", String(pressed));
    if (pressed) this.pop(button);

    const item = this.itemFor(button);
    this.dispatch("toggle", {
      detail: { pressed, group, value: button.dataset.messageValue, id: item?.dataset.messageId, element: button },
    });
  }

  // ---------------------------------------------------------------------------
  // Composer
  // ---------------------------------------------------------------------------

  // data-action="submit->message#send" on the form
  send(event) {
    if (!this.hasInputTarget) return;

    const text = this.inputTarget.value.trim();
    if (!text) {
      event?.preventDefault();
      return;
    }

    if (!this.optimisticValue) {
      // Let the form submit to Rails; the message comes back as a Turbo Stream.
      // Clear the composer only once the server accepted it, so nothing is lost on errors.
      const form = event?.target instanceof HTMLFormElement ? event.target : this.inputTarget.form;
      if (!event && form) form.requestSubmit();
      form?.addEventListener(
        "turbo:submit-end",
        (submitEnd) => {
          if (submitEnd.detail.success) this.clearComposer();
        },
        { once: true },
      );
      return;
    }

    event?.preventDefault();
    const replyTo = this.replyTo;
    let message = null;

    if (this.hasListTarget && this.hasOutgoingTemplateTarget) {
      // Only the latest outgoing message shows a delivery status.
      this.listTarget.querySelectorAll('[data-message-slot="status"]').forEach((status) => status.remove());
      message = this.append(this.outgoingTemplateTarget, text, { replyTo });
    }

    this.clearComposer();
    this.inputTarget.focus();
    this.dispatch("sent", { detail: { text, element: message, replyTo: replyTo?.id ?? null } });
  }

  clearComposer() {
    this.inputTarget.value = "";
    this.resize();
    this.cancelReply();
  }

  // data-action="keydown->message#composerKeydown" on the textarea.
  // Enter sends (new line on touch keyboards unless sendOnTouchEnter), Shift+Enter adds
  // a new line, Escape cancels a reply. Ignores IME composition.
  composerKeydown(event) {
    if (event.key === "Escape" && this.replyTo) {
      event.preventDefault();
      this.cancelReply();
      return;
    }
    if (event.key !== "Enter" || event.shiftKey || event.isComposing || this.enterInsertsNewLine) return;

    event.preventDefault();
    if (this.optimisticValue) this.send();
    else this.inputTarget.form?.requestSubmit();
  }

  // Kept for existing markup: data-action="keydown.enter->message#submitOnEnter"
  submitOnEnter(event) {
    this.composerKeydown(event);
  }

  // data-action="input->message#resize"
  resize() {
    const input = this.inputTarget;
    input.style.height = "auto";
    input.style.height = `${Math.min(input.scrollHeight, this.maxInputHeightValue)}px`;
    input.style.overflowY = input.scrollHeight > this.maxInputHeightValue ? "auto" : "hidden";

    if (this.hasSubmitTarget) this.submitTarget.disabled = input.value.trim() === "";
  }

  get enterInsertsNewLine() {
    return this.coarsePointer.matches && !this.sendOnTouchEnterValue;
  }

  // Public: clones a template, fills its slots and adds it to the thread. The list
  // observer animates it and scrolls it into view.
  append(template, text, { replyTo = null } = {}) {
    if (!this.hasListTarget) return null;

    const message = template.content.firstElementChild.cloneNode(true);
    const now = new Date();

    this.fill(message, "text", text);
    this.fill(message, "time", now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }));
    message.querySelectorAll("time[data-message-slot]").forEach((time) => (time.dateTime = now.toISOString()));

    const quote = message.querySelector('[data-message-slot="quote"]');
    if (quote && replyTo) {
      this.fill(quote, "quote-author", replyTo.author);
      this.fill(quote, "quote-text", replyTo.text);
      if (quote.tagName === "A" && replyTo.href) quote.setAttribute("href", replyTo.href);
      quote.hidden = false;
    } else {
      quote?.remove();
    }

    // Messages go above the typing indicator when it lives inside the list.
    const typing = this.hasTypingTarget && this.typingTarget.parentElement === this.listTarget ? this.typingTarget : null;
    this.listTarget.insertBefore(message, typing);
    return message;
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  owns(element) {
    return element.closest('[data-controller~="message"]') === this.element;
  }

  get previewElement() {
    return this.hasMenuPreviewTarget ? this.menuPreviewTarget : null;
  }

  inMenu(element) {
    return this.hasMenuTarget && this.menuTarget.contains(element);
  }

  // The message row an element belongs to. Inside the menu, the message it was opened for.
  itemFor(element) {
    if (this.inMenu(element)) return this.menuItem;
    const item = element.closest(ITEM);
    return item && this.owns(item) ? item : this.element;
  }

  bubbleFor(item) {
    return item.matches(BUBBLE) ? item : item.querySelector(BUBBLE);
  }

  reactionsFor(item) {
    return (item || this.element).querySelector('[data-message-target~="reactions"]');
  }

  textOf(bubble) {
    if (!bubble) return "";
    const slot = bubble.querySelector('[data-message-slot="text"]');
    return (slot || bubble).innerText.trim();
  }

  fill(root, slot, value) {
    root.querySelectorAll(`[data-message-slot="${slot}"]`).forEach((element) => (element.textContent = value));
  }

  readCount(pill) {
    const count = pill.querySelector('[data-message-slot="count"]');
    return count ? parseInt(count.textContent, 10) || 0 : 0;
  }

  writeCount(pill, value) {
    this.fill(pill, "count", value);
  }

  clamp(value, min, max) {
    return Math.min(Math.max(value, min), Math.max(min, max));
  }

  announce(text) {
    if (!this.liveRegion) {
      this.liveRegion = document.createElement("span");
      this.liveRegion.setAttribute("aria-live", "polite");
      this.liveRegion.style.cssText = "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap";
      this.element.append(this.liveRegion);
    }
    this.liveRegion.textContent = "";
    requestAnimationFrame(() => (this.liveRegion.textContent = text));
  }

  // Entrance for new bubbles and pills: a short rise and scale from the sender's side.
  // Never from scale(0), always under 300ms, with a strong ease-out.
  enter(element, side) {
    if (this.reducedMotion.matches) return;

    const rtl = getComputedStyle(element).direction === "rtl";
    const origins = {
      start: rtl ? "bottom right" : "bottom left",
      end: rtl ? "bottom left" : "bottom right",
      center: "center",
      bottom: "bottom center",
    };
    element.style.transformOrigin = origins[side] || side;
    element.animate(
      [
        { opacity: 0, transform: "translateY(6px) scale(0.95)" },
        { opacity: 1, transform: "translateY(0) scale(1)" },
      ],
      { duration: 220, easing: EASE_OUT },
    );
  }

  // Press feedback for reactions and toggles: the emoji or icon inside gets a quick,
  // slightly playful pop. The button itself never scales.
  pop(element) {
    if (this.reducedMotion.matches) return;

    // Buttons can swap an outline icon for a filled one when pressed: animate the visible one.
    const content = Array.from(element.querySelectorAll('[data-message-slot="emoji"], svg')).find(
      (candidate) => candidate.getClientRects().length > 0,
    );
    if (!content) return;

    content.animate([{ transform: "scale(0.92)" }, { transform: "scale(1.06)", offset: 0.55 }, { transform: "scale(1)" }], {
      duration: 200,
      easing: EASE_OUT,
    });
  }
}
