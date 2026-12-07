# Confetti Component

Confetti for moments worth celebrating: a finished onboarding, a first sale, a submitted form. Burst it from a button, fire cannons from the bottom corners of the screen, or launch fireworks, with your own colors, shapes and emoji. One dependency-free Stimulus controller draws every effect on a single shared canvas. Free component.

## Features

- Three effects: `burst` (a cone from the clicked element or the middle of the screen), `cannons` (both bottom corners) and `fireworks` (round bursts at random spots)
- Custom colors, built-in shapes (`square`, `strip`, `circle`, `star`) and any text such as emoji
- Tunable physics: particle count, spread, angle, velocity, gravity, decay, size and lifetime
- Fires on click, on form submit, on any event (including window events), or automatically when the element appears (`auto_fire`), for success pages and Turbo Streams
- Per-shot overrides with action params, so one controller can drive several buttons
- `confetti()` function and a `confetti:fire` window event for firing from JavaScript
- One shared canvas, created on the first shot and removed when the last piece fades; at most 500 pieces on screen
- Reduced motion: pieces appear around the origin and fade in place instead of flying

## Implementation Options

| Option | Best for | Files |
|--------|----------|-------|
| ViewComponent | Ruby API: effect, physics and trigger as options; writes the Stimulus wiring and only non-default values | `app/components/confetti/` |
| Shared partial | Same options and markup as the ViewComponent, for apps without `view_component` | `app/views/shared/components/confetti/` |
| Plain ERB | Full markup control, and one controller driving several buttons with action params | `app/views/components/confetti/` |

All need `app/javascript/controllers/confetti_controller.js`.

## Installation

1. Copy `confetti_controller.js` to `app/javascript/controllers/`. With importmap and `eagerLoadControllersFrom` / `pin_all_from` it registers itself as `confetti`. No other dependency.
2. For the ViewComponent, copy `app/components/confetti/` (needs the `view_component` gem, 4.x).
3. Tailwind CSS v4 (only for the default button styles).

## ViewComponent

```erb
<%# A styled button that bursts confetti from itself %>
<%= render Confetti::Component.new(label: "Celebrate") %>

<%# Rich content as a block, custom shapes and colors %>
<%= render Confetti::Component.new(variant: :secondary, shapes: ["star"], colors: ["#facc15", "#f59e0b"], scalar: 1.3) do %>
  <svg …></svg> Stars
<% end %>

<%# Cannons when the wrapped form is submitted (submit bubbles up to the wrapper) %>
<%= render Confetti::Component.new(tag: :div, on: :submit, effect: :cannons, particle_count: 240) do %>
  <%= form_with model: @signup do |form| %>…<% end %>
<% end %>

<%# Fireworks %>
<%= render Confetti::Component.new(label: "Launch fireworks", effect: :fireworks) %>

<%# After a successful action: fires once when it appears (success page, flash or Turbo Stream) %>
<%= render Confetti::Component.new(auto_fire: true, effect: :cannons) %>
<%= turbo_stream.append "flashes" do %>
  <%= render Confetti::Component.new(auto_fire: true, origin: :viewport, html: { role: "status" }) do %>Your first sale! 🎉<% end %>
<% end %>
```

### Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `label` | String | `nil` | Text of the button. Pass a block (or `with_content`) for richer content; `label` wins if both are given |
| `effect` | Symbol | `:burst` | `:burst`, `:cannons` or `:fireworks` |
| `origin` | Symbol | `:element` | Where a burst starts: `:element` (the trigger) or `:viewport` (middle of the screen) |
| `particle_count` | Numeric | `80` | Pieces per shot. Cannons and fireworks split them across their waves |
| `spread` | Numeric | `70` | Width of the cone in degrees; `360` sprays in every direction |
| `angle` | Numeric | `90` | Direction of the cone in degrees: 90 is up, 0 right, 180 left |
| `velocity` | Numeric | `40` | Initial speed |
| `gravity` | Numeric | `1` | How fast pieces fall; `0` floats, `2` is heavy |
| `decay` | Numeric | `0.9` | Share of its speed a piece keeps each frame (0 to 1) |
| `scalar` | Numeric | `1` | Size multiplier |
| `duration` | Numeric | `3000` | Lifetime in milliseconds before pieces fade |
| `colors` | Array | 8 colors | Any CSS colors |
| `shapes` | Array | `["square", "strip", "circle"]` | `"square"`, `"strip"`, `"circle"`, `"star"`, or any text such as an emoji. Fireworks use circles unless shapes are given |
| `auto_fire` | Boolean | `false` | Fire once when the element connects. Skipped on Turbo cache previews |
| `on` | Symbol/String/false | `:click` (nothing with `auto_fire`) | Event that fires it: `:click`, `:submit`, `"confetti:fire@window"`… `false` renders no trigger |
| `tag` | Symbol | `:button` (`:div` with `auto_fire`) | Element to render. Buttons get `type="button"` unless `html: { type: }` says otherwise |
| `variant` | Symbol | `:primary` on buttons, `:none` otherwise | `:primary` (dark button), `:secondary` (bordered button) or `:none` (no classes) |
| `classes` | String | `nil` | Extra classes |
| `html` | Hash | `{}` | Extra attributes (`id`, `aria`, `data`, `type`, `role`…). A `data: { controller:, action: }` is added next to confetti's, not instead of it |

Values equal to the controller defaults are not written (except `shapes`, written whenever given, because it changes fireworks). Unknown `effect`, `origin` or `variant`, a non-numeric number option, or empty `colors` / `shapes` raise `ArgumentError`. A button with neither `label` nor content raises too.

## Shared Partial

For apps without `view_component`. Same options as locals, same markup, same errors (a spec keeps them identical):

```erb
<%= render "shared/components/confetti/confetti", label: "Celebrate" %>
<%= render "shared/components/confetti/confetti", label: "Emoji", variant: :secondary, shapes: ["🎉", "✨"] %>
<%= render "shared/components/confetti/confetti", tag: :div, on: :submit, effect: :cannons do %>
  <%= form_with model: @signup do |form| %>…<% end %>
<% end %>
<%= render "shared/components/confetti/confetti", auto_fire: true, effect: :cannons %>
```

Pass content as a block or with `content:`.

## Plain ERB

```erb
<button type="button" data-controller="confetti" data-action="confetti#fire"
        data-confetti-effect-value="fireworks">Launch</button>

<%# One controller, several buttons: action params override the values for one shot %>
<div data-controller="confetti">
  <button type="button" data-action="confetti#fire" data-confetti-shapes-param='["star"]'>Stars</button>
  <button type="button" data-action="confetti#fire" data-confetti-shapes-param='["🎉", "✨"]'>Emoji</button>
</div>
```

## Stimulus Controller

### Values

`effect`, `origin`, `particleCount`, `spread`, `angle`, `velocity`, `gravity`, `decay`, `scalar`, `duration`, `colors` (JSON array), `shapes` (JSON array) and `autoFire`, as `data-confetti-*-value` attributes on the controller element. Every value except `autoFire` can be set for one trigger with an action param (`data-confetti-effect-param="cannons"`).

### Actions

| Name | Description |
|------|-------------|
| `confetti#fire` | Fires the effect. Action params and the detail of a custom event override the values for that shot |
| `confetti#clear` | Removes the confetti this controller fired |

### From JavaScript

```js
// With <div data-controller="confetti" data-action="confetti:fire@window->confetti#fire"></div>
window.dispatchEvent(new CustomEvent("confetti:fire", { detail: { effect: "cannons" } }))

import { confetti } from "controllers/confetti_controller"
confetti({ effect: "fireworks" })
```

## Accessibility

- The canvas is `aria-hidden="true"`: confetti is decoration. Always confirm the success in text too (a flash, or a `role="status"` region).
- With `prefers-reduced-motion`, nothing flies: a few pieces appear around the origin and fade in place.
- Keep confetti for real milestones; firing it on every click becomes distracting.

## Troubleshooting

- **Confetti disappears right after a form submit**: the page was replaced (redirect or full Turbo visit) and the controller disconnected, which removes its confetti. Celebrate on the next page with `auto_fire`, or answer the form with a Turbo Stream that keeps it on the page.
- **Nothing happens on a `<div>`**: Stimulus has no default event for a div. The ViewComponent and partial always write the event (`click->confetti#fire`); in plain ERB, write it yourself.
- **An `auto_fire` burst starts from the corner of the page**: an empty element has no size. Use `effect: :cannons`, `origin: :viewport`, or wrap your message.

---

## AI Instructions

### Choose An Implementation

- **ViewComponent**: Default when the app has `view_component`. One `Confetti::Component` per trigger or celebration.
- **Shared partial**: Default when the app has no `view_component`: `shared/components/confetti/confetti` takes the same options as locals.
- **Plain ERB**: Use when one controller drives several buttons with action params, or when you need markup the component doesn't cover; copy the closest file from `app/views/components/confetti/`.

### Quick Reference

- **Vanilla examples**: `app/views/components/confetti/`
- **ViewComponent**: `render Confetti::Component.new(label: "Celebrate", effect: :fireworks)`
- **ViewComponent files**: `app/components/confetti/`
- **Shared partial**: `render "shared/components/confetti/confetti", label: "Celebrate", effect: :fireworks`
- **Stimulus controller**: `app/javascript/controllers/confetti_controller.js` (identifier `confetti`)

### Implementation Checklist

- Pick the effect: `:burst` for a button, `:cannons` for a big moment, `:fireworks` for a show.
- For forms, wrap the form with `tag: :div, on: :submit`; for server-confirmed success, render `auto_fire: true` in the success page, flash or Turbo Stream instead.
- Confirm the success in text as well; confetti is `aria-hidden`.
- Pass colors and shapes as Ruby arrays; the component writes the JSON.
- Use `html: { data: { action: "…" } }` to add your own actions; confetti's trigger stays.

### Common Patterns

- Onboarding finished or first sale: `auto_fire: true, effect: :cannons` on the success page.
- Payment received: `shapes: ["💸", "💵", "🪙"]`.
- Waitlist form: `tag: :div, on: :submit, effect: :cannons` around the form, answered with a Turbo Stream.
- Fire from your own controller: `on: "confetti:fire@window"` and dispatch `confetti:fire`, or import `confetti()`.

### Common Mistakes

- Do not mix partial locals with ViewComponent arguments in the same example.
- Do not invent options or values (`effect: :rain`, `variant: :danger`, `size:`); unknown values raise `ArgumentError`.
- Do not pass colors or shapes as a JSON string to the component; pass arrays.
- Do not fire confetti on a form submit that redirects and expect it to stay; use `auto_fire` on the next page.
- Do not add `data-controller="confetti"` again through `html:`; the component already writes it.
- Do not rely on confetti as the only success feedback.
