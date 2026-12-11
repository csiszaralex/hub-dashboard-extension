# Calendar: show a recurring series once; settings in an in-page modal

Approved by Alex on 2026-12-11. Two small, independent changes.

## 1. Show each recurring series once

**Why.** The calendar widget shows the next event and up to three after it
(`FUTURE_EVENT_LIMIT`). The feed is requested with `singleEvents=true`, so a
daily event arrives as one item per day; on an otherwise empty calendar the
widget lists the same event four times on consecutive days.

**Design.**
- New setting `collapseRecurring: boolean` in `settingsSchema.ts`, with its
  decoder. Default `true` (Alex's call: the repeats are noise for everyone).
  A checkbox on the Calendars tab, with en/hu strings.
- `CalendarEvent` gains the optional `recurringEventId` Google already sends.
- `categorizeEvents` takes the flag. When on, a series keeps only its earliest
  instance across current, next and future: an instance in progress hides the
  later ones. Events without `recurringEventId` are untouched. The freed slots
  go to the next different events.
- All-day events: same rule within the all-day bucket (only today's instances
  are in it, so in practice a no-op).

**Known limit, unchanged.** Each calendar is asked for 13 events
(`maxResults=13`); a daily event uses all 13, so nothing past 13 days shows.
This was already true; collapsing only makes it visible. Not changed here.

**Approaches considered.** Collapsing in `useCalendar` (before categorising)
was rejected: it would hide an in-progress instance's successor only by
accident of order, and the pure `categorizeEvents` is where the tests live.

## 2. Settings open in a modal on the new tab page

**Why.** The settings button calls `chrome.runtime.openOptionsPage()`, and
`options_ui.open_in_tab: true` opens `popup.html` in a new tab, a 340 px
column on a full page. Alex finds that odd.

**Design.**
- A `SettingsModal` component on the new tab page: a backdrop and a centred
  panel holding an `<iframe src="popup.html">` sized to the popup (340 px
  wide, height capped to the viewport). Closes on Escape, a backdrop click
  and an X button; focus moves into it on open and back to the opener on close.
- `App`'s settings button and `WelcomeCard`'s button open it instead of
  calling `openOptionsPage()`.
- `options_ui` stays as it is, for the entry in chrome://extensions.
- Same origin, so `chrome.storage`, `chrome.identity` and the Memos
  `permissions.request` (the click's gesture is inside the iframe) work as in
  the toolbar popup, and the widgets behind it update as settings save.

**Approaches considered.** `chrome.action.openPopup()` anchors to the puzzle
menu when the icon is not pinned, the very case the button exists for.
`open_in_tab: false` navigates to chrome://extensions.

## Left to the builder
Exact modal styling (follow the existing overlay look, e.g. `WhatsNewModal`),
the iframe height, and whether the Escape handling coexists with
`useUiVisibility`'s Escape (it must not also hide the UI while the modal is open).
