# Accessibility report: before and after

Target: WCAG 2.1 Level AA for the Next.js frontend (`frontend/web`). Measured on 12 December 2026 with the same script, sample data and settings for both runs. The method is described in [baseline.md](baseline.md).

## Results

| Page / state | Lighthouse before | Lighthouse after | axe before (dark / light) | axe after (dark / light) |
|---|---|---|---|---|
| Dashboard (/) | 96 | 100 | 44 / 66 | 0 / 0 |
| Tasks (/tasks) | 94 | 100 | 41 / 54 | 0 / 0 |
| Journey (/journey) | 93 | 100 | 46 / 62 | 0 / 0 |
| Create Task modal | 82 | 100 | 51 / 68 | 0 / 0 |
| Reschedule modal | 93 | 100 | 50 / 71 | 0 / 0 |
| **Total axe elements** | | | **232 / 321 (553)** | **0 / 0** |

Lighthouse scores were the same in both themes. The four extra states (dashboard panels open, tasks panels open, voice tab, recovery mode) also went from 93-96 to 100, and to 0 axe violations.

| axe rule | WCAG | Before | After |
|---|---|---|---|
| `color-contrast` | 1.4.3 | 549 | 0 |
| `label` | 1.3.1, 4.1.2 | 2 | 0 |
| `select-name` | 4.1.2 | 2 | 0 |
| `region` (best practice) | - | 24 | 0 |
| `heading-order` (best practice) | - | 8 | 0 |

Text below the required contrast, including text on gradient buttons that axe cannot judge: 635 before, 0 after.

The 553 figure adds up ten page/theme combinations, so shared parts such as the header are counted more than once. It is a count of failing elements, not of separate bugs.

## What was fixed

| Fix | WCAG |
|---|---|
| Faded text replaced with two shared tokens (`text-muted`, `text-subtle`) and theme-aware colours for badges. Button fills darkened for white text. | 1.4.3 Contrast (Minimum) |
| Edges of inputs and the "complete" circle raised to 3:1. | 1.4.11 Non-text Contrast |
| Close, add, complete, theme, record and account buttons have names. Decorative emoji are hidden from screen readers. | 4.1.2 Name, Role, Value; 1.1.1 |
| Every field has a visible label. Groups, hints and the "Pick a reason" error are linked to their controls. | 1.3.1, 3.3.1, 3.3.2 |
| Open/closed and selected states are exposed (`aria-expanded`, `aria-pressed`). | 4.1.2 |
| One clear focus ring on every interactive element. | 2.4.7 Focus Visible |
| New shared `Dialog`: role and title, focus moves in, Tab stays inside, Escape closes, focus returns to the opener, and the page behind is inert. | 2.1.1, 2.1.2, 2.4.3, 4.1.2 |
| Focus is kept in a sensible place after a completed task leaves the list. | 2.4.3 Focus Order |
| The "reduce motion" setting stops the canvas loops, pulses and slides. A new pause button in the header does the same for anyone. | 2.2.2, 2.3.3 (AAA) |
| The skill map has a text summary built from the task data. The momentum score, streak, habit progress and energy levels are available as text. | 1.1.1 Non-text Content |
| Landmarks, one `h1` per page, ordered headings, skip link, `aria-current`, and a title for each page. | 1.3.1, 2.4.1, 2.4.2, 2.4.6 |
| Adding, completing and moving a task is announced, along with loading and result messages. | 4.1.3 Status Messages |
| Difficulty was shown only by a coloured dot and is now also a word. Overdue and completed tasks have an icon. | 1.4.1 Use of Color |
| The header wraps on small screens. Before, the Journey link, theme switch and sign-out button were cut off on phones. | 1.4.10 Reflow |

### Bugs found and fixed along the way

- Other task cards were painted over the Reschedule modal, hiding some time slots.
- The selected Type/Voice tab had pale text on white in dark mode.
- The date picker icon was black on a dark background.
- The shooting-star timer kept running after the star field was removed.

## Clickable elements

Every clickable element was already a real button or link, so nothing had to change there. The habit tracker is display-only. The dark area behind a modal closes it on click; Escape and the Close button do the same for keyboard users.

## Keyboard-only check

Run as scripted key presses (Tab, Shift+Tab, Enter, Space, Escape) in headless Chromium. The steps are in `frontend/web/e2e/keyboard.spec.ts`, so they repeat on every CI run.

| Task | Result |
|---|---|
| Skip link is the first stop and moves to the content | Pass |
| Create a task, then focus returns to the Add button | Pass |
| Tab and Shift+Tab stay inside the modal; Escape closes it | Pass |
| Complete a task; it is announced and focus moves to the content | Pass |
| Reschedule, including the "pick a reason" error | Pass |
| Open Journey from the menu | Pass |
| Pause motion, and it stays paused after a reload | Pass |

## Automated check in CI

`npm run test:a11y` runs 30 tests in the `frontend` job: axe on nine screens in both themes (any serious or critical WCAG 2.1 A/AA violation fails the build), the gradient contrast check, the 320px layout check, and the keyboard tasks above.

## Not done, and limits

- **No screen reader test yet.** Names, roles and announcements were checked in code and in the browser, but nobody has listened to the app with NVDA or VoiceOver. Automated tools find only some accessibility problems, so these results do not prove full WCAG AA conformance.
- **No hands-on keyboard pass by a person yet.** The pass above was scripted.
- **Tested with sample data, not the real backend.** The FastAPI backend was not changed or run.
- **The signed-out screen was not measured**, because the dev auth bypass skips it. It uses the same tokens and has a `main` landmark.
- **Failed saves are still silent.** If creating, completing or moving a task fails, the app shows nothing to any user. That is existing behaviour; the `Toast` component is now mounted and announced, so it can be used for this.
- **Chart bars were left as they are.** Some progress tracks are faint, but each value is also shown as text.
