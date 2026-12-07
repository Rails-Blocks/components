import { Controller } from "@hotwired/stimulus";

// Sniper Link
//
// After a signup, link people straight to your email in their inbox: the
// provider is read from the domain of their address (jane@gmail.com -> Gmail)
// and, where the webmail supports it, the link opens a search for your sender.
//
//   1. Server-rendered - set the email value, e.g. on a "Check your email" page.
//   2. Live           - read an input target with the update action.
//   3. After a submit - the reveal action reads the input (or event.detail.email),
//                       hides the form targets and shows the success targets.
//
// Unknown providers (custom domains, Google Workspace, Microsoft 365) never get
// a link: the link target stays hidden and the fallback target is shown.

// Icons: SVG logos for the six biggest providers (ICONS below), the favicon for the
// others (see faviconUrl), and a plain email icon when there's no favicon URL, the
// image fails to load, or the favicon service has no icon for the site. Size them
// with the icon target's classes.
const EMAIL_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 18 18" aria-hidden="true"><g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" stroke="currentColor"><path d="M1.75,5.75l6.767,3.733c.301,.166,.665,.166,.966,0l6.767-3.733"></path><rect x="1.75" y="3.25" width="14.5" height="11.5" rx="2" ry="2" transform="translate(18 18) rotate(180)"></rect></g></svg>';

let iconCount = 0;

const FAVICON_URL =
  "https://t0.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https%3A%2F%2F{domain}&size=64";

// Copied as-is from the marketing site's email_providers SVGs. Gradient ids get a
// unique suffix on each render, so several links on one page don't share them.
const ICONS = {
  gmail: `<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 49.4 512 399.42"><g fill="none" fill-rule="evenodd"><g fill-rule="nonzero"><path fill="#4285f4" d="M34.91 448.818h81.454V251L0 163.727V413.91c0 19.287 15.622 34.91 34.91 34.91z"/><path fill="#34a853" d="M395.636 448.818h81.455c19.287 0 34.909-15.622 34.909-34.909V163.727L395.636 251z"/><path fill="#fbbc04" d="M395.636 99.727V251L512 163.727v-46.545c0-43.142-49.25-67.782-83.782-41.891z"/></g><path fill="#ea4335" d="M116.364 251V99.727L256 204.455 395.636 99.727V251L256 355.727z"/><path fill="#c5221f" fill-rule="nonzero" d="M0 117.182v46.545L116.364 251V99.727L83.782 75.291C49.25 49.4 0 74.04 0 117.18z"/></g></svg>`,
  outlook: `<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="60 90.4 570.02 539.67"><defs><linearGradient id="outlook-a" x1="9.989" x2="30.932" y1="22.365" y2="9.375" gradientTransform="scale(15)" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#20a7fa"/><stop offset=".4" stop-color="#3bd5ff"/><stop offset="1" stop-color="#c4b0ff"/></linearGradient><linearGradient id="outlook-b" x1="17.197" x2="28.856" y1="26.794" y2="8.126" gradientTransform="scale(15)" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#165ad9"/><stop offset=".5" stop-color="#1880e5"/><stop offset="1" stop-color="#8587ff"/></linearGradient><linearGradient id="outlook-d" x1="24.053" x2="44.51" y1="31.11" y2="18.018" gradientTransform="scale(15)" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#1a43a6"/><stop offset=".5" stop-color="#2052cb"/><stop offset="1" stop-color="#5f20cb"/></linearGradient><linearGradient id="outlook-g" x1="41.998" x2="23.852" y1="29.943" y2="29.943" gradientTransform="scale(15)" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#4dc4ff"/><stop offset=".2" stop-color="#0fafff"/></linearGradient><radialGradient id="outlook-j" cx="0" cy="0" r="1" fx="0" fy="0" gradientTransform="matrix(-170.86 259.73 -674.02 -443.4 278.56 412.98)" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#49deff"/><stop offset=".72" stop-color="#29c3ff"/></radialGradient><radialGradient id="outlook-l" cx="0" cy="0" r="1" fx="0" fy="0" gradientTransform="rotate(46.924 -378.504 245.25) scale(315.927)" gradientUnits="userSpaceOnUse"><stop offset=".04" stop-color="#0091ff"/><stop offset=".92" stop-color="#183dad"/></radialGradient></defs><path d="m463.984 140.145-344.347 218.27-29.614-46.72v-40.257a43.26 43.26 0 0 1 19.72-36.293L309.91 105.258c30.496-19.79 69.777-19.793 100.277-.008Z" fill="url(#outlook-a)"/><path d="M407.102 103.34a91.3 91.3 0 0 1 3.082 1.914l156.214 101.332-387.336 245.52-59.437-93.77L403.895 177.8c26.925-17.102 28.105-55.57 3.207-74.461Z" fill="url(#outlook-b)"/><path d="M333.602 498.988 179.066 452.11 507.63 243.836c27.672-17.54 27.601-57.938-.133-75.379l-1.48-.93 4.261 2.649 99.996 64.867a43.26 43.26 0 0 1 19.723 36.3v38.962Z" fill="url(#outlook-d)"/><path d="M315.77 630.05h220.449c51.777 0 93.75-41.97 93.75-93.75V272.14c0 15.3-7.864 29.53-20.82 37.665l-327.907 205.89a60.71 60.71 0 0 0-28.422 51.414c0 34.76 28.18 62.94 62.95 62.94Z" fill="url(#outlook-g)"/><path d="M405.402 630.035H183.738c-51.777 0-93.75-41.97-93.75-93.75v-264.34a44.47 44.47 0 0 0 20.754 37.621l327.582 206.52a61.74 61.74 0 0 1 28.809 52.226c0 34.09-27.64 61.72-61.73 61.72Z" fill="url(#outlook-j)"/><path d="M108.75 345h142.5c26.926 0 48.75 21.824 48.75 48.75v142.5c0 26.926-21.824 48.75-48.75 48.75h-142.5C81.824 585 60 563.176 60 536.25v-142.5C60 366.824 81.824 345 108.75 345Z" fill="url(#outlook-l)"/><path d="M179.387 534c-19.848 0-36.137-6.21-48.875-18.625-12.739-12.414-19.11-28.617-19.11-48.605 0-21.11 6.465-38.18 19.395-51.22C143.73 402.517 160.66 396 181.594 396c19.781 0 35.879 6.238 48.297 18.715 12.484 12.476 18.726 28.93 18.726 49.351 0 20.985-6.469 37.899-19.398 50.75C216.352 527.606 199.742 534 179.387 534Zm.574-26.352c10.816 0 19.523-3.695 26.117-11.082 6.594-7.386 9.89-17.664 9.89-30.824 0-13.719-3.202-24.394-9.6-32.031-6.403-7.637-14.95-11.453-25.638-11.453-11.011 0-19.878 3.941-26.597 11.824-6.723 7.824-10.082 18.191-10.082 31.102 0 13.101 3.36 23.468 10.082 31.101 6.719 7.574 15.328 11.363 25.828 11.363Z" fill="#fff"/></svg>`,
  yahoo: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="4.5" fill="#fff"/><svg x="3" y="3" width="18" height="18" viewBox="0 0 3386.34 3010.5"><path fill="#5f01d1" fill-rule="nonzero" d="M0 732.88h645.84l376.07 962.1 380.96-962.1h628.76l-946.8 2277.62H451.98l259.19-603.53L.02 732.88zm2763.84 768.75h-704.26L2684.65 0l701.69.03-622.5 1501.6zm-519.78 143.72c216.09 0 391.25 175.17 391.25 391.22 0 216.06-175.16 391.23-391.25 391.23-216.06 0-391.19-175.17-391.19-391.23 0-216.05 175.16-391.22 391.19-391.22z"/></svg></svg>`,
  proton: `<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="url(#protonmail-a)" transform="matrix(13.8889 0 0 13.8889 6 6)" d="M22.86 13.464l.002.002-10.005 11.105L0 10.419V4.315a.827.827 0 011.356-.637l14.265 11.846a3.722 3.722 0 004.758 0l2.481-2.06z"/><path fill="url(#protonmail-b)" fill-rule="nonzero" transform="matrix(13.8889 0 0 13.8889 6 6)" d="M28.286 8.958l-5.426 4.506.002.002-7.184 6.345a3.31 3.31 0 01-4.308.065L0 10.42v18.142a3.724 3.724 0 003.724 3.724h24.562l2.571-11.664-2.571-11.664z"/><path fill="url(#protonmail-c)" transform="matrix(13.8889 0 0 13.8889 6 6)" d="M28.286 8.963v23.323h3.99A3.724 3.724 0 0036 28.562V4.315a.827.827 0 00-1.356-.637l-6.358 5.285z"/><defs><linearGradient id="protonmail-a" x1="0" y1="0" x2="1" y2="0" gradientUnits="userSpaceOnUse" gradientTransform="scale(-43.6455) rotate(73.941 .222 -.49)"><stop offset="0" stop-color="#e3d9ff"/><stop offset="1" stop-color="#7341ff"/></linearGradient><radialGradient id="protonmail-b" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="matrix(35.9848 0 0 33.9185 30.723 11.814)"><stop offset="0" stop-color="#6d4aff"/><stop offset=".56" stop-color="#6d4aff"/><stop offset=".99" stop-color="#aa8eff"/></radialGradient><linearGradient id="protonmail-c" x1="0" y1="0" x2="1" y2="0" gradientUnits="userSpaceOnUse" gradientTransform="scale(-66.0342) rotate(65.129 .243 -.95)"><stop offset="0" stop-color="#e3d9ff"/><stop offset=".27" stop-color="#e3d9ff"/><stop offset="1" stop-color="#7341ff"/></linearGradient></defs></svg>`,
  icloud: `<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><g transform="translate(0.52 4.54) scale(0.287)"><path fill="#3693F3" d="M 45.864371,0.751258 A 21.518704,21.518704 0 0 0 27.127725,11.764594 11.804325,11.804325 0 0 0 21.976186,10.573131 11.804325,11.804325 0 0 0 10.35494,20.48888 16.255137,16.255137 0 0 0 0.37795502,35.481798 16.255137,16.255137 0 0 0 16.640956,51.721206 16.255137,16.255137 0 0 0 18.679799,51.57426 h 45.187983 a 15.130063,15.202083 0 0 0 0.712824,0.03447 15.130063,15.202083 0 0 0 0.679264,-0.03447 h 1.082164 V 51.49383 A 15.130063,15.202083 0 0 0 79.703385,36.406573 V 36.3774 A 15.130063,15.202083 0 0 0 67.386251,21.477308 21.518704,21.518704 0 0 0 45.864371,0.751258 Z"/></g></svg>`,
  hey: `<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="5.5" fill="#5522FA"/><g fill="#fff" transform="translate(4.17 3.5)"><path d="m15 5.25a1.8 1.8 0 0 0 -1.85-.52 4 4 0 0 0 -1.83 1.07c-.59-2.09-1.85-5.2-3.09-5.72a1 1 0 0 0 -.87 0c-.77.48-1.28 1.92-.9 4.54-1.63-2.95-2.21-3-2.5-3h.04a.7.7 0 0 0 -.65.44c-.19.4-.53 1.64.26 4.26-1.04-1.32-1.34-1.48-1.75-1.46a.7.7 0 0 0 -.62.41c-.33.6-.3 2.12.66 4.37a1.87 1.87 0 0 0 -1.15-.43.79.79 0 0 0 -.64.4c-.43.78.44 2.88 1.51 4.36a6.66 6.66 0 0 0 5.16 3 5.46 5.46 0 0 0 1-.1.51.51 0 0 0 .4-.59.5.5 0 0 0 -.59-.39 4.91 4.91 0 0 1 -4.51-1.7 8.45 8.45 0 0 1 -2.13-4 9.58 9.58 0 0 1 2.79 2.81.5.5 0 0 0 .82-.58c-2.27-3.42-2.56-5.56-2.5-6.35.72.78 2.38 3.29 3.65 5.19a.49.49 0 0 0 .67.15.49.49 0 0 0 .18-.66c-2.32-4.3-2.66-6.85-2.45-7.91.43.46 1.51 2 3.69 6.75a.5.5 0 0 0 .64.25.49.49 0 0 0 .28-.63c-2.18-6-1.24-8-.9-8.21.48.06 1.81 2.35 2.6 5.27 0 .18.09.35.14.53a2.73 2.73 0 0 0 -.27.64c-.47 1.67-.9 5.47 0 6.5a.88.88 0 0 0 .77.33 1.17 1.17 0 0 0 .89-.55c.82-1.18.36-4.15-.28-6.75a3.29 3.29 0 0 1 1.75-1.26.82.82 0 0 1 .89.2c.36.41 1 2-1 7.42a.49.49 0 0 0 .3.64.5.5 0 0 0 .64-.3c1.57-4.39 1.83-7.22.75-8.42zm-3.92 7.91a.24.24 0 0 1 -.11.1c-.3-.45-.3-2.6 0-4.48.54 2.54.44 3.91.12 4.38z"/></g></svg>`,
};

// Search links need a `from` value (an address or a domain). The others only
// open the inbox: those webmails have no search URL that works when shared.
const PROVIDERS = [
  {
    id: "gmail",
    name: "Gmail",
    site: "mail.google.com",
    domains: /^(gmail|googlemail)\.com$/,
    href: ({ email, from, subject, newerThan }) => {
      const query = [
        from && `from:(${from})`,
        subject && `subject:(${subject})`,
        "in:anywhere",
        newerThan && `newer_than:${newerThan}`,
      ].filter(Boolean).join(" ");
      return `https://mail.google.com/mail/u/0/?authuser=${encode(email)}#search/${encode(query).replace(/%20/g, "+")}`;
    },
  },
  {
    id: "outlook",
    name: "Outlook",
    site: "outlook.live.com",
    domains: /^(outlook|hotmail|live|msn|passport|windowslive)\.[a-z.]+$/,
    href: ({ email }) => `https://outlook.live.com/mail/?login_hint=${encode(email)}`,
  },
  {
    id: "yahoo",
    name: "Yahoo Mail",
    site: "mail.yahoo.com",
    domains: /^(yahoo\.(?!co\.jp$)[a-z.]+|ymail\.com|rocketmail\.com)$/,
    href: ({ from }) => (from ? `https://mail.yahoo.com/d/search/keyword=from:${encode(from)}` : "https://mail.yahoo.com/"),
  },
  {
    id: "proton",
    name: "Proton Mail",
    site: "proton.me",
    domains: /^(proton\.me|pm\.me|protonmail\.(com|ch))$/,
    href: ({ from }) => `https://mail.proton.me/u/0/all-mail${from ? `#from=${encode(from)}` : ""}`,
  },
  {
    id: "icloud",
    name: "iCloud Mail",
    site: "icloud.com",
    domains: /^(icloud|me|mac)\.com$/,
    href: () => "https://www.icloud.com/mail",
  },
  {
    id: "hey",
    name: "HEY",
    site: "hey.com",
    domains: /^hey\.com$/,
    href: () => "https://app.hey.com/topics/everything",
  },
  // North America
  {
    id: "aol",
    name: "AOL Mail",
    site: "aol.com",
    domains: /^(aol\.[a-z.]+|aim\.com|verizon\.net)$/,
    href: ({ from }) => (from ? `https://mail.aol.com/d/search/keyword=from:${encode(from)}` : "https://mail.aol.com/"),
  },
  {
    id: "att",
    name: "AT&T Mail",
    site: "att.com",
    domains: /^(att\.net|sbcglobal\.net|bellsouth\.net|pacbell\.net|swbell\.net|flash\.net|prodigy\.net|ameritech\.net|wans\.net|nvbell\.net|snet\.net)$/,
    href: () => "https://currently.att.yahoo.com/",
  },
  {
    id: "xfinity",
    name: "Xfinity Connect",
    site: "xfinity.com",
    domains: /^comcast\.net$/,
    href: () => "https://connect.xfinity.com/appsuite/",
  },
  {
    id: "mailcom",
    name: "mail.com",
    site: "mail.com",
    domains: /^(mail|email|usa|post|consultant|myself|dr|engineer|techie|writeme)\.com$/,
    href: () => "https://www.mail.com/",
  },
  // Privacy
  {
    id: "fastmail",
    name: "Fastmail",
    site: "fastmail.com",
    domains: /^fastmail\.(com|fm)$/,
    href: () => "https://app.fastmail.com/mail/Inbox/",
  },
  {
    id: "tuta",
    name: "Tuta Mail",
    site: "tuta.com",
    domains: /^(tuta\.(com|io)|tutanota\.(com|de)|tutamail\.com|keemail\.me)$/,
    href: () => "https://app.tuta.com/",
  },
  {
    id: "zoho",
    name: "Zoho Mail",
    site: "zoho.com",
    domains: /^zoho(mail)?\.(com|eu|in)$/,
    href: () => "https://mail.zoho.com/",
  },
  {
    id: "posteo",
    name: "Posteo",
    site: "posteo.de",
    domains: /^posteo\.[a-z.]+$/,
    href: () => "https://posteo.de/webmail",
  },
  {
    id: "mailboxorg",
    name: "mailbox.org",
    site: "mailbox.org",
    domains: /^mailbox\.org$/,
    href: () => "https://login.mailbox.org/",
  },
  // Germany, Austria, Switzerland
  {
    id: "gmx",
    name: "GMX",
    site: "gmx.com",
    domains: /^gmx\.(com|us|co\.uk|fr|es)$/,
    href: () => "https://www.gmx.com/",
  },
  {
    id: "gmx",
    name: "GMX",
    site: "gmx.net",
    domains: /^gmx\.(net|de|at|ch)$/,
    href: () => "https://www.gmx.net/",
  },
  {
    id: "webde",
    name: "WEB.DE",
    site: "web.de",
    domains: /^web\.de$/,
    href: () => "https://web.de/",
  },
  {
    id: "tonline",
    name: "t-online.de",
    site: "telekom.de",
    domains: /^(t-online\.de|magenta\.de)$/,
    href: () => "https://email.t-online.de/",
  },
  {
    id: "freenet",
    name: "freenet Mail",
    site: "freenet.de",
    domains: /^freenet\.de$/,
    href: () => "https://webmail.freenet.de/",
  },
  // France
  {
    id: "orange",
    name: "Orange Mail",
    site: "orange.fr",
    domains: /^(orange\.fr|wanadoo\.fr)$/,
    href: () => "https://messagerie.orange.fr/",
  },
  {
    id: "free",
    name: "Free Mail",
    site: "free.fr",
    domains: /^(free\.fr|aliceadsl\.fr)$/,
    href: () => "https://webmail.free.fr/",
  },
  {
    id: "sfr",
    name: "SFR Mail",
    site: "sfr.fr",
    domains: /^(sfr\.fr|neuf\.fr|cegetel\.net|club-internet\.fr)$/,
    href: () => "https://webmail.sfr.fr/",
  },
  {
    id: "laposte",
    name: "La Poste Mail",
    site: "laposte.fr",
    domains: /^laposte\.net$/,
    href: () => "https://www.laposte.net/accueil",
  },
  // Italy
  {
    id: "libero",
    name: "Libero Mail",
    site: "libero.it",
    domains: /^(libero|iol|inwind|blu|giallo)\.it$/,
    href: () => "https://mail.libero.it/",
  },
  {
    id: "virgilio",
    name: "Virgilio Mail",
    site: "virgilio.it",
    domains: /^virgilio\.it$/,
    href: () => "https://mail.virgilio.it/",
  },
  // Central and Eastern Europe
  {
    id: "seznam",
    name: "Seznam Email",
    site: "seznam.cz",
    domains: /^(seznam|email|post|spoluzaci)\.cz$/,
    href: () => "https://email.seznam.cz/",
  },
  {
    id: "wp",
    name: "Poczta WP",
    site: "wp.pl",
    domains: /^wp\.pl$/,
    href: () => "https://poczta.wp.pl/",
  },
  {
    id: "o2pl",
    name: "Poczta o2",
    site: "o2.pl",
    domains: /^(o2|tlen)\.pl$/,
    href: () => "https://poczta.o2.pl/",
  },
  {
    id: "onet",
    name: "Poczta Onet",
    site: "onet.pl",
    domains: /^(onet\.(pl|eu)|op\.pl|poczta\.onet\.pl|vp\.pl|autograf\.pl|spoko\.pl)$/,
    href: () => "https://poczta.onet.pl/",
  },
  {
    id: "interia",
    name: "Poczta Interia",
    site: "interia.pl",
    domains: /^(interia\.(pl|eu|com)|poczta\.fm)$/,
    href: () => "https://poczta.interia.pl/",
  },
  {
    id: "abv",
    name: "ABV",
    site: "abv.bg",
    domains: /^abv\.bg$/,
    href: () => "https://www.abv.bg/",
  },
  {
    id: "ukrnet",
    name: "UKR.NET",
    domains: /^ukr\.net$/,
    href: () => "https://mail.ukr.net/",
  },
  {
    id: "mailru",
    name: "Mail.ru",
    site: "mail.ru",
    domains: /^(mail|inbox|list|bk|internet)\.ru$/,
    href: ({ from }) => (from ? `https://e.mail.ru/search/?q_from=${encode(from)}` : "https://e.mail.ru/"),
  },
  {
    id: "yandex",
    name: "Yandex Mail",
    site: "yandex.com",
    domains: /^(yandex\.[a-z.]+|ya\.ru)$/,
    href: () => "https://mail.yandex.com/",
  },
  {
    id: "rambler",
    name: "Rambler Mail",
    site: "rambler.ru",
    domains: /^(rambler|lenta|autorambler|myrambler|ro)\.ru$/,
    href: () => "https://mail.rambler.ru/",
  },
  // Asia
  {
    id: "yahoojp",
    name: "Yahoo! Mail",
    site: "mail.yahoo.co.jp",
    domains: /^yahoo\.co\.jp$/,
    href: () => "https://mail.yahoo.co.jp/",
  },
  {
    id: "naver",
    name: "Naver Mail",
    site: "naver.com",
    domains: /^naver\.com$/,
    href: () => "https://mail.naver.com/",
  },
  {
    id: "daum",
    name: "Daum Mail",
    site: "daum.net",
    domains: /^(daum\.net|hanmail\.net)$/,
    href: () => "https://mail.daum.net/",
  },
  {
    id: "qq",
    name: "QQ Mail",
    site: "mail.qq.com",
    domains: /^(qq|foxmail)\.com$/,
    href: () => "https://mail.qq.com/",
  },
  {
    id: "netease163",
    name: "163 Mail",
    site: "mail.163.com",
    domains: /^163\.com$/,
    href: () => "https://mail.163.com/",
  },
  {
    id: "netease126",
    name: "126 Mail",
    site: "mail.126.com",
    domains: /^126\.com$/,
    href: () => "https://mail.126.com/",
  },
  {
    id: "sina",
    name: "Sina Mail",
    site: "sina.com.cn",
    domains: /^sina\.(com|cn)$/,
    href: () => "https://mail.sina.com.cn/",
  },
  {
    id: "rediff",
    name: "Rediffmail",
    site: "rediff.com",
    domains: /^rediffmail\.com$/,
    href: () => "https://mail.rediff.com/",
  },
  // Latin America
  {
    id: "uol",
    name: "UOL Mail",
    site: "uol.com.br",
    domains: /^(uol|bol)\.com\.br$/,
    href: () => "https://email.uol.com.br/",
  },
];

function encode(value) {
  return encodeURIComponent(value);
}

// Returns { id, name, href } for an address, or null when the provider is unknown.
// `provider` forces one by id, e.g. "gmail" when your server found Google MX records.
export function sniperLinkFor(email, { from = "", subject = "", newerThan = "", provider = "" } = {}) {
  const address = String(email || "").trim();
  const domain = address.includes("@") ? address.split("@").pop().toLowerCase() : "";
  if (!domain) return null;

  const match = provider
    ? PROVIDERS.find((entry) => entry.id === provider)
    : PROVIDERS.find((entry) => entry.domains.test(domain));
  if (!match) return null;

  return {
    id: match.id,
    name: match.name,
    site: match.site,
    href: match.href({ email: address, from, subject, newerThan }),
  };
}

export default class extends Controller {
  static targets = ["input", "link", "label", "icon", "fallback", "form", "success", "copyStatus"];

  static values = {
    // The address to link to. Set it from the server, or let update/reveal fill it.
    email: { type: String, default: "" },
    // Your sender: an address (hello@example.com) or a domain (example.com).
    from: { type: String, default: "" },
    // Optional subject to narrow the Gmail search.
    subject: { type: String, default: "" },
    // Gmail only: how recent the email is, e.g. "1d", "7d". Empty to search all time.
    newerThan: { type: String, default: "1d" },
    // Force a provider id ("gmail", "outlook", ...) when you know it server-side.
    provider: { type: String, default: "" },
    // Link text. {provider} is replaced with the provider's name.
    label: { type: String, default: "Open {provider}" },
    // Icon for providers without a drawn logo. {domain} is replaced with the
    // webmail's domain. Empty to show a plain email icon instead (no image request,
    // e.g. with a strict Content-Security-Policy).
    faviconUrl: { type: String, default: FAVICON_URL },
  };

  // ---- Actions -------------------------------------------------------------

  // Reads the input target, e.g. data-action="input->sniper-link#update".
  update() {
    if (this.hasInputTarget) this.emailValue = this.inputTarget.value;
  }

  // Swaps the form targets for the success targets once an address is known.
  // Use it on a submit (submit->sniper-link#reveal:prevent in a demo) or on a
  // custom event whose detail carries the address: { detail: { email } }.
  reveal(event) {
    const email = event?.detail?.email || (this.hasInputTarget ? this.inputTarget.value : this.emailValue);
    if (email) this.emailValue = email.trim();

    this.formTargets.forEach((element) => (element.hidden = true));
    this.successTargets.forEach((element) => (element.hidden = false));

    const focusTarget = this.successTargets.find((element) => element.hasAttribute("tabindex"));
    focusTarget?.focus({ preventScroll: true });
  }

  // Goes back to the form, e.g. a "Use a different email" button.
  edit() {
    this.successTargets.forEach((element) => (element.hidden = true));
    this.formTargets.forEach((element) => (element.hidden = false));
    if (this.hasInputTarget) {
      this.inputTarget.focus();
      this.inputTarget.select();
    }
  }

  // Copies your sender so people can search their inbox for it, e.g. a
  // "hello@example.com" button in the fallback. Copies the button's
  // data-sniper-link-text-param when set, otherwise the from value. The button
  // gets data-copied for 2 seconds (style it with group-data-copied:) and the
  // copyStatus target, an aria-live region next to it, announces "Copied".
  async copy(event) {
    const button = event.currentTarget;
    const text = (event.params?.text || this.fromValue).trim();
    if (!text) return;

    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return; // No clipboard access (e.g. plain http): the address stays selectable.
    }

    clearTimeout(this.copiedTimeout);
    button.dataset.copied = "";
    this.copyStatusTargets.forEach((element) => (element.textContent = "Copied"));

    this.copiedTimeout = setTimeout(() => {
      delete button.dataset.copied;
      this.copyStatusTargets.forEach((element) => (element.textContent = ""));
    }, 2000);
  }

  disconnect() {
    clearTimeout(this.copiedTimeout);
  }

  // ---- Rendering -----------------------------------------------------------

  emailValueChanged() {
    this.render();
  }

  fromValueChanged() {
    this.render();
  }

  providerValueChanged() {
    this.render();
  }

  render() {
    const email = this.emailValue.trim();
    const match = sniperLinkFor(email, {
      from: this.fromValue.trim(),
      subject: this.subjectValue.trim(),
      newerThan: this.newerThanValue.trim(),
      provider: this.providerValue.trim(),
    });

    this.linkTargets.forEach((link) => {
      link.hidden = !match;
      if (match) {
        link.href = match.href;
        link.target = "_blank";
        link.rel = "noopener";
        link.dataset.provider = match.id;
      } else {
        link.removeAttribute("href");
        delete link.dataset.provider;
      }
    });

    if (match) {
      const text = this.labelValue.replace("{provider}", match.name);
      this.labelTargets.forEach((label) => (label.textContent = text));
      this.iconTargets.forEach((icon) => this._renderIcon(icon, match));
    }

    // The fallback is for a known address whose provider we can't link to.
    this.fallbackTargets.forEach((element) => (element.hidden = !!match || !email));

    if (match?.href !== this.lastHref) {
      this.lastHref = match?.href;
      this.dispatch("change", { detail: { email, provider: match?.id || null, href: match?.href || null } });
    }
  }

  // A drawn logo, else the favicon, else (no URL, a failed image, or the service's
  // "no icon" placeholder) the email icon
  _renderIcon(icon, match) {
    if (ICONS[match.id]) {
      iconCount += 1;
      return (icon.innerHTML = ICONS[match.id].replace(/(outlook|protonmail)-([a-z])\b/g, `$1-$2-${iconCount}`));
    }
    const url = this.faviconUrlValue.trim();
    if (!url || !match.site) return (icon.innerHTML = EMAIL_ICON); // no site: its favicon doesn't read well small

    const image = new Image();
    image.alt = "";
    image.decoding = "async";
    image.referrerPolicy = "no-referrer";
    const fallback = () => image.isConnected && (icon.innerHTML = EMAIL_ICON);
    image.addEventListener("error", fallback, { once: true });
    // Google answers a site it has no icon for with a 16px globe; real icons come back larger
    image.addEventListener("load", () => image.naturalWidth <= 16 && fallback(), { once: true });
    image.src = url.replace("{domain}", encode(match.site));
    icon.replaceChildren(image);
  }
}
