# Fieldsort prototype: build report

Two routes on Sodium: `/machines`, the list of sorting lines, and `/machines/:id`, which shows one of two pages:
- a **sorting line** (e.g. `24681357`): customer with Reassign, location, Remote access, and two tabs, General (delivery,
  warranty, type, last maintenance, crop, software) and Assembly (the line and its machines, as in the list);
- a **machine on a line**, a Quality Grader or a Divider (built for `24681358`): the telemetry dashboard, titled with the
  machine's type and number over a link to its sorting line. Other machines render with their own seed.

Unknown ids show "not found". `/` redirects to `/machines`. Screenshots: `screenshots/` (1440 and 390, all three pages, full page).

Checks run: `npx tsc --noEmit` clean, `npx eslint -c sodium.eslint.config.mjs .` clean, no browser console errors on either
route, layouts checked at 1440, 1024, 768 and 390.

## Local tokens and overrides, and why

All in `src/styles/fieldsort-theme.css` unless named.

| What | Value | Why |
|---|---|---|
| `--accent`, `--accent-text`, `--accent-edge`, `--data-1`, `--focus` | `#4a6a14` (edge `#7d9a4a`) | The spec's one brand change: green key colour in place of Sodium yellow. |
| `--primary-*`, `--check-*` | green slab, white text, `#56781c` hover | Same accent change for primary buttons and checked controls. |
| `--selected`, `--selected-strong`, `--primary-ring`, `--field-ring-focus` | `#edf1e3` / `#e2e9d1` | The spec's tint, for selection and focus washes. |
| `--field-focus-edge` | `#6b8a35` | Green field focus edge (3.95:1, a non-text indicator). |
| `--ok*` → accent, `--ok-tint` `#edf1e3`; `--warn*` → `--fail*` | aliases | One green, one red; no orange anywhere. |
| `--font-sans`, `--font-mono` | Inter, Geist Mono (`next/font`) | The spec's second change. |
| Dark block (`[data-theme="dark"]`) accent `#9cc25a` | | The dark readout uses Sodium's dark theme; the accent needed a dark-ground green (8.42:1). |
| `--fs-header` 64px, `--fs-sidebar` 232px, `--fs-rail` 56px, `--fs-aside-min/max` 240/360px with `--fs-aside-share` 25%, `--fs-table-min` 1090px | | Spec dimensions with no Sodium token. |
| `--fs-pulse` 2s | | Live indicator pulse; no Sodium duration that long. |
| `--fs-hatch` | 135° line hatch | "No data" blocks. |
| `--fs-menu-col` | button + cell padding | The row menu column fits its button at touch size (44px), so menus line up on every row; from 769 wide the State column pins against it, and on a phone it scrolls with the rest. |
| `--fs-hover-wash` | `--hover` as an image | Pinned table cells need an opaque fill; Sodium's hover is 4% ink, so it is laid over the row surface. |
| Coarse pointer: `--control*` 44px, `--head` 48px | | Spec: touch targets ≥44px at phone sizes, without restyling components. |
| `src/components/sodium/icon.tsx`: Notification, Enterprise, Logout, Menu, Wrench | Lucide glyphs | Header and badge icons the Sodium set lacked. |
| `next.config.ts`: `devIndicators: false`, `/` → `/machines` redirect | | The idle Next badge covered the sidebar's support block; errors still show. |

## Contrast (measured)

Accent text 6.24:1 on page, 5.97:1 on panel, 5.44:1 on tint. White on primary 6.24:1 (hover 5.12:1). Fail red 6.54:1 on
page, 5.72:1 on its tint. Dark readout: fail 6.14:1, accent 8.42:1.

## Where it differs from the spec

- **Uptime tile shows "12 h active"**, not 5.58 h, so it matches the list row (agreed before the build).
- **Every sorting line holds 1 to 4 machines** (generated: 34 lines with 1, 40 with 2, 33 with 3, 36 with 4), each a
  Quality Grader or a Divider; the first is always a grader. All lines start collapsed.
- **Pagination is the basic control only**, as asked: no total, no "Go to page", no rows-per-page; 10 lines a page,
  15 pages. Sodium's pagination writes PREVIOUS / NEXT, and "Page 1 of 15" at phone width.
- **Country filter is a Sodium combobox**: click it and type to narrow the countries; the X clears it.
- **Row menus split by level.** A line: Assign customer (Reassign customer once it has one) and Copy object number. A
  machine: Open machine page, Remote connect (disabled while it is inactive) and Copy object number. Customers are set
  on the line, since the machines inherit them. There is no backend: a reassignment lasts until reload and the dashboard
  still shows the seeded customer, and Remote connect waits 1.2 s and reports with a toast.
- **A Divider's dashboard keeps the grader's layout** (reject separator, computing modules), as agreed; only its title,
  photo and details change.
- **Searching for a machine's object or serial number** finds its line and opens it, so the match is in view.
- **Chart marker is an 8px square**, not a dot: Sodium draws markers square.
- **Line draw-in is 300 ms** (`--dur-draw`), not 600 ms; **row expand is 240 ms** (`--dur-wipe`), not 200 ms. Sodium
  has no 600 or 200 ms token.
- **Two Sodium rules bent on purpose, because the spec asks:** the dark chart readout (Sodium's tooltips are light) and
  the red-tinted Module 2 row in the readings table (Sodium keeps table rows uncoloured).
- **The sidebar folds to an icon rail from 769 to 1280 wide** and opens over the page on hover (after 150ms, so a
  passing pointer does not open it) or on keyboard focus; Escape folds it again. Below 769 it is the menu sheet, as before.
- **Table scrollbars stay visible while a table overflows**, as asked; Sodium shows the thumb only on hover, which hid
  that the machine list had more columns. Set in `fieldsort-theme.css` for table scroll areas only.
- **Table rows with a fill** (child rows, Module 2) are native `tr`/`td` built from Sodium's exported row and cell
  recipes, since `TableRow`/`TableCell` don't take a fill.
- **Machine photos** are the user-supplied product shots, trimmed and saved as WebP in `public/machines/`; graders show
  one of the two Quality Grader shots, Dividers one of the two Divider shots. They carry a real manufacturer's logo, while the rest of the prototype is
  fictional.
- **Page 1 of the list ends with a generated row** (82988424, Lindgren Growers) after the nine given ones.
- **Missed pulses per hour, below 1025 wide**, is `HourlyStems` instead of Sodium's StemChart: StemChart prints all
  24 values and hours turned sideways, which a tablet or phone cannot read. The same stems and heads stay; a value shows
  on hover, tap or the arrow keys, the hours are labelled every six, and peak and low hours sit in text above.
- **The whole dashboard is live.** The 24 h strips (machine uptime, compressed air, module uptime) and the hourly
  missed-pulse bars move at the 24 h charts' pace: one half hour per 4 s reading, whichever range is picked. New blocks
  follow the one before, so outages and downtime come and go; the Reject Separator badge follows the air's latest
  half hour. Free memory drifts like the other readings; Module 2 stays without data.
- **Live values drift** every 4 s, so readings in the screenshots differ a little from the spec's figures (e.g. Module 1
  disk 52.011% instead of 52.108%); Module 2 never changes.

## Not matched / known gaps

None open. Fixed after review: child-row ⋯ buttons now line up with parent rows at phone width (the menu column is sized
from its button), and the readings table's Disk and Memory free headings are right-aligned over their values, with each
meter before its value.
