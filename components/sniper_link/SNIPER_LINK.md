# Sniper Link Component

A sniper link is an "Open Gmail" button on your "Check your email" page that opens the reader's inbox already searched for your email, even if it landed in spam. Fewer people get lost between signing up and confirming. One dependency-free Stimulus controller reads the provider from the address (jane@gmail.com → Gmail), builds the search link and shows the provider's logo. Free component.

## Features

- 44 webmail providers: Gmail, Outlook, Yahoo, Proton, iCloud, HEY, AOL, Fastmail, GMX, Yandex, Naver, QQ and more
- Searches for your sender (an address or a whole domain) where the webmail supports it; Gmail also narrows by subject and date
- Drawn logos for the six biggest providers, favicons for the rest, and a plain email icon when there is none
- Never shows a broken link: custom domains, Google Workspace and Microsoft 365 get a fallback line instead
- Server-rendered, live from an input, or revealed after a form submit
- `sniper-link:change` event for analytics

## Implementation Options

| Option | Best for | Files |
|--------|----------|-------|
| ViewComponent | Ruby API: address, sender and search as options; writes the Stimulus wiring and only non-default values | `app/components/sniper_link/` |
| Shared partial | Same options and markup as the ViewComponent, for apps without `view_component` | `app/views/shared/components/sniper_link/` |
| Plain ERB | Full markup control, live input and reveal-after-submit forms | `app/views/components/sniper_link/` |

All need `app/javascript/controllers/sniper_link_controller.js`.

## Installation

1. Copy `sniper_link_controller.js` to `app/javascript/controllers/`. With importmap and `eagerLoadControllersFrom` / `pin_all_from` it registers itself as `sniper-link`. No other dependency.
2. For the ViewComponent, copy `app/components/sniper_link/` (needs the `view_component` gem, 4.x).
3. Tailwind CSS v4 (only for the default styles).

## ViewComponent

```erb
<%# "Check your email" card: content goes before the link %>
<%= render SniperLink::Component.new(email: current_user.email, from: "hello@example.com", classes: "space-y-5 text-center") do %>
  <h3>Check your email</h3>
  <p>We sent a confirmation link to <%= current_user.email %>.</p>
<% end %>

<%# Compact link for a banner; any address at example.com matches %>
<%= render SniperLink::Component.new(email: current_user.email, from: "example.com", variant: :inline, fallback: "Check your inbox") do %>
  <p>Confirm your email to keep using Acme.</p>
<% end %>

<%# Narrower Gmail search and your own words %>
<%= render SniperLink::Component.new(email: current_user.email, from: "hello@example.com", subject: "Your sign-in link", newer_than: "7d",
                                     label: "Find it in {provider}") %>
```

### Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `email` | String | `nil` | The address you emailed. Leave it blank to fill it live from an input target in the block |
| `from` | String | `nil` | Your sender: an address (`hello@example.com`) or a domain (`example.com`) |
| `subject` | String | `nil` | Narrows the Gmail search to this subject |
| `newer_than` | String | `"1d"` | Gmail only: how recent the email is. `""` searches all time |
| `provider` | String/Symbol | `nil` | Force a provider id (`:gmail`, `:outlook`, `:fastmail`…), e.g. from an MX lookup |
| `label` | String | `"Open {provider}"` | Link text; `{provider}` becomes the provider's name |
| `favicon_url` | String | gstatic favicon service | URL template with `{domain}` for providers without a drawn logo. `""` shows a plain email icon (no image request) |
| `variant` | Symbol | `:button` | `:button` (full-width bordered button), `:inline` (compact link with an arrow) or `:none` (no classes) |
| `fallback` | String/false | `"Check your inbox for our email."` | Shown when the provider has no link. `false` renders none |
| `tag` | Symbol | `:div` | Wrapper element |
| `classes` | String | `nil` | Extra wrapper classes (the wrapper has none by default) |
| `link_classes` | String | `nil` | Extra link classes |
| `fallback_classes` | String | `nil` | Extra fallback classes |
| `html` | Hash | `{}` | Extra wrapper attributes (`id`, `aria`, `data`…). A `data: { controller:, action: }` is added next to sniper-link's, not instead of it |

Values equal to the controller defaults are not written. An unknown `variant` or `fallback: true` raise `ArgumentError`. Content passed as a block (or `with_content`) renders before the link.

## Shared Partial

For apps without `view_component`. Same options as locals, same markup, same errors (a spec keeps them identical):

```erb
<%= render "shared/components/sniper_link/sniper_link", email: current_user.email, from: "hello@example.com" do %>
  <h3>Check your email</h3>
<% end %>
<%= render "shared/components/sniper_link/sniper_link", email: current_user.email, from: "example.com", variant: :inline %>
```

Pass content as a block or with `content:`.

## Plain ERB

```erb
<div data-controller="sniper-link" data-sniper-link-email-value="jane@gmail.com" data-sniper-link-from-value="hello@example.com">
  <a hidden data-sniper-link-target="link">
    <span data-sniper-link-target="icon" class="size-4 *:size-full" aria-hidden="true"></span>
    <span data-sniper-link-target="label">Open your inbox</span>
  </a>
  <p hidden data-sniper-link-target="fallback">Check your inbox for our email.</p>
</div>
```

For live input (`input->sniper-link#update`) and reveal-after-submit forms (`sniper-link#reveal` with `form` and `success` targets), copy the examples in `app/views/components/sniper_link/`.

## Stimulus Controller

### Values

`email`, `from`, `subject`, `newerThan` (`"1d"`), `provider`, `label` (`"Open {provider}"`) and `faviconUrl`, as `data-sniper-link-*-value` attributes on the controller element.

### Targets

`link` (hidden until a provider matches), `label`, `icon`, `fallback` (shown when none matches), `input`, `form`, `success` and `copyStatus` (an `aria-live` region that says "Copied").

### Actions and events

| Name | Description |
|------|-------------|
| `sniper-link#update` | Reads the `input` target |
| `sniper-link#reveal` | Reads the input (or `event.detail.email`), hides the `form` targets and shows the `success` targets |
| `sniper-link#edit` | Goes back to the form |
| `sniper-link#copy` | Copies the `from` value (or `data-sniper-link-text-param`), sets `data-copied` on the button for 2 seconds and fills the `copyStatus` target |
| `sniper-link:change` | Dispatched with `{ email, provider, href }` whenever the link changes |

## Accessibility

- The link opens in a new tab and says so with a visually hidden "(opens in a new tab)".
- The icon is `aria-hidden`; the label names the provider ("Open Gmail").
- The link and the fallback are `hidden` until the controller decides, so nothing broken shows before JavaScript runs.
- The sender in the fallback is a button named "Copy hello@example.com"; a polite live region announces "Copied". Without clipboard access the address stays selectable.

## Privacy

Favicons load from Google's favicon service with `referrerPolicy="no-referrer"`. Pass `favicon_url: ""` (or a URL on your own domain) for a strict Content-Security-Policy or to make no third-party request.

---

## AI Instructions

### Choose An Implementation

- **ViewComponent**: Default when the app has `view_component`. One `SniperLink::Component` per "Check your email" page, banner or toast.
- **Shared partial**: Default when the app has no `view_component`: `shared/components/sniper_link/sniper_link` takes the same options as locals.
- **Plain ERB**: Use for live input or reveal-after-submit forms; copy the closest file from `app/views/components/sniper_link/`.

### Quick Reference

- **Vanilla examples**: `app/views/components/sniper_link/`
- **ViewComponent**: `render SniperLink::Component.new(email: user.email, from: "hello@example.com")`
- **ViewComponent files**: `app/components/sniper_link/`
- **Shared partial**: `render "shared/components/sniper_link/sniper_link", email: user.email, from: "hello@example.com"`
- **Stimulus controller**: `app/javascript/controllers/sniper_link_controller.js` (identifier `sniper-link`)

### Implementation Checklist

- Render it right after the email is sent, with the address you emailed and the exact sender address or domain.
- Use the sender domain (`from: "example.com"`) when you send from several addresses.
- Put the heading and message in the block; the component adds the link and fallback after them.
- Keep the fallback: custom domains never get a link.
- Track clicks or matches with `html: { data: { action: "sniper-link:change->analytics#track" } }`.

### Common Patterns

- Signup confirmation or magic link page: default `:button` variant inside a card.
- Unconfirmed-email banner: `variant: :inline, fallback: "Check your inbox"`.
- Known provider from an MX lookup: `provider: :gmail`.
- Strict CSP: `favicon_url: ""`.
- Copyable sender in the fallback: plain ERB with a `data-action="sniper-link#copy"` button and a `copyStatus` live region next to it (see the Check Your Email example).

### Common Mistakes

- Do not mix partial locals with ViewComponent arguments in the same example.
- Do not invent options or values (`variant: :link`, `providers:`); unknown values raise `ArgumentError`.
- Do not hand-build Gmail or Outlook URLs; the controller builds them and hides the link for unknown providers.
- Do not add `data-controller="sniper-link"` again through `html:`; the component already writes it.
- Do not remove the `hidden` attributes on the link and fallback; the controller shows the right one.
