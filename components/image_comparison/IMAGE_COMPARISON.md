# Image Comparison Component

A before/after slider: two images on top of each other and a divider people drag to reveal one or the other. Use it for photo edits, redesigns, renovations, upscales and anything where the difference is the point. One dependency-free Stimulus controller. Free component.

## Features

- Drag the handle, or click/tap anywhere to jump there (with a short eased animation)
- Horizontal or vertical comparison, RTL aware
- Optional hover mode: the divider follows the mouse; touch still taps and drags
- Optional intro hint: the handle nudges once when the slider first scrolls into view
- Visible labels that the divider covers as it passes, and that name both sides for screen readers ("60% original, 40% edited")
- A native `<input type="range">` under the hood: keyboard (arrows, Shift + arrows, PageUp/PageDown, Home/End) and VoiceOver/TalkBack swipe gestures work without extra ARIA
- Composited only: dragging writes one CSS custom property (`--position`) that drives a `clip-path` and a `translate`, so it never triggers layout and follows any resize
- On touch, the page keeps scrolling across the slider's other axis
- `image-comparison:change` event once per interaction with the position
- Reduced motion: jumps are instant and the hint is skipped

## Implementation Options

| Option | Best for | Files |
|--------|----------|-------|
| ViewComponent | Ruby API: images, labels, orientation and handle as options, markup and Stimulus wiring written for you | `app/components/image_comparison/` |
| Shared partial | Same options and markup as the ViewComponent, for apps without `view_component` | `app/views/shared/components/image_comparison/` |
| Plain ERB | Full markup control (figure with caption, custom badges, custom handle) | `app/views/components/image_comparison/` |

All need `app/javascript/controllers/image_comparison_controller.js`.

## Installation

1. Copy `image_comparison_controller.js` to `app/javascript/controllers/`. With importmap and `eagerLoadControllersFrom` / `pin_all_from` it registers itself as `image-comparison`.
2. For the ViewComponent, copy `app/components/image_comparison/` (needs the `view_component` gem, 4.x). For the partial, copy `app/views/shared/components/image_comparison/`.
3. Tailwind CSS v4.

## ViewComponent

```erb
<%# Both alts are required %>
<%= render ImageComparison::Component.new(
  before_src: url_for(@project.before_photo), before_alt: "Kitchen before the renovation",
  after_src: url_for(@project.after_photo), after_alt: "Kitchen after the renovation",
  before_label: "Before", after_label: "After"
) %>

<%# Vertical, slim grip, starting at 30% %>
<%= render ImageComparison::Component.new(
  before_src: before_url, before_alt: "Portrait, unedited",
  after_src: after_url, after_alt: "Portrait, retouched",
  orientation: :vertical, handle: :grip, aspect: "aspect-4/5", position: 30
) %>

<%# Your own media in the slots, e.g. Active Storage variants. Give it the image classes so it fills the frame. %>
<%= render ImageComparison::Component.new(before_label: "Before", after_label: "After") do |comparison| %>
  <% comparison.with_before do %>
    <%= image_tag @project.before_photo.variant(resize_to_fill: [1400, 933]), alt: "Kitchen before the renovation",
          draggable: false, loading: "lazy", class: ImageComparison::Component::IMAGE_CLASSES %>
  <% end %>
  <% comparison.with_after do %>
    <%= image_tag @project.after_photo.variant(resize_to_fill: [1400, 933]), alt: "Kitchen after the renovation",
          draggable: false, loading: "lazy", class: ImageComparison::Component::IMAGE_CLASSES %>
  <% end %>
<% end %>
```

### Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `before_src` | String | required | URL of the before image (underneath, revealed from the start edge or the top). Not needed with the `before` slot |
| `before_alt` | String | required | Alt text of the before image. Pass `""` only if it is decorative. Not needed with the `before` slot |
| `after_src` | String | required | URL of the after image (clipped from the divider to the end). Not needed with the `after` slot |
| `after_alt` | String | required | Alt text of the after image. Not needed with the `after` slot |
| `position` | Numeric | `50` | Starting position in percent: the share of the before image that shows. Clamped to 0-100, rendered on the first paint |
| `orientation` | Symbol | `:horizontal` | `:horizontal` (side by side) or `:vertical` (top and bottom) |
| `hover` | Boolean | `false` | Follow the mouse while hovering instead of waiting for a drag |
| `hint` | Boolean | `false` | Nudge the handle once when the slider first scrolls into view |
| `step` | Numeric | `1` | Arrow key step in percent. Shift + Arrow, PageUp and PageDown move 10x |
| `before_label` | String | `nil` | Badge on the before image. Also names the side in `aria-valuetext` (lowercased) |
| `after_label` | String | `nil` | Badge on the after image. Also names the side in `aria-valuetext` |
| `show_labels` | Boolean | `true` | `false` keeps the labels for screen readers only |
| `aria_label` | String | `"Before and after comparison"` | Accessible name of the slider. With both labels it defaults to "Original and edited comparison" |
| `handle` | Symbol | `:circle` | `:circle` (round handle with arrows) or `:grip` (slim pill; the focus ring goes on the frame) |
| `aspect` | String | `"aspect-3/2"` | Aspect ratio class of the frame |
| `rounded` | String | `"rounded-xl"` | Corner radius class of the frame |
| `before_image_classes` | String | `nil` | Extra classes for the before image, e.g. `"grayscale"` |
| `after_image_classes` | String | `nil` | Extra classes for the after image |
| `image_options` | Hash | `{}` | Extra attributes for both images: `width`, `height`, `loading`, `srcset`, `sizes`, `class`… |
| `before_image_options` | Hash | `{}` | Extra attributes for the before image only (merged over `image_options`) |
| `after_image_options` | Hash | `{}` | Extra attributes for the after image only |
| `classes` | String | `nil` | Extra classes for the frame |
| `html` | Hash | `{}` | Extra attributes for the frame: `id`, `style`, `aria`, `data` (e.g. `data: { action: "image-comparison:change->analytics#track" }`) |

Slots: `with_before` and `with_after` replace the image of that side (the label stays). Use `ImageComparison::Component::IMAGE_CLASSES` (`pointer-events-none absolute inset-0 size-full object-cover`) on your media.

Invalid options raise `ArgumentError`: a missing `*_src` or `*_alt` (without a slot), an unknown `orientation` or `handle`, a non-numeric `position`, a `step` of 0 or less.

## Shared Partial

For apps without `view_component`. Same options, same markup, same errors (a spec keeps them identical). Custom media goes in `before_content:` / `after_content:` instead of slots:

```erb
<%= render "shared/components/image_comparison/image_comparison",
  before_src: url_for(@project.before_photo), before_alt: "Kitchen before the renovation",
  after_src: url_for(@project.after_photo), after_alt: "Kitchen after the renovation",
  before_label: "Before", after_label: "After", orientation: :vertical %>

<%= render "shared/components/image_comparison/image_comparison",
  before_content: image_tag(@project.before_photo.variant(:large), alt: "Before", class: "pointer-events-none absolute inset-0 size-full object-cover"),
  after_content: image_tag(@project.after_photo.variant(:large), alt: "After", class: "pointer-events-none absolute inset-0 size-full object-cover") %>
```

## Plain ERB

```erb
<div data-controller="image-comparison"
  class="group/compare relative isolate aspect-3/2 w-full cursor-ew-resize touch-pan-y overflow-hidden rounded-xl bg-neutral-200 select-none [--position:50%] …">
  <img src="…" alt="…" draggable="false" class="pointer-events-none absolute inset-0 size-full object-cover">
  <img src="…" alt="…" draggable="false"
    class="pointer-events-none absolute inset-0 size-full object-cover [clip-path:inset(0_0_0_var(--position))] rtl:[clip-path:inset(0_var(--position)_0_0)]">
  <input type="range" min="0" max="100" step="1" value="50" tabindex="0" aria-label="Before and after comparison"
    data-image-comparison-target="input" class="pointer-events-none absolute inset-0 size-full appearance-none opacity-0">
  <div aria-hidden="true" class="pointer-events-none absolute inset-0 translate-x-(--position) rtl:-translate-x-(--position)">
    <div class="absolute inset-y-0 start-0 -ms-px w-0.5 bg-white">
      <div data-image-comparison-handle class="pointer-events-auto absolute top-1/2 left-1/2 size-10 -translate-1/2 rounded-full bg-white …">…</div>
    </div>
  </div>
</div>
```

Vertical: `cursor-ns-resize touch-pan-x` on the root, `[clip-path:inset(var(--position)_0_0_0)]` on the after layer, `translate-y-(--position)` on the divider layer and `data-image-comparison-orientation-value="vertical"`.

## Stimulus Controller

### Values

| Value | Type | Default | Description |
|-------|------|---------|-------------|
| `position` | Number | `50` | Share of the before image that shows, in percent. Kept in sync after each interaction; set it to move the divider |
| `orientation` | String | `"horizontal"` | `"horizontal"` or `"vertical"`. Also sets `touch-action` and `aria-orientation` |
| `hover` | Boolean | `false` | Follow the mouse while hovering |
| `hint` | Boolean | `false` | Nudge the handle once when most of the slider first scrolls into view |
| `step` | Number | `1` | Percent per arrow key |
| `beforeLabel` / `afterLabel` | String | `"before"` / `"after"` | Names in `aria-valuetext` ("62% before, 38% after") |

### Targets, Attributes and Events

- `input` target: the hidden range input. The controller sets its value, `aria-valuetext` and `aria-orientation`.
- `data-image-comparison-handle`: pressing it starts a drag without jumping.
- `data-dragging` on the root while dragging: style with `group-data-dragging/compare:`.
- `--position` on the root, e.g. `42%`.
- `image-comparison:change` with `event.detail.position`, once per drag, jump or key press.

## Accessibility

- The control is a native range input over the images, so keyboards and mobile screen readers can adjust it. Give it an `aria-label` (`aria_label:`).
- Both images keep their `alt` text; the divider and handle are `aria-hidden`.
- Focus shows on the round handle, or on the frame with the grip.
- With `prefers-reduced-motion`, jumps are instant and the hint is skipped.

## Troubleshooting

- **The divider doesn't move**: the controller isn't registered, or the root lost `data-controller="image-comparison"`.
- **The after image covers everything**: the after layer lost its `clip-path` class, or `--position` isn't set (keep `[--position:50%]` on the root).
- **A custom image doesn't fill the frame**: give your slot / `*_content` media `pointer-events-none absolute inset-0 size-full object-cover`.
- **The images drag like files**: keep `draggable="false"` on custom media.
- **Two images don't line up**: both sides must have the same framing; crop them to the same aspect ratio (e.g. `variant(resize_to_fill: [w, h])`).

---

## AI Instructions

### Choose An Implementation

- **ViewComponent**: Default when the app has `view_component`. One `ImageComparison::Component` per slider; use the `before` / `after` slots for Active Storage variants or `<picture>`.
- **Shared partial**: Default when the app has no `view_component`: `shared/components/image_comparison/image_comparison` takes the same options as locals, with `before_content:` / `after_content:` instead of slots.
- **Plain ERB**: Use when you need markup the component doesn't cover (a figure with a caption, custom badges or handles); copy the closest file from `app/views/components/image_comparison/`.

### Quick Reference

- **Vanilla examples**: `app/views/components/image_comparison/`
- **ViewComponent**: `render ImageComparison::Component.new(before_src: url_for(@post.before_photo), before_alt: "…", after_src: url_for(@post.after_photo), after_alt: "…")`
- **ViewComponent files**: `app/components/image_comparison/`
- **Shared partial**: `render "shared/components/image_comparison/image_comparison", before_src: …, before_alt: …, after_src: …, after_alt: …` (`app/views/shared/components/image_comparison/`)
- **Stimulus controller**: `app/javascript/controllers/image_comparison_controller.js` (identifier `image-comparison`)

### Implementation Checklist

- Always pass both `before_alt` and `after_alt` describing what differs ("…, unedited" / "…, edited").
- Use two images with the same framing and aspect ratio, and set `aspect:` to match them.
- With Active Storage, pass `url_for(record.attachment)` as the src, or an `image_tag(variant)` in the slots with `IMAGE_CLASSES` and `draggable: false`.
- Set `before_label` / `after_label` when the sides aren't obviously "before" and "after"; they also name the sides for screen readers.
- Pick `orientation: :vertical` for tall images; it switches the clip-path, translate axis, cursor and touch scrolling for you.
- Persist or track the position with `html: { data: { action: "image-comparison:change->controller#method" } }`.
- To move the divider from code, set `data-image-comparison-position-value`; never write `--position` or the clip-path yourself.

### Common Patterns

- Photo edit or filter preview: the same image twice, with `before_image_classes: "grayscale"` (or another filter).
- Renovation or redesign: two uploaded photos via Active Storage with `before_label: "Before"`, `after_label: "After"`.
- Upscaling demo: `hover: true, handle: :grip, aspect: "aspect-video"`.
- Portrait retouching: `orientation: :vertical, aspect: "aspect-4/5"`.

### Common Mistakes

- Do not omit or duplicate the alt text; each image needs its own description.
- Do not invent options (`direction:`, `label:`, `size:`, `orientation: :diagonal`); unknown values raise `ArgumentError`.
- Do not put dynamic arbitrary classes like `[--position:37%]` on the frame; Tailwind can't compile them. Use `position: 37`.
- Do not mix partial locals (`before_content:`) with ViewComponent slots (`with_before`).
- Do not use physical `left-*` / `ml-*` classes on labels; use `start-*` / `end-*` so RTL layouts work.
- Do not remove the hidden range input or its `data-image-comparison-target="input"`; it is the keyboard and screen reader control.
- Do not use an unnamed `group` class for handle styles; the root uses `group/compare`.
