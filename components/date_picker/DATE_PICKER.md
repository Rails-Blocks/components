# Date Picker Component

A text field with a calendar popover, or an always-visible calendar. People can type ("next friday", "Dec 24", "this week") or pick, and the form submits an ISO value Rails casts as is: `2026-12-05`, `2026-12-05T14:30`, `2026-12-01/2026-12-07`.

## Features

- Eight modes: date, range, multiple dates, date and time, time, week, month and year
- Typing with live feedback: ISO and locale numeric dates, month names, times (`2pm`, `noon`) and phrases (`tomorrow`, `next friday`, `in 3 days`, `last month`, `next 14 days`)
- Localized names, formats, first weekday, 12/24-hour clock and relative words (`demain`, `lundi`), from `<html lang>` or a `locale`
- Constraints: `min`, `max`, disabled dates and ranges, disabled weekdays, time limits and minute steps; they update live when their attributes change
- Range presets, side-by-side months, ISO week numbers, Today and Clear buttons
- Inline calendar, or a popover in the browser's top layer (never clipped, always above modals)
- Phones: a bottom sheet with big tap targets, swipe to dismiss, no keyboard until you ask for it
- Form friendly: hidden ISO fields, start/end fields for ranges, one field per date for `name[]`, `required`, `setCustomValidity`, form reset, server-side errors
- Keyboard navigation, ARIA wiring and dark mode

## Implementation Options

| Format | Location | Best For |
| ------ | -------- | -------- |
| **Plain ERB** | `app/views/components/date_picker/` | Full control, custom popovers (presets) |
| **Shared Partial** | `app/views/shared/components/date_picker/` | Reusable partials without ViewComponent |
| **ViewComponent** | `app/components/date_picker/` | Ruby API, testing |

## Installation

The controller uses [Vanilla Calendar Pro](https://vanilla-calendar.pro) for the calendar and [Floating UI](https://floating-ui.com) to position the popover.

**1. Dependencies.** With importmap (`config/importmap.rb`):

```ruby
pin "vanilla-calendar-pro", to: "https://cdn.jsdelivr.net/npm/vanilla-calendar-pro@3.4.2/+esm"
pin "vanilla-calendar-pro/utils", to: "https://cdn.jsdelivr.net/npm/vanilla-calendar-pro@3.4.2/utils/+esm"
pin "@floating-ui/dom", to: "https://cdn.jsdelivr.net/npm/@floating-ui/dom@1.8.0/+esm"
```

Or with a bundler:

```bash
npm install vanilla-calendar-pro @floating-ui/dom
# or
yarn add vanilla-calendar-pro @floating-ui/dom
```

**2. Calendar layout CSS** in your layout's `<head>` (the theme comes from step 4):

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/vanilla-calendar-pro@3.4.2/styles/layout.css">
```

**3. Stimulus controller:** copy `app/javascript/controllers/date_picker_controller.js` (identifier `date-picker`).

**4. Theme CSS:** copy the "Date picker" section of the docs page's custom CSS into your Tailwind stylesheet. Colors come from `--dp-*` variables, and the day size from `--dp-cell` (2.25rem, 2.5rem on touch screens, 2.75rem in the bottom sheet).

---

## ViewComponent

### Basic Usage

```erb
<%= render DatePicker::Component.new(name: "task[due_on]", label: "Due date", value: @task.due_on) %>
```

### Modes

```erb
<%# Range in one field ("2026-12-01/2026-12-07") or two fields %>
<%= render DatePicker::Component.new(name: "trip[dates]", label: "Trip dates", mode: :range, months: 2) %>
<%= render DatePicker::Component.new(label: "Trip dates", mode: :range, start_name: "trip[starts_on]", end_name: "trip[ends_on]",
                                     value: @trip.starts_on..@trip.ends_on) %>

<%# Multiple dates: "shift[dates][]" submits one field per date, "shift[dates]" a comma list %>
<%= render DatePicker::Component.new(name: "shift[dates][]", label: "Shift days", mode: :multiple, value: @shift.dates) %>

<%# Date and time, time only %>
<%= render DatePicker::Component.new(name: "meeting[starts_at]", label: "Starts", mode: :datetime, min_time: "09:00", max_time: "17:00", minute_step: 30) %>
<%= render DatePicker::Component.new(name: "alarm[at]", label: "Alarm", mode: :time, value: "07:30") %>

<%# Week ("2026-W49"), month ("2026-12") and year ("2026") %>
<%= render DatePicker::Component.new(name: "report[week]", label: "Week", mode: :week) %>
<%= render DatePicker::Component.new(name: "report[month]", label: "Month", mode: :month, today_button: true) %>
<%= render DatePicker::Component.new(name: "report[year]", label: "Year", mode: :year) %>
```

### Constraints, Errors and Inline

```erb
<%= render DatePicker::Component.new(
  name: "booking[day]",
  label: "Booking day",
  min: Date.current,
  max: Date.current + 60,
  disabled_dates: [Date.new(2026, 12, 25), Date.new(2026, 12, 28)..Date.new(2026, 12, 31)],
  disabled_weekdays: [0, 6],
  hint: "Weekdays in the next two months.",
  error: @booking.errors.full_messages_for(:day).to_sentence
) %>

<%= render DatePicker::Component.new(name: "event[day]", label: "Event day", inline: true, value: Date.current) %>
```

### Options

| Option | Type | Default | Description |
| ------ | ---- | ------- | ----------- |
| `name` | String | `nil` | Field name; the form submits the ISO value under it. In `:multiple` mode a name ending in `[]` submits one field per date |
| `label` | String | `nil` | Visible label |
| `mode` | Symbol | `:date` | `:date`, `:range`, `:multiple`, `:datetime`, `:time`, `:week`, `:month`, `:year`. Anything else raises `ArgumentError` |
| `value` | Date, Time, String, Range, Array | `nil` | Initial value: a Date or Time, a Range or two-item Array for `:range`, an Array for `:multiple`, or an ISO string |
| `id` | String | From `name` | Input id (`task[due_on]` → `task_due_on`) |
| `placeholder` | String | Per mode | Placeholder text |
| `hint` | String | `nil` | Help text under the field |
| `error` | String | `nil` | Server-side error under the field; sets `aria-invalid` |
| `inline` | Boolean | `false` | Always-visible calendar instead of a popover |
| `start_name` / `end_name` | String | `nil` | `:range` only: submit each end in its own field |
| `months` | Integer | `1` | Months side by side (one on small screens) |
| `format` | String | `"medium"` | `"short"`, `"medium"`, `"long"`, `"full"`, `"iso"` or tokens like `"dd/MM/yyyy"` |
| `locale` | String | `<html lang>` | Locale for names, formats and typing, e.g. `"fr-FR"` |
| `first_weekday` | Integer | From locale | `0` = Sunday … `6` = Saturday |
| `hour_cycle` | Integer | From locale | `12` or `24` |
| `min` / `max` | Date, String | `nil` | Earliest / latest selectable date |
| `disabled_dates` | Array | `[]` | Dates, ISO strings or Date ranges that can't be picked |
| `disabled_weekdays` | Array | `[]` | Weekdays that can't be picked, e.g. `[0, 6]` |
| `contiguous` | Boolean | `false` | `:range` only: a range can't run over a disabled date. After the first day, the days past the next disabled date can't be picked, and an earlier day restarts the range |
| `end_on_disabled` | Boolean | `false` | With `contiguous`: the first disabled date can still end the range, like a check-out on the morning a booking starts |
| `enabled_dates` | Array | `[]` | Only these dates or ranges can be picked |
| `events` | Hash | `{}` | Days with a dot and a popup: `{ Date.new(2026, 12, 10) => "Launch" }`, ranges allowed as keys |
| `holidays` | Array | `[]` | Highlighted days that can still be picked |
| `day_labels` | Hash | `{}` | A short label under each day, like a price: `{ Date.new(2026, 12, 10) => "$129" }` |
| `min_time` / `max_time` | String | `nil` | Allowed hours for `:time` and `:datetime`, e.g. `"09:00"` |
| `minute_step` | Integer | `15` | Minutes between time slots (typed times can use any minute) |
| `animation` | Boolean | `false` | Slide between months and fade between views (off with reduced motion) |
| `swipe` | Boolean | `false` | Swipe or drag the days to change the month |
| `time_control` | Symbol | `:list` | `:sliders` shows hour and minute sliders under the calendar instead of the time list (`:datetime` only) |
| `week_numbers` | Boolean | `false` | ISO week numbers (always on in `:week` mode) |
| `today_button` | Boolean | `false` | Footer button: Today, Now, This week, This month or This year |
| `clear_button` | Boolean | `false` | Footer button that clears the value |
| `close_on_select` | Boolean | `true` | Close the popover once a value is complete |
| `placement` | String | `"bottom-start"` | Floating UI placement, e.g. `"top-start"` |
| `caption` | Symbol | `:label` | `:dropdown` swaps the month and year header for selects, for dates far away like birthdays. The years run from `min` to `max`, or from 100 years back to 10 years ahead |
| `required` | Boolean | `false` | Required field |
| `disabled` | Boolean | `false` | Disabled field and toggle |
| `classes` | String | `nil` | Extra classes for the wrapper |
| `input_class` | String | `nil` | Extra classes for the input |
| `html_options` | Hash | `{}` | Other wrapper attributes (`id`, `data`…); a `data: { controller: }` is added next to `date-picker` |

## Shared Partial

Same options, passed as locals. Renders the same markup as the ViewComponent.

```erb
<%= render "shared/components/date_picker/date_picker", name: "task[due_on]", label: "Due date", value: @task.due_on %>

<%= render "shared/components/date_picker/date_picker",
  label: "Trip dates",
  mode: :range,
  months: 2,
  start_name: "trip[starts_on]",
  end_name: "trip[ends_on]" %>
```

## Plain ERB

The minimum: a wrapper with the controller and an input target. With a `name`, the controller moves it to a hidden field that holds the ISO value.

```erb
<div data-controller="date-picker" data-date-picker-mode-value="range" class="w-full max-w-sm">
  <label for="trip_dates" class="mb-1.5 block text-sm font-medium">Trip dates</label>
  <div class="relative">
    <input type="text" id="trip_dates" name="trip[dates]" autocomplete="off" placeholder="Pick or type a date range"
           data-date-picker-target="input" class="block w-full rounded-lg …">
    <button type="button" data-date-picker-target="toggle" data-action="date-picker#toggle" aria-label="Open calendar" class="absolute inset-y-0 right-0 …">
      <svg …></svg>
    </button>
  </div>
</div>
```

With a Rails form helper, pass the ISO value as the field's value:

```erb
<%= form_with model: @event do |form| %>
  <div data-controller="date-picker" data-date-picker-mode-value="datetime">
    <%= form.text_field :starts_at, value: @event.starts_at&.strftime("%Y-%m-%dT%H:%M"), data: { date_picker_target: "input" } %>
  </div>
<% end %>
```

For presets, write your own popover with the `popover`, `calendar` and `time` targets and buttons with `data-action="date-picker#selectPreset" data-date-picker-preset-param="last-7-days"` (see `_6_date_range_with_presets.html.erb`).

---

## Stimulus Controller

### Values

| Value | Type | Default | Description |
| ----- | ---- | ------- | ----------- |
| `mode` | String | `"date"` | `date`, `range`, `multiple`, `datetime`, `time`, `week`, `month`, `year` |
| `initial` | String | `""` | Initial ISO value: `2026-12-05`, `2026-12-05T14:30`, `2026-12-01/2026-12-07`, `2026-12-01,2026-12-05`, `14:30`, `2026-W49`, `2026-12`, `2026`. Changing it replaces the value |
| `min` / `max` | String | `""` | `YYYY-MM-DD` limits, live |
| `disabledDates` | Array | `[]` | `["2026-12-25", "2026-12-24:2026-12-26"]`, live |
| `disabledWeekdays` | Array | `[]` | `[0, 6]` for weekends, live |
| `contiguous` | Boolean | `false` | Range mode: a range can't run over a disabled date (typed ranges too) |
| `endOnDisabled` | Boolean | `false` | With `contiguous`: the first disabled date can end the range, like a check-out |
| `enabledDates` | Array | `[]` | Only these dates or ranges can be picked, live |
| `events` | Object | `{}` | `{"2026-12-10": "Launch"}`: a dot and a popup, ranges allowed, live |
| `holidays` | Array | `[]` | Highlighted days that can still be picked, live |
| `dayLabels` | Object | `{}` | `{"2026-12-10": "$129"}`: a short label under each day, live |
| `inline` | Boolean | `false` | Always-visible calendar |
| `months` | Number | `1` | Months side by side |
| `placement` | String | `"bottom-start"` | Floating UI placement |
| `locale` | String | `<html lang>` | Locale |
| `firstWeekday` | Number | From locale | `0` = Sunday … `6` = Saturday |
| `format` | String | `"medium"` | `short`, `medium`, `long`, `full`, `iso` or tokens (`yyyy yy MMMM MMM MM M dd d EEEE EEE`) |
| `hourCycle` | Number | From locale | `12` or `24` |
| `minTime` / `maxTime` | String | `"00:00"` / `"23:59"` | Allowed hours |
| `minuteStep` | Number | `15` | Minutes between time slots |
| `animation` | Boolean | `false` | Slide between months and fade between views (off with reduced motion) |
| `swipe` | Boolean | `false` | Swipe or drag the days to change the month |
| `timeControl` | String | `list` | `sliders` for hour and minute sliders under the calendar (datetime only) |
| `weekNumbers` | Boolean | `false` | ISO week numbers |
| `todayButton` | Boolean | `false` | Today button |
| `clearButton` | Boolean | `false` | Clear button |
| `closeOnSelect` | Boolean | `true` | Close once a value is complete |
| `caption` | String | `"label"` | `label` or `dropdown` (month and year selects; one month at a time only) |

### Targets

| Target | Description |
| ------ | ----------- |
| `input` | Text field people read and type in |
| `hiddenInput` | Gets the ISO value; created when the input has a name |
| `startInput` / `endInput` | Hidden fields for the two ends of a range |
| `toggle` | Opens and closes the popover |
| `popover` | Your own popover markup; generated when missing |
| `calendar` | Where the calendar renders; generated when missing |
| `time` | Where the time list renders; generated when missing |
| `output` | Shows the ISO value as text |

### Actions

| Action | Description |
| ------ | ----------- |
| `open` / `close` / `toggle` | Show or hide the popover |
| `selectToday` | Today, now, this week, this month or this year, depending on the mode; does nothing when today isn't allowed |
| `selectPreset` | `data-date-picker-preset-param`: `today`, `yesterday`, `tomorrow`, `last-N-days`, `next-N-days`, `this-week`, `last-week`, `next-week`, `this-month`, `last-month`, `next-month`, `this-year`, `last-year`, `next-year` |
| `showKeyboard` | Phones: close the sheet and show the keyboard to type (the sheet's keyboard button) |
| `clear` | Clear the value |

### Events

The hidden field (or the input) fires a regular `change` event, and the controller dispatches `date-picker:change` with `{ value, display, dates, time }` in `event.detail`.

```erb
<div data-controller="date-picker trip" data-action="date-picker:change->trip#updateCheckout">…</div>
```

## Typing

- ISO dates, numeric dates in the locale's order, month names in English and in the picker's locale (`Dec 24`, `24 December 2026`, `24 déc.`).
- Times: `2pm`, `14:30`, `noon`, `midnight`.
- Phrases: `today`, `tomorrow`, `friday`, `next friday`, `last monday`, `in 3 days`, `2 weeks ago`, and their localized forms.
- Ranges: two dates separated by `–`, `-`, `to` or `until`, or a period: `this week`, `last month`, `next 14 days`, `past 30 days`.
- A line above the calendar spells out what the text means. Text it can't read shows "Invalid date", sets `aria-invalid` and `setCustomValidity`, so the form won't submit it.

## On Phones

- Below 640px the popover becomes a bottom sheet: the field's label, a Done button, bigger days. Swipe down, tap outside or press Esc to close it.
- On touch screens a tap opens the calendar without the keyboard (`inputmode="none"` while the sheet is up). Tap the field again, or the sheet's keyboard button, to type.
- Date and time pickers show the time slots in a scrolling row under the calendar, inline too.
- With `caption: :dropdown` the month and year selects open the phone's native wheel pickers.
- Your own `popover` markup becomes a sheet too; give it a phone layout with responsive classes (see `_6_date_range_with_presets.html.erb`).
- The sheet's look is the "Bottom sheet" part of the theme CSS; its header uses `CLASSES.sheetHeader`, `sheetHandle`, `sheetTitle` and `sheetButton`.

## Accessibility

- The label points at the input; hints and errors are linked with `aria-describedby`.
- ↓ opens the popover and moves focus into the calendar; arrow keys move between days, Enter selects, Esc closes and returns focus to the input without closing a surrounding modal.
- The toggle has an `aria-label` and the input gets `aria-expanded` while open.
- The dropdown caption uses native `<select>` elements labeled Month and Year.
- Right-to-left pages (`dir="rtl"`) flip the arrows; the popover's `start`/`end` placements follow the direction.
- Inline calendars with a label get `role="group"` and `aria-labelledby`.

## Troubleshooting

- **Nothing happens on click:** check that both `vanilla-calendar-pro` pins (main and `/utils`) and `@floating-ui/dom` are in the importmap.
- **Calendar has no styles:** add the `layout.css` link and the theme CSS.
- **Rails gets the display text instead of ISO:** give the input a `name` (or use `hiddenInput`) and pass ISO as the field value.
- **Array of dates arrives as one string:** in `:multiple` mode end the name with `[]` and permit `dates: []`.
- **Popover is cut off on short screens:** it can't be; it caps its height to the room left and scrolls. Its side is in `data-side` (`top`, `bottom`, `left`, `right`) for side-aware styling.
- **Week values:** they're ISO weeks (`2026-W53`); parse with `Date.strptime(value, "%G-W%V")`.

---

## AI Instructions

### Choose An Implementation

- **ViewComponent**: Default when the app has `view_component`. One call per field: pick a `mode`, pass `value:` and `error:` from the model.
- **Shared partial**: Use when the app has no ViewComponent. Identical options as locals.
- **Plain ERB**: Use for custom popovers (presets, side panels) or when wiring an existing `form.text_field`; copy the closest file from `app/views/components/date_picker/`.

### Quick Reference

- **Vanilla examples**: `app/views/components/date_picker/`
- **ERB partial files**: `app/views/shared/components/date_picker/`
- **ERB template**: `render "shared/components/date_picker/date_picker", name: "task[due_on]", label: "Due date"`
- **ViewComponent**: `render DatePicker::Component.new(name: "task[due_on]", label: "Due date")`
- **ViewComponent files**: `app/components/date_picker/`
- **Stimulus controller**: `app/javascript/controllers/date_picker_controller.js` (identifier `date-picker`)

### Implementation Checklist

- Install both `vanilla-calendar-pro` pins (main and `/utils`), `@floating-ui/dom`, the `layout.css` link and the theme CSS.
- Use the model's param name (`name: "event[starts_at]"`) and pass the attribute as `value:`; Dates, Times, Ranges and Arrays are converted to ISO for you.
- Match the mode to the column: `:date` for `date`, `:datetime` for `datetime`, `:time` for `time`, `:range` with `start_name`/`end_name` for two date columns.
- For `:multiple`, end the name with `[]` and permit an array: `params.expect(shift: [dates: []])`.
- Pass server errors: `error: @record.errors.full_messages_for(:starts_on).to_sentence`, and render with `status: :unprocessable_entity`.
- Mirror `min`/`max`/disabled dates with model validations; the picker only guides people.
- In plain ERB keep the `date-picker` controller on the wrapper, the `input` target, and `autocomplete="off"` on the input.

### Common Patterns

- Due date: `:date`, `today_button: true`.
- Birthday: `:date`, `caption: :dropdown`, `max: Date.current`, `format: "long"`.
- Booking or trip: `:range`, `months: 2`, `start_name`/`end_name`, `min: Date.current`, booked nights in `disabled_dates` with `contiguous: true, end_on_disabled: true`.
- Appointment: `:datetime`, `min_time`/`max_time`, `minute_step: 30`, `disabled_weekdays: [0, 6]`.
- Shifts or availability: `:multiple` with `name: "shift[dates][]"`.
- Reports: `:week`, `:month` or `:year`.
- Analytics filters: plain ERB from `_6_date_range_with_presets.html.erb`.
- Dependent fields: set `data-date-picker-min-value` on the second picker from a `date-picker:change` listener.

### Common Mistakes

- Do not use options from other date picker libraries (`range: true`, `timepicker: true`, `show_today_button:`, `start_view:`); use `mode:` and the documented options.
- Do not invent modes (`:decade`, `:quarter`); unknown modes raise `ArgumentError`.
- Do not mix ViewComponent options with `data-date-picker-*` attributes on the same field.
- Do not pass formatted text as `value` in plain ERB; the field value must be ISO (`2026-12-05T14:30`).
- Do not forget `[]` and the array permit for `:multiple`, or both `start_name` and `end_name` for split ranges.
- Do not wrap the picker in `overflow: hidden` workarounds; the popover lives in the top layer already.
- Do not build your own month or year `<select>` around the calendar; use `caption: :dropdown`.
- Do not add your own mobile modal around the picker; below 640px the popover already becomes a bottom sheet.
