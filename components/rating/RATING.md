# Rating Component

Star and heart rating inputs built on native radio buttons, plus read-only ratings that show an average with partial stars. The fill and the hover preview are pure CSS, so every rating works without JavaScript; a small dependency-free Stimulus controller adds clearing and a label for the hovered or selected option. Free component.

## Features

- Native radio buttons in a `<fieldset>` with a `<legend>`: they submit a value in any form, get arrow keys for free, and are announced as "3 stars, 3 of 5"
- CSS-only fill and hover preview (`:has()` and a `--star-fill` custom property), with a small scale on hover and press under `motion-safe:`
- Clear a rating by clicking the selected icon again, or with Backspace or Delete. A hidden empty input before the radios keeps the param in the request once cleared
- Optional name per option ("Terrible" to "Excellent"), shown next to the icons on hover and selection
- Half steps (0.5, 1, 1.5…): each icon is split into two radios
- Stars or hearts, five sizes, six colors, 1 to 10 icons
- Read-only ratings with partial icons (4.3 fills the last star by 30%), read as one image: `role="img"` with `aria-label="Rated 4.3 out of 5"`
- `rating:change` event with the new value
- Emoji feedback, review summaries with a breakdown per star, and compact ratings as plain ERB examples

## Implementation Options

| Option | Best for | Files |
|--------|----------|-------|
| ViewComponent | Ruby API: radios, labels, ARIA and Stimulus wiring written for you | `app/components/rating/` |
| Shared partial | Same options and markup as the ViewComponent, for apps without `view_component` | `app/views/shared/components/rating/` |
| Plain ERB | Full markup control and the special examples (emoji feedback, review summary, compact rating, form builder) | `app/views/components/rating/` |

Rating inputs use `app/javascript/controllers/rating_controller.js` for clearing and the selection label; without it they still work as radios. Read-only ratings need no JavaScript.

## Installation

1. Copy `rating_controller.js` to `app/javascript/controllers/`. With importmap and `eagerLoadControllersFrom` / `pin_all_from` it registers itself as `rating`.
2. For the ViewComponent, copy `app/components/rating/` (needs the `view_component` gem, 4.x). For the shared partial, copy `app/views/shared/components/rating/`.
3. Tailwind CSS v4 (the fill uses `:has()` variants and a CSS custom property).

## ViewComponent

```erb
<%# Rating input: `name:` for the radios, `legend:` for the question %>
<%= render Rating::Component.new(name: "review[score]", legend: "Rate this product", value: @review.score) %>

<%# A name per option, shown next to the stars on hover and selection %>
<%= render Rating::Component.new(name: "review[score]", legend: "How was your experience?", value: @review.score,
                                 labels: %w[Terrible Bad Okay Good Excellent], show_selection: true, placeholder: "Select a rating") %>

<%# Half steps, hearts %>
<%= render Rating::Component.new(name: "score", legend: "Score", half: true, value: 3.5) %>
<%= render Rating::Component.new(name: "love", legend: "Love it?", icon: :heart, size: :lg, max: 3) %>

<%# Read-only average with the value and a review count %>
<%= render Rating::Component.new(readonly: true, value: @product.average_rating, size: :sm, show_value: true) do %>
  <span class="text-sm text-neutral-500"><%= @product.reviews_count %> reviews</span>
<% end %>
```

### Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | String | required for inputs | Name of the radios and the hidden empty input, e.g. `"review[score]"` |
| `legend` | String | required for inputs | The question, rendered as the fieldset `<legend>` (its accessible name) |
| `value` | Numeric, String | `nil` | Input: the selected value (`3`, `"3"`, `3.5`; `nil` for none). Readonly: the average, like `4.3`, clamped to `0..max` |
| `readonly` | Boolean | `false` | Renders a read-only display (`role="img"` + `aria-label`) with partial icons instead of an input |
| `max` | Integer | `5` | Number of icons, 1 to 10 |
| `icon` | Symbol | `:star` | `:star` or `:heart` |
| `size` | Symbol | `:md` | `:xs` (16px), `:sm` (20px), `:md` (24px), `:lg` (28px), `:xl` (32px) |
| `color` | Symbol | `:amber` for stars, `:rose` for hearts | Fill color: `:amber`, `:yellow`, `:orange`, `:rose`, `:red`, `:neutral` |
| `half` | Boolean | `false` | Input: half steps (0.5, 1, 1.5…), two radios per icon |
| `clearable` | Boolean | `true` | Input: click the selected icon again, or press Backspace or Delete, to clear. Renders `data-rating-clearable-value="false"` when off |
| `labels` | Array, Hash | `nil` | Input: a name per option. An Array has one entry per value in order (`max` entries, or `max * 2` with `half`); a Hash maps values to names (`{ 1 => "Bad", 5 => "Great" }`, `{ "2.5" => "Okay" }`). Read by screen readers ("4 stars, Good") and shown by `show_selection` |
| `hide_legend` | Boolean | `false` | Input: keeps the legend for screen readers only |
| `show_selection` | Boolean | `false` | Input: shows the name of the hovered or selected option next to the icons (the `label` target) |
| `placeholder` | String | `"No rating"` | Input: selection text when nothing is selected |
| `show_value` | Boolean | `false` | Readonly: shows the value (one decimal) next to the icons |
| `required` | Boolean | `false` | Input: adds `required` to the radios, so the form can't be submitted without a rating |
| `disabled` | Boolean | `false` | Input: disables the fieldset (every radio); the selected value still shows |
| `classes` | String | `nil` | Extra classes for the root element (the fieldset, or the read-only wrapper) |
| `html` | Hash | `{}` | Extra attributes for the root element. A `data: { action: }` is added after the rating actions, not instead of them |

Content (a block or `.with_content`) is shown after the icons of a read-only rating, e.g. a review count. Unknown options, icons, sizes and colors raise `ArgumentError`.

## Shared Partial

For apps without `view_component`. Same options, same markup, same errors as the ViewComponent (a spec keeps them identical). Read-only content is passed as `content:`:

```erb
<%= render "shared/components/rating/rating", name: "review[score]", legend: "Rate this product", value: @review.score %>
<%= render "shared/components/rating/rating", readonly: true, value: 4.3, show_value: true,
                                              content: tag.span("128 reviews", class: "text-sm text-neutral-500") %>
```

## Plain ERB

```erb
<fieldset data-controller="rating" data-action="click->rating#toggle keydown->rating#keydown change->rating#change">
  <legend class="mb-2 text-sm font-medium">Rate this product</legend>
  <div class="group/rating flex w-fit">
    <input type="hidden" name="rating" value="">
    <% (1..5).each do |value| %>
      <label class="peer group/star relative cursor-pointer rounded-md p-0.5 [--star-fill:0] group-has-checked/rating:[--star-fill:1] peer-has-checked:[--star-fill:0] group-has-hover/rating:[--star-fill:1]! peer-hover:[--star-fill:0]! before:absolute before:inset-0 has-focus-visible:outline-2 …">
        <input type="radio" name="rating" value="<%= value %>" class="sr-only">
        <span class="sr-only"><%= pluralize(value, "star") %></span>
        <svg class="size-6 …" aria-hidden="true">
          <path class="text-neutral-300 dark:text-neutral-700" d="…"></path>
          <path class="text-amber-400 opacity-(--star-fill)" d="…"></path>
        </svg>
      </label>
    <% end %>
  </div>
</fieldset>
```

Each label fills itself when a later radio is checked or hovered (`group-has-checked/rating:` and `group-has-hover/rating:`), and the labels after the checked or hovered one unfill themselves (`peer-has-checked:` / `peer-hover:`). The hover fill keys off a hovered star (`group-has-hover`), not the row (`group-hover`), and `before:absolute before:inset-0` gives each label a square hit area: the browser leaves the rounded corners out of hit testing, so with `group-hover` the pointer between two corners would fill every star. Keep the hidden empty input before the radios so a cleared rating still sends the param.

## Stimulus Controller

### Values

| Value | Type | Default | Description |
|-------|------|---------|-------------|
| `clearable` | Boolean | `true` | Whether clicking the selected option again, or pressing Backspace or Delete, clears the rating |
| `placeholder` | String | `""` | Text shown in the `label` target when nothing is selected |

### Targets, Actions and Events

| Name | Type | Description |
|------|------|-------------|
| `label` | Target | Optional. Shows the name of the hovered or selected option: the radio's `data-rating-label`, or its label text |
| `click->rating#toggle` | Action | Clears the rating when the selected radio is clicked again |
| `keydown->rating#keydown` | Action | Clears the rating on Backspace or Delete |
| `rating#clear` | Action | Unchecks the selected option, e.g. from a reset button |
| `change->rating#change` | Action | Tracks the value, updates the label, dispatches `rating:change` |
| `mouseover->rating#preview` / `mouseleave->rating#restore` | Action | Show the hovered option in the label, then the selected one again |
| `rating:change` | Event | After a change, with `event.detail.value` (`""` once cleared) |

## Forms

The radios are regular fields: pass the param name and the current value.

```erb
<%= form_with model: @review do |form| %>
  <%= render Rating::Component.new(name: "#{form.object_name}[score]", legend: "Your rating", value: @review.score, required: true) %>
  <%= form.submit %>
<% end %>
```

Or build the radios with `form.radio_button :score, value, class: "sr-only"` as in the Rating in a Form example. Validate the value on the server (`inclusion: { in: 1..5 }`, or `allow_nil: true` when a rating is optional).

## Accessibility

- Inputs are a `<fieldset>` with a `<legend>` and one native radio per value. Tab moves into the group, arrow keys change the rating, Backspace or Delete clears it.
- Radios are visually hidden with `sr-only` but stay focusable; the focus ring is drawn on their label with `has-focus-visible:`.
- Every radio has a text name ("4 stars", "4 stars, Good") in a visually hidden span; the icons are `aria-hidden="true"`. The `label` target is `aria-hidden` too, since the radio already announces its name.
- Read-only ratings use `role="img"` with an `aria-label` like "Rated 4.3 out of 5", so the icons are read as one value.
- Hover and press scaling use `motion-safe:`.

---

## AI Instructions

### Choose An Implementation

- **ViewComponent**: Default when the app has `view_component`. Use `Rating::Component` for star/heart inputs and read-only averages.
- **Shared partial**: Default when the app has no `view_component`: `shared/components/rating/rating` takes the same options as locals (`content:` for read-only extra content).
- **Plain ERB**: Use for markup the component doesn't cover (emoji feedback, review summary with a breakdown, compact one-star ratings, `form.radio_button`); copy the closest file from `app/views/components/rating/`.

### Quick Reference

- **Vanilla examples**: `app/views/components/rating/`
- **ViewComponent**: `render Rating::Component.new(name: "review[score]", legend: "Rate this product", value: @review.score)`
- **Read-only**: `render Rating::Component.new(readonly: true, value: 4.3, show_value: true)`
- **ViewComponent files**: `app/components/rating/`
- **Shared partial**: `render "shared/components/rating/rating", name: "review[score]", legend: "Rate this product"` (`app/views/shared/components/rating/`)
- **Stimulus controller**: `app/javascript/controllers/rating_controller.js` (identifier `rating`)

### Implementation Checklist

- Every input needs `name:` and `legend:`; use `hide_legend: true` instead of dropping the legend.
- Render the current value on the server with `value:`; never check radios with JavaScript on load.
- Use `readonly: true` for averages and other people's ratings; it has no inputs and needs no controller.
- Pass `labels:` with exactly one name per value (`max` entries, or `max * 2` with `half: true`), or a Hash.
- Keep the hidden empty input, the `group/rating` wrapper and the `peer` / `group/star` classes when copying markup.
- Listen to `rating:change` (via `html: { data: { action: "rating:change->controller#method" } }`) to save without a form.
- Validate the submitted value on the server; half ratings submit `"2.5"`, whole ones `"3"`.

### Common Patterns

- Review form: `name: "review[score]"`, `labels:`, `show_selection: true`, `required: true`.
- Product card: `readonly: true, size: :xs` or `:sm`, `show_value: true`, review count as content.
- Quick feedback: copy the Emoji Feedback example.
- Instant save: `html: { data: { action: "rating:change->feedback#save" } }` and a small Stimulus controller that posts the value.

### Common Mistakes

- Do not render a rating input without a legend; screen readers would announce bare "3 stars".
- Do not use a rating input to display an average; use `readonly: true`.
- Do not add an opacity transition to the fill path; the fill switches instantly by design.
- Do not use an unnamed `group` class around the icons; the fill relies on the named `group/rating` and `group/star` groups.
- Do not reuse a radio `name` for two ratings on one page; radios with the same name form one group.
- Do not invent options (`stars:`, `variant:`, `size: :xxl`, `icon: :thumb`); unknown options raise `ArgumentError`.
- Do not mix shared partial locals and ViewComponent arguments in the same example.
