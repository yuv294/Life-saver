# Accessibility baseline (before any fixes)

Measured on 12 December 2026 at commit `1747ff6`, before any frontend code was changed.

## How it was measured

- Production build (`next build` + `next start`) with `NEXT_PUBLIC_DEV_AUTH=true`.
- The API was `frontend/web/e2e/mock-api.mjs`, which returns fixed sample data in the same shape as the FastAPI backend. PostgreSQL was not available on the test machine, and fixed data keeps the before and after runs comparable.
- Lighthouse, Accessibility category only, desktop. Pages were measured in navigation mode. Opened modals and panels were measured in snapshot mode, because they need a click first.
- axe-core with the WCAG 2.0/2.1 A and AA rules, in a 1350 x 3600 window. The tall window matters: `<body>` is only one screen high, and in a normal window axe answers "can't tell" for text below it, which hides real failures.
- Counts are failing elements, not rules. A modal's count includes the page behind it, because that page was still exposed to assistive technology.
- Script: `frontend/web/e2e/measure.mjs`.

## Main pages and modals

| Page / state | Lighthouse (dark) | Lighthouse (light) | axe elements (dark) | axe elements (light) |
|---|---|---|---|---|
| Dashboard (/) | 96 | 96 | 44 | 66 |
| Tasks (/tasks) | 94 | 94 | 41 | 54 |
| Journey (/journey) | 93 | 93 | 46 | 62 |
| Create Task modal | 82 | 82 | 51 | 68 |
| Reschedule modal | 93 | 93 | 50 | 71 |

**Total: 553 failing elements** (232 dark, 321 light).

## axe violations by rule (the ten rows above added together)

| Rule | Impact | WCAG | Dark | Light |
|---|---|---|---|---|
| `color-contrast` | serious | 1.4.3 | 230 | 319 |
| `label` | critical | 1.3.1, 4.1.2 | 1 | 1 |
| `select-name` | critical | 4.1.2 | 1 | 1 |

axe best-practice rules (not WCAG failures): `region` 24, `heading-order` 8.

## Panels and modes that need a click to open

| Page / state | Lighthouse (dark) | Lighthouse (light) | axe elements (dark) | axe elements (light) |
|---|---|---|---|---|
| Dashboard, panels open | 96 | 96 | 46 | 73 |
| Tasks, panels open | 94 | 94 | 44 | 68 |
| Create Task modal, voice tab | 93 | 93 | 44 | 57 |
| Recovery mode | 93 | 93 | 6 | 6 |

## What the tools did not count

- **Text on gradients.** axe cannot judge text on a gradient, so the white-on-blue buttons are not in the counts above. `e2e/contrast.mjs` calculates the contrast against every colour in the gradient. Including gradients, 635 pieces of text were too faint across the ten rows (268 dark, 367 light). White on the lightest button blue was 2.45:1; 4.5:1 is needed.
- **Keyboard and dialog behaviour.** Neither modal had a dialog role, a focus trap, Escape to close, or focus return. No automated rule reports this.
- **Reschedule modal hidden by other cards.** The modal was placed inside its task card, and the card's `backdrop-filter` trapped it there. The next card was painted on top of the modal, covering some time slots.
- **Motion.** Nothing responded to the "reduce motion" setting.
