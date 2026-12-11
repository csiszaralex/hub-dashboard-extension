# Recurring events once + settings dialog Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The calendar widget shows a recurring series once (a setting, on by default), and the page's settings button opens the settings in a dialog on the new tab instead of a new tab.

**Architecture:** Collapsing is a pure step inside `categorizeEvents`, driven by a new `collapseRecurring` setting. The dialog is a `SettingsModal` component that frames `popup.html`; the framed popup tells its parent about Escape with a same-origin `postMessage`, since a key pressed inside an iframe never reaches the parent window.

**Tech Stack:** React 19, Vite/CRXJS, Vitest + happy-dom, react-i18next, Tailwind.

**Spec:** `docs/superpowers/specs/2026-12-11-calendar-recurring-and-settings-modal-design.md`

## Global Constraints

- New setting name `collapseRecurring: boolean`, default `true`.
- Strings in both `src/i18n/locales/en.json` and `hu.json` (the locale-parity suite fails otherwise). No JSX literals (eslint i18next).
- `utils/settingsSchema.ts` and `utils/calendarEvents.ts` stay free of React and page globals (the schema is imported by the service worker).
- `options_ui` in `manifest.json` is not changed.
- Commits: Conventional Commits, scope `extension` (or `repo` for docs), no AI attribution, no issue numbers. Subagents never commit; they leave changes in the working tree.
- Verify every factual claim you write into a comment or document against the code, including the claims this plan makes.

## Review Focus

1. A recurring instance in progress now and its next instance tomorrow: only the current one shows (Task 1 test).
2. Two different series plus a one-off: each series once, the one-off untouched, order by start (Task 1 test).
3. Setting off: today's behaviour exactly, every instance listed (Task 1 test).
4. A `message` event from another source or origin must not close the dialog (Task 2 test).
5. Closing the dialog while a text field's draft is still pending must still save it. Removing an iframe fires `pagehide` in its document, which `useDraftSetting` already listens to; this cannot be exercised in happy-dom, so it is a manual check in Task 2's verification.

---

### Task 1: Show a recurring series once

**Files:**
- Modify: `apps/extension/src/types/calendar.ts` (add `recurringEventId?: string` to `CalendarEvent`)
- Modify: `apps/extension/src/utils/settingsSchema.ts` (field, default, decoder)
- Modify: `apps/extension/src/utils/calendarEvents.ts` (`categorizeEvents`)
- Modify: `apps/extension/src/components/CalendarWidget.tsx` (pass the setting; add it to the `useMemo` deps)
- Modify: `apps/extension/src/popup/CalendarsSection.tsx` (checkbox)
- Modify: `apps/extension/src/i18n/locales/en.json`, `hu.json`
- Test: `apps/extension/src/utils/calendarEvents.test.ts`, plus whatever schema/backup test enumerates the fields

**Interfaces:**
- Produces: `categorizeEvents(events: CalendarEvent[], now: Date, options?: { collapseRecurring?: boolean }): CategorizedEvents`. Omitted options mean no collapsing, so existing callers and tests keep their meaning.
- Produces: `HubSettings.collapseRecurring: boolean`, `DEFAULT_SETTINGS.collapseRecurring = true`, decoder `(value) => (typeof value === 'boolean' ? value : undefined)`.

- [ ] **Step 1: Write the failing tests** in `calendarEvents.test.ts`, a new `describe('categorizeEvents with collapseRecurring')`, using the file's existing event helpers:
  - `'shows a daily series once instead of on four days'`: four instances of series `s1` on the next four days → `nextEvent` is the first, `futureEvents` is `[]`.
  - `'hides the next instance while one is in progress'`: `s1` running now and `s1` tomorrow → `currentEvents` has the running one, `nextEvent` is `null`.
  - `'keeps each series once and leaves one-off events alone'`: `s1` day 1, one-off day 1 later hour, `s2` day 2, `s1` day 2, `s2` day 3, one-off day 4 → next `s1`, future `[one-off, s2, one-off2]` in start order.
  - `'lists every instance when the setting is off'`: the four-day `s1` input with `{ collapseRecurring: false }` → next + three future, as today.
- [ ] **Step 2: Run** `pnpm nx run extension:test -- calendarEvents` → the new tests FAIL.
- [ ] **Step 3: Implement.** In `categorizeEvents`, after sorting `currentEvents` and `upcoming`, when the option is on filter `[...currentEvents, ...upcoming]` through one `Set<string>` of seen `recurringEventId`s (current first, so a running instance wins), keeping events without one; apply the same filter to `allDayEvents`. Slicing for `futureEvents` happens after the filter. Add the field, default and decoder to the schema with a one-line comment in the decoder table's style. `CalendarWidget` passes `{ collapseRecurring: settings.collapseRecurring }`.
- [ ] **Step 4: Popup checkbox.** In `CalendarsSection`, below the calendar list (shown in every list state, since it is a widget preference, not a calendar choice), a labelled checkbox with `checkboxCls` that calls `save({ collapseRecurring: checked })` and reflects `settings.collapseRecurring` through local state, the way `selected` does. Keys `popup.collapseRecurring` = "Show repeating events once" / "Ismétlődő eseményt csak egyszer mutasson".
- [ ] **Step 5: Run** `pnpm check` → typecheck, lint and every test PASS (fix any schema or backup test that lists the fields).
- [ ] **Step 6: Stage** the files above with explicit paths and stop for Alex's review. Proposed message: `feat(extension): show a recurring calendar series once`.

---

### Task 2: Open the settings in a dialog on the page

**Files:**
- Create: `apps/extension/src/utils/settingsDialog.ts` (the message type constant and the popup-side Escape relay)
- Create: `apps/extension/src/components/SettingsModal.tsx`
- Create: `apps/extension/src/components/SettingsModal.test.tsx`
- Modify: `apps/extension/src/popup/main.tsx` (install the relay)
- Modify: `apps/extension/src/App.tsx` (`settingsOpen` state, button, render the modal)
- Modify: `apps/extension/src/components/WelcomeCard.tsx` (new prop `onOpenSettings: () => void` replaces its `openOptionsPage()` call)
- Modify: `apps/extension/src/i18n/locales/en.json`, `hu.json` (`app.closeSettings`)
- Modify: `CLAUDE.md` (the settings button sentence in Architecture → Extension, and the Settings UI paragraph: the page opens `popup.html` framed in `SettingsModal`)

**Interfaces:**
- Produces: `SETTINGS_CLOSE_MESSAGE = 'hub:close-settings'` and `relayEscapeToParent(win: Window = window): void` in `utils/settingsDialog.ts`. The relay does nothing when `win.parent === win`; otherwise a `keydown` Escape without modifiers posts `{ type: SETTINGS_CLOSE_MESSAGE }` to `win.parent` with target origin `win.location.origin`.
- Produces: `SettingsModal({ onClose }: { onClose: () => void })`.

- [ ] **Step 1: Write the failing tests** in `SettingsModal.test.tsx` (import inside the test per the repo's `vi.resetModules` rule):
  - `'frames the settings page'`: renders an `iframe` whose `src` ends with `popup.html` and a dialog with an accessible name.
  - `'closes on the close button, a backdrop click and Escape'`: each calls `onClose` once; a click inside the panel does not.
  - `'closes when the framed page relays Escape'`: dispatch a `MessageEvent('message', { data: { type: 'hub:close-settings' }, origin: location.origin, source: iframe.contentWindow })` → `onClose` called.
  - `'ignores the message from anywhere else'`: same data with another `origin`, and with `source: window` → `onClose` not called.
  - In a `settingsDialog.test.ts`: `relayEscapeToParent` on a fake window whose `parent` is itself posts nothing; on one with a separate parent stub, Escape posts `{ type: 'hub:close-settings' }` with the origin, Ctrl+Escape and other keys post nothing.
- [ ] **Step 2: Run** `pnpm nx run extension:test -- SettingsModal settingsDialog` → FAIL.
- [ ] **Step 3: Implement `SettingsModal`.** Follow `WhatsNewModal`'s dialog pattern (`role='dialog'`, `aria-modal`, focus in on open and back on close, Escape on the dialog's `onKeyDown`). A fixed full-screen backdrop (`bg-black/50`, click closes when `event.target === event.currentTarget`), a panel holding an X button (`aria-label={t('app.closeSettings')}`) and `<iframe src='popup.html' title={t('app.openSettings')}>` at `width: 340px` (the popup body's `w-85`) and `height: min(600px, 90vh)`. A `message` listener on `window` closes only when `event.origin === location.origin`, `event.source` is the iframe's `contentWindow` and `event.data?.type === SETTINGS_CLOSE_MESSAGE`. The panel stops `dblclick` propagation so a double-click in it cannot toggle the UI behind it.
- [ ] **Step 4: Wire it up.** `popup/main.tsx` calls `relayEscapeToParent()`. `App` holds `settingsOpen`; the settings button sets it (update its comment: the page opens the settings itself; `options_ui` still serves chrome://extensions) and passes `() => setSettingsOpen(true)` to `WelcomeCard` as `onOpenSettings`. Render `SettingsModal` at the end of `App`'s tree, outside the `uiVisible` conditions.
- [ ] **Step 5: Run** `pnpm check` → PASS. Grep `openOptionsPage` in `src/` → only the chrome stub remains, or a test that still asserts it is updated to the new behaviour.
- [ ] **Step 6: Manual check** (Alex, in Chrome with `apps/extension/dist/` loaded after `pnpm nx run extension:build`): the gear opens the dialog; a checkbox change updates the widget behind it; type a city or a quote, close with X within a second, reopen → the text was saved; Escape closes it both with focus inside the frame and on the X; Google sign-in on the Calendars tab still works from the dialog.
- [ ] **Step 7: Stage** the files above with explicit paths and stop for Alex's review. Proposed message: `feat(extension): open the settings in a dialog on the page`.
