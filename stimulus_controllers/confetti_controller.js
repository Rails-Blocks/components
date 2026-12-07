import { Controller } from "@hotwired/stimulus";

// Confetti
//
// A dependency-free confetti effect drawn on one shared <canvas>.
//
//   <button data-controller="confetti" data-action="confetti#fire">Celebrate</button>
//
// Three effects:
//
//   1. burst     - a cone of confetti from the clicked element (or the viewport).
//   2. cannons   - two cannons firing from the bottom corners of the screen.
//   3. fireworks - a few round bursts at random spots over a second and a half.
//
// Performance: every controller on the page shares a single fixed canvas. It
// is created on the first shot, sized to the viewport and device pixel ratio,
// and removed once the last piece has faded, so an idle page has no canvas
// and no animation frame running. Particles are plain objects (no DOM node
// each) and their number is capped.
//
// Trigger it from other code with a custom event:
//
//   <div data-controller="confetti" data-action="confetti:fire@window->confetti#fire"></div>
//   window.dispatchEvent(new CustomEvent("confetti:fire", { detail: { effect: "cannons" } }))
//
// or import the function directly:
//
//   import { confetti } from "controllers/confetti_controller"
//   confetti({ effect: "fireworks" })

const MAX_PARTICLES = 500;
const MAX_PIXEL_RATIO = 2;
const FRAME_MS = 1000 / 60;

const DEFAULTS = {
  effect: "burst",
  particleCount: 80,
  spread: 70,
  angle: 90,
  velocity: 40,
  gravity: 1,
  decay: 0.9,
  scalar: 1,
  duration: 3000,
  colors: ["#f43f5e", "#f97316", "#facc15", "#22c55e", "#06b6d4", "#3b82f6", "#a855f7", "#ec4899"],
  shapes: ["square", "strip", "circle"],
};

export default class extends Controller {
  static values = {
    // "burst", "cannons" or "fireworks".
    effect: { type: String, default: DEFAULTS.effect },
    // Where a burst starts: "element" (the clicked element, or this element)
    // or "viewport" (the middle of the screen).
    origin: { type: String, default: "element" },
    // How many pieces per shot. Cannons and fireworks split them up.
    particleCount: { type: Number, default: DEFAULTS.particleCount },
    // Width of the cone in degrees. 360 sprays in every direction.
    spread: { type: Number, default: DEFAULTS.spread },
    // Direction of the cone in degrees. 90 is straight up.
    angle: { type: Number, default: DEFAULTS.angle },
    // Initial speed. Higher values throw confetti further.
    velocity: { type: Number, default: DEFAULTS.velocity },
    // How fast pieces fall. 0 floats, 1 is normal, 2 is heavy.
    gravity: { type: Number, default: DEFAULTS.gravity },
    // Air resistance: how much speed a piece keeps each frame (0 to 1).
    decay: { type: Number, default: DEFAULTS.decay },
    // Size multiplier for every piece.
    scalar: { type: Number, default: DEFAULTS.scalar },
    // How long pieces live, in milliseconds, before they fade out.
    duration: { type: Number, default: DEFAULTS.duration },
    // Any CSS colors.
    colors: { type: Array, default: DEFAULTS.colors },
    // "square", "strip", "circle", "star", or any text such as an emoji.
    shapes: { type: Array, default: DEFAULTS.shapes },
    // Fire once when the element connects, e.g. on a success page or a
    // message rendered by a Turbo Stream.
    autoFire: { type: Boolean, default: false },
  };

  connect() {
    // Turbo shows cached pages as previews: don't celebrate twice.
    if (this.autoFireValue && !document.documentElement.hasAttribute("data-turbo-preview")) {
      this.autoFireFrame = requestAnimationFrame(() => this.fire());
    }
  }

  disconnect() {
    cancelAnimationFrame(this.autoFireFrame);
    confettiCanvas.removeOwner(this);
  }

  // ---- Actions -------------------------------------------------------------

  // Use as an action (data-action="confetti#fire") or call it from code.
  // Action params (data-confetti-effect-param="cannons") and the detail of a
  // custom event override the controller's values for that one shot.
  fire(event) {
    const options = { ...this.options, ...this.overridesFrom(event) };

    if (!options.origin || options.origin === "element") {
      const target = event?.currentTarget;
      options.origin = target instanceof Element && this.element.contains(target) ? target : this.element;
    }

    launch(options, this);
  }

  // Remove every piece this controller fired.
  clear() {
    confettiCanvas.removeOwner(this);
  }

  // ---- Options -------------------------------------------------------------

  get options() {
    return {
      effect: this.effectValue,
      origin: this.originValue,
      particleCount: this.particleCountValue,
      spread: this.spreadValue,
      angle: this.angleValue,
      velocity: this.velocityValue,
      gravity: this.gravityValue,
      decay: this.decayValue,
      scalar: this.scalarValue,
      duration: this.durationValue,
      colors: this.colorsValue,
      // Fireworks default to round sparks unless shapes were set.
      shapes: this.element.hasAttribute(`data-${this.identifier}-shapes-value`) ? this.shapesValue : undefined,
    };
  }

  overridesFrom(event) {
    const overrides = {};
    const params = event?.params || {};
    for (const key of Object.keys(DEFAULTS).concat("origin")) {
      if (params[key] !== undefined) overrides[key] = params[key];
    }
    // Click events also have a (numeric) detail, so only use objects.
    if (event instanceof CustomEvent && event.detail && typeof event.detail === "object") {
      Object.assign(overrides, event.detail);
    }
    return overrides;
  }
}

// ---- Public function --------------------------------------------------------

// Fire confetti from anywhere. `origin` can be an element, { x, y } in
// viewport fractions (0 to 1), or left out for the middle of the screen.
export function confetti(options = {}) {
  launch(options, null);
}

// ---- Effects ----------------------------------------------------------------

function launch(rawOptions, owner) {
  const options = { ...DEFAULTS, ...stripUndefined(rawOptions) };
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = confettiCanvas;
  canvas.start();

  const { width, height } = canvas;
  const count = Math.max(0, Math.round(options.particleCount));

  // Reduced motion: a few pieces appear around the origin and fade in place.
  if (reducedMotion) {
    const center = options.effect === "burst" ? resolveOrigin(options.origin, width, height) : { x: width / 2, y: height / 2 };
    canvas.add(still(center, Math.min(count, 24), options), owner);
    return;
  }

  if (options.effect === "cannons") {
    // Reach most of the screen height on tall viewports too.
    const velocity = Math.max(options.velocity, height * 0.075);
    const perWave = Math.ceil(count / 6);
    const shoot = () => {
      canvas.add(burst({ x: 0, y: height }, perWave, { ...options, angle: 60, spread: 55, velocity }), owner);
      canvas.add(burst({ x: width, y: height }, perWave, { ...options, angle: 120, spread: 55, velocity }), owner);
    };
    canvas.schedule(shoot, 3, 180, owner);
  } else if (options.effect === "fireworks") {
    const perBurst = Math.ceil(count / 2);
    const shapes = rawOptions.shapes || ["circle"];
    const velocity = options.velocity * 0.7 * Math.max(1, height / 900);
    const shoot = () => {
      const colors = sample(options.colors, 2);
      const x = width * (0.15 + Math.random() * 0.7);
      const y = height * (0.15 + Math.random() * 0.3);
      canvas.add(burst({ x, y }, perBurst, { ...options, colors, shapes, spread: 360, velocity, gravity: options.gravity * 0.5, decay: 0.92, duration: options.duration * 0.6 }), owner);
    };
    canvas.schedule(shoot, 5, 300, owner);
  } else {
    canvas.add(burst(resolveOrigin(options.origin, width, height), count, options), owner);
  }
}

function resolveOrigin(origin, width, height) {
  if (origin instanceof Element) {
    const rect = origin.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }
  if (origin && typeof origin === "object") {
    return { x: (origin.x ?? 0.5) * width, y: (origin.y ?? 0.5) * height };
  }
  return { x: width / 2, y: height * 0.6 };
}

function burst({ x, y }, count, options) {
  const particles = [];
  const shapes = options.shapes.map(parseShape);

  for (let i = 0; i < count; i++) {
    const angle = ((options.angle + (Math.random() - 0.5) * options.spread) * Math.PI) / 180;
    const speed = options.velocity * (0.5 + Math.random() * 0.6);
    particles.push(createParticle(x, y, Math.cos(angle) * speed, -Math.sin(angle) * speed, options, pick(shapes)));
  }
  return particles;
}

function still({ x, y }, count, options) {
  const shapes = options.shapes.map(parseShape);
  const particles = [];

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const distance = 16 + Math.random() * 48 * options.scalar;
    const particle = createParticle(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, 0, 0, options, pick(shapes));
    Object.assign(particle, { gravity: 0, decay: 1, spin: 0, tiltSpeed: 0, drift: 0, ttl: 60 });
    particles.push(particle);
  }
  return particles;
}

function createParticle(x, y, vx, vy, options, shape) {
  const isText = shape.kind === "text";
  const ttl = (options.duration / FRAME_MS) * (0.8 + Math.random() * 0.4);

  return {
    x,
    y,
    vx,
    vy,
    shape,
    color: pick(options.colors),
    size: 9 * options.scalar * (0.7 + Math.random() * 0.6) * (isText ? 2.2 : 1),
    rotation: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * (isText ? 0.08 : 0.3),
    // Tilt flips a piece around its own axis, like paper catching the air.
    tilt: Math.random() * Math.PI * 2,
    tiltSpeed: isText ? 0 : 0.05 + Math.random() * 0.1,
    // Wobble sways it from side to side as it falls.
    wobble: Math.random() * Math.PI * 2,
    wobbleSpeed: 0.03 + Math.random() * 0.06,
    drift: 0.6 * options.scalar,
    gravity: options.gravity * 3,
    decay: options.decay,
    life: 0,
    ttl,
    owner: null,
  };
}

// ---- Shapes -----------------------------------------------------------------

// Shapes are drawn in a 1x1 box and scaled by the particle's transform.
const CIRCLE = typeof Path2D === "undefined" ? null : new Path2D();
CIRCLE?.arc(0, 0, 0.5, 0, Math.PI * 2);

const STAR = typeof Path2D === "undefined" ? null : new Path2D();
for (let i = 0; i < 10; i++) {
  const radius = i % 2 === 0 ? 0.6 : 0.26;
  const angle = (i * Math.PI) / 5 - Math.PI / 2;
  STAR?.[i === 0 ? "moveTo" : "lineTo"](Math.cos(angle) * radius, Math.sin(angle) * radius);
}
STAR?.closePath();

const BUILT_IN_SHAPES = ["square", "strip", "circle", "star"];
const textSprites = new Map();

function parseShape(shape) {
  const name = String(shape);
  if (BUILT_IN_SHAPES.includes(name)) return { kind: name };
  return { kind: "text", sprite: textSprite(name) };
}

// Text (emoji) is rendered once to a small bitmap, then drawn as an image.
function textSprite(text) {
  if (!textSprites.has(text)) {
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 64;
    const context = sprite.getContext("2d");
    context.font = '48px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(text, 32, 36);
    textSprites.set(text, sprite);
  }
  return textSprites.get(text);
}

// ---- Shared canvas ----------------------------------------------------------

class ConfettiCanvas {
  constructor() {
    this.particles = [];
    this.emitters = [];
    this.canvas = null;
    this.frame = null;
    this.width = 0;
    this.height = 0;
    this.tick = this.tick.bind(this);
    this.onResize = () => (this.resizePending = true);
  }

  start() {
    if (!this.canvas) {
      // Leftovers, e.g. from a page restored out of Turbo's cache.
      document.querySelectorAll("canvas[data-confetti-canvas]").forEach((stale) => stale.remove());

      const canvas = document.createElement("canvas");
      canvas.setAttribute("aria-hidden", "true");
      canvas.setAttribute("data-confetti-canvas", "");
      // Keep it out of Turbo's page snapshots.
      canvas.setAttribute("data-turbo-temporary", "");
      canvas.style.cssText =
        "position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:transparent;pointer-events:none;z-index:2147483647;";
      // The popover API puts the canvas in the top layer, above open modals.
      if ("showPopover" in canvas) canvas.popover = "manual";
      this.canvas = canvas;
      this.context = canvas.getContext("2d");
      window.addEventListener("resize", this.onResize);
    }

    this.attach();
    this.resize();

    if (!this.frame) {
      this.last = performance.now();
      this.frame = requestAnimationFrame(this.tick);
    }
  }

  attach() {
    const canvas = this.canvas;
    if (!canvas.isConnected) document.body.appendChild(canvas);
    if (canvas.popover) {
      // Show it again so it sits above a dialog opened since the last shot.
      if (canvas.matches(":popover-open")) canvas.hidePopover();
      canvas.showPopover();
    }
  }

  resize() {
    this.resizePending = false;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    this.width = this.canvas.clientWidth || window.innerWidth;
    this.height = this.canvas.clientHeight || window.innerHeight;
    this.canvas.width = Math.round(this.width * this.pixelRatio);
    this.canvas.height = Math.round(this.height * this.pixelRatio);
  }

  add(particles, owner) {
    const room = MAX_PARTICLES - this.particles.length;
    for (let i = 0; i < particles.length && i < room; i++) {
      particles[i].owner = owner;
      this.particles.push(particles[i]);
    }
  }

  // Run `shoot` now, then `times - 1` more times every `interval` ms.
  schedule(shoot, times, interval, owner) {
    shoot();
    if (times > 1) this.emitters.push({ shoot, left: times - 1, interval, at: performance.now() + interval, owner });
  }

  removeOwner(owner) {
    this.particles = this.particles.filter((particle) => particle.owner !== owner);
    this.emitters = this.emitters.filter((emitter) => emitter.owner !== owner);
    if (this.canvas && this.particles.length === 0 && this.emitters.length === 0) this.stop();
  }

  tick(now) {
    this.frame = null;

    // Frame-rate independent: `step` is 1 at 60fps, 0.5 at 120fps.
    const step = Math.min(now - this.last, 50) / FRAME_MS;
    this.last = now;

    this.runEmitters(now);

    // Turbo replaces <body> on navigation, taking the canvas with it.
    if (!this.canvas.isConnected) this.attach();
    if (this.resizePending) this.resize();

    const { context, pixelRatio: ratio, height } = this;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, this.canvas.width, this.canvas.height);

    let alive = 0;
    for (const p of this.particles) {
      p.life += step;
      // Gone: faded out, or fallen below the screen.
      if (p.life >= p.ttl || (p.y > height + 50 && p.vy + p.gravity > 0)) continue;

      // Physics
      const keep = Math.pow(p.decay, step);
      p.vx *= keep;
      p.vy *= keep;
      p.wobble += p.wobbleSpeed * step;
      p.x += (p.vx + Math.cos(p.wobble) * p.drift) * step;
      p.y += (p.vy + p.gravity) * step;
      p.rotation += p.spin * step;
      p.tilt += p.tiltSpeed * step;

      // Fade out over the last 30% of its life.
      const progress = p.life / p.ttl;
      context.globalAlpha = progress < 0.7 ? 1 : (1 - progress) / 0.3;

      // Rotate, flip (tilt) and scale in one transform, no save/restore.
      const scale = p.size * ratio;
      const cos = Math.cos(p.rotation) * scale;
      const sin = Math.sin(p.rotation) * scale;
      const flip = p.shape.kind === "text" ? 1 : Math.cos(p.tilt);
      context.setTransform(cos, sin, -sin * flip, cos * flip, p.x * ratio, p.y * ratio);
      this.draw(p);

      this.particles[alive++] = p;
    }
    this.particles.length = alive;

    if (alive === 0 && this.emitters.length === 0) {
      this.stop();
    } else {
      this.frame = requestAnimationFrame(this.tick);
    }
  }

  runEmitters(now) {
    if (this.emitters.length === 0) return;
    for (const emitter of this.emitters) {
      while (emitter.left > 0 && now >= emitter.at) {
        emitter.shoot();
        emitter.left--;
        emitter.at += emitter.interval;
      }
    }
    this.emitters = this.emitters.filter((emitter) => emitter.left > 0);
  }

  draw(p) {
    const context = this.context;
    context.fillStyle = p.color;

    switch (p.shape.kind) {
      case "circle":
        CIRCLE ? context.fill(CIRCLE) : context.fillRect(-0.5, -0.5, 1, 1);
        break;
      case "star":
        STAR ? context.fill(STAR) : context.fillRect(-0.5, -0.5, 1, 1);
        break;
      case "strip":
        context.fillRect(-0.2, -0.75, 0.4, 1.5);
        break;
      case "text":
        context.drawImage(p.shape.sprite, -0.5, -0.5, 1, 1);
        break;
      default:
        context.fillRect(-0.5, -0.5, 1, 1);
    }
  }

  // Idle: no frame scheduled, no listener, no canvas in the page.
  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = null;
    this.particles = [];
    this.emitters = [];
    window.removeEventListener("resize", this.onResize);
    if (this.canvas?.popover && this.canvas.matches(":popover-open")) this.canvas.hidePopover();
    this.canvas?.remove();
    this.canvas = null;
    this.context = null;
  }
}

const confettiCanvas = new ConfettiCanvas();

// ---- Helpers ----------------------------------------------------------------

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function sample(list, count) {
  return [...list].sort(() => Math.random() - 0.5).slice(0, Math.min(count, list.length));
}

function stripUndefined(object) {
  return Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined));
}
