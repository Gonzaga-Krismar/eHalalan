# Design system (v3 · Apple-style bento, with the redesign UX rules)

The tokens below are also in `src/styles/theme.css` as Tailwind v4 `@theme` variables. **Use the tokens, not raw hex**, in components.

**Precedence:** [ux/UX-RULES.md](ux/UX-RULES.md) (page order, one component per job, containers, disclosure, targets, responsive, contrast, words, elections) replaces anything here that conflicts. The running prototype is the visual reference. The images in `reference-screens/` are **historical**: where they differ, follow the prototype.

## 1. Principles

1. **Clarity:** one task per screen, big titles, plain words (grade-8 English).
2. **Deference:** grey canvas and white tiles let content lead. No decoration for its own sake.
3. **Trust:** every step says what happens next. Never fake a result.
4. **Equal treatment:** candidates get the same fields, size and weight, in a neutral order.

## 2. Colour tokens

| Token | Light | Dark | Use |
|---|---|---|---|
| `canvas` | `#F2F2F4` | `#000000` | Page background |
| `tile` | `#FFFFFF` | `#1C1C1E` | Tiles, cards, sheets |
| `tile-sunk` | `#F7F7F9` | `#2C2C2E` | Inner wells, inputs on white |
| `field` | `#F2F2F4` | `#2C2C2E` | Filled input background |
| `hairline` | `#F0F0F3` | `#2C2C2E` | Row dividers |
| `ink` | `#1D1D1F` | `#F5F5F7` | Primary text |
| `ink-2` | `#3A3A3F` | `#D1D1D6` | Body text in rows |
| `ink-3` | `#6E6E73` (on white) / `#5E5E63` (on grey) | `#A1A1A6` | Secondary text |
| `ink-4` | `#8E8E93` | `#8E8E93` | Disabled, locked icons |
| `green` | `#14663C` | `#237A4C` (fill) / `#6FCF9B` (text, icons) | Primary buttons, icons, links, selection |
| `green-dark` | `#0D4A2B` | `#8FD8AE` | Text on light green |
| `green-light` | `#E6F2EA` | `#173A27` | Active tab, tonal buttons, Ready pill |
| `green-mid` | `#7FB896` | `#4E9A70` | Second series in bars |
| `hero` | `linear-gradient(150deg,#1B7A49 0%,#14663C 45%,#0B3F24 100%)` | same | One hero tile per screen |
| `gold` | `#E3B23C` | `#E3B23C` | Logo dot and winner badge **only** |
| `info-bg` / `info-fg` | `#E3ECF8` / `#1F4F8A` | `#22324A` / `#9FC0EA` | In review, info callouts |
| `warn-bg` / `warn-fg` / `warn-icon` | `#FFF6E0` / `#5C3D00` / `#8A5A00` | `#3A2E12` / `#F2D48A` / `#E3B23C` | Warning callouts |
| `wait-bg` / `wait-fg` | `#FFF1D1` / `#7A5200` | `#3A2E12` / `#E3B23C` | Waiting pill, badges |
| `danger-bg` / `danger-fg` / `danger` | `#FDECEA` / `#B42318` / `#D92D20` | `#3B1A17` / `#F4A39B` / `#F97066` | Errors, destructive text |
| `success` | `#17703F` | `#6FCF9B` | Success text and checks |

**Party colours** (always shown with the party name):

| Party | Dot | Photo placeholder gradient | Initials ink |
|---|---|---|---|
| Party Alpha | `#14663C` | `#DDEFE3 → #BFDDCA` | `#2C6B47` |
| Party Beta | `#1F4F8A` | `#E2EAF6 → #C6D5EC` | `#2D5A91` |
| Party Gamma | `#7A3E9D` | `#EFE4F6 → #DCC7EC` | `#5E2F7A` |
| Independent | `#B07A00` | `#F8EDD2 → #EED9A6` | `#7A5200` |

**Theme rules:** light and dark follow the device setting; Account has a manual override. The **kiosk is always high-contrast light**. The phone nav pill stays **white** in dark mode too (user rule: never a black nav).

## 3. Typography (Inter 400–800)

| Style | Size / line | Weight | Tracking | Use |
|---|---|---|---|---|
| Large title | 34 / 38 (phone) · 32 / 36 (desktop page title) | 800 | -0.035em | Screen title |
| Title 1 | 30 / 34 | 800 | -0.035em | Ballot position, hero |
| Title 2 | 24 / 28 | 800 | -0.03em | Hero tile message |
| Headline | 18 / 24 | 800 | -0.02em | Tile titles |
| Body | 16 / 22 | 400 | 0 | Paragraphs, inputs |
| Callout | 14 / 20 | 600 | 0 | Row labels, meta |
| Caption | 12 / 17 | 500 | 0 | Helper text, timestamps |
| Eyebrow | 13–14 / 18 | 600 | 0 | Above titles, in `ink-3` |

- Numbers use `font-variant-numeric: tabular-nums`. Codes (K7Q-4PX, 482 913) use 800 weight with `letter-spacing: .08em`.
- No ALL CAPS labels. Sentence case everywhere.
- "Larger text" makes everything 20% bigger. The prototype does this with **page zoom (1.2)** because many sizes are fixed pixels. The real build should size text and spacing in `rem` and scale the root instead.

## 4. Space, shape, depth

- **Spacing scale:** 4 · 8 · 12 · 16 · 20 · 24 · 32 · 40. Phone screen edge 16, gap between tiles 12. Desktop page padding 28, tile gap 16.
- **Radius:** tiles 24–28 · inner wells and cards 16–22 · inputs 14 · pills full · small badges 10.
- **Depth:** tiles sit **flat** on the canvas (no shadow, no border). Shadows only on floating things:
  - floating nav / footer bar: `0 10px 30px rgb(0 0 0/.10), 0 0 0 1px rgb(0 0 0/.04)` with `backdrop-filter: blur(20px) saturate(180%)` on `rgba(255,255,255,.94)`
  - toast and popover: `0 16px 40px rgb(0 0 0/.14), 0 0 0 1px rgb(0 0 0/.05)`
  - selected choice card: `0 0 0 2.5px #14663C, 0 8px 22px rgb(20 102 60/.18)`
  - active sidebar item: `0 1px 3px rgb(0 0 0/.08)`

## 5. Motion

| Name | Spec | Use |
|---|---|---|
| Tap | scale .97, 60 ms in, 180 ms out, `cubic-bezier(.2,.7,.2,1)` | Every pressable |
| Pop | 260 ms, scale .4 → 1.1 → 1 | Check marks on selection |
| Rise | 380 ms, translateY 14 px + fade | New content, results, sheets |
| Toast | 320 ms drop-in; 10 s shrinking bar for Undo | Toasts |
| Switch | knob 240 ms with slight overshoot | Toggles |

All motion is disabled under `prefers-reduced-motion`. Never animate layout size; use transform and opacity.

## 6. Icons and navigation

- **Icons:** Lucide, stroke 1.9 (2.2 when active), 18–22 px, colour `green`. Status icons may use state colours (success, warn-icon, danger). **Never** in a tinted box.
- **Logo:** 32–36 px rounded square with the hero gradient, white "vote" icon and a 5 px gold dot top-right, next to the word "eHalalan" (800).
- **Phone nav (public + student, AUD-04):** Home · Candidates · Vote · Results · Me. Solid white floating pill (also in dark mode), 16 px from the sides and bottom, 66 px tall. Active tab: `green-light` background, `green-dark` label, stroke 2.2. Content gets bottom padding so nothing ends under it. Hidden inside a ballot.
- **Top bar (phone):** logo; **Menu** (only pages not in the pill) and Sign in / avatar.
- **Desktop public header:** logo; primary links as **underlined text** (Home, Candidates, Vote, Results, News, Schedule, Guide); **More** (a text button listing only pages not in the header); Sign in is the only button-shaped item. A quiet footer holds secondary pages.
- **Staff navigation:** 248 px sidebar on the grey canvas (≥1024 px; Menu sheet below): logo, election switcher, module links with bare green icons (active = raised white), count badges with a spoken label, user card. Second level: a page list under the active module (Info, Candidacy, Registry) or one underlined tab row (Tally, Records, Admin). See `screens-and-routes.md` §7.
- **Officer and kiosk layouts:** no nav. Officer header has Incident and Lock screen. Kiosk has nothing to navigate away with.
- The unread dot on the bell appears only when something is unread.

## 7. Components

| Component | Spec | States |
|---|---|---|
| **Button · primary** | Green pill, white 700 text; 52 px (main), 44 px, 36 px (small). Optional trailing arrow. | default, pressed, focus, loading (spinner + "Saving…"), disabled (40% opacity, `aria-disabled`) |
| **Button · tonal** | `green-light` bg, `green-dark` text | same |
| **Button · secondary** | White pill on grey (or `field` grey on white), green text | same |
| **Button · destructive** | Grey pill, `danger-fg` text. Opens a confirm dialog. | same |
| **Button · on hero** | White, radius 16, hero-dark text | same |
| **Icon button** | 40–44 px white circle, green icon, `aria-label` required | same |
| **Text button / link** | Green 700, min 44 px tall hit area; for low-weight actions | — |
| **Tabs / LinkTabs** | **Underlined text**, never pills; switch views of one thing (2–5). A scrolling row keeps the current tab in view | current, focus |
| **SelectField** | Native select with a visible down arrow; use for 5 or more options (or a grouped side list on desktop + picker sheet on phone) | — |
| **Tile** | White, radius 24–28, padding 16–24, no border | — |
| **Hero tile** | `hero` gradient, white text, large faint icon (10% white) behind, one white action | — |
| **Field** | Label above (13–14/700), filled `field` bg, radius 14, 48–52 px, helper text below (12, `ink-3`) | focus ring, error (`danger-bg` + 2 px inset `danger` ring + message with icon below), disabled, read-only |
| **Code input (OTP)** | 6 boxes, 56–68 px tall, radius 16, active box has 2.5 px green inset ring + blinking caret; paste fills all | error shakes once (not under reduced motion) |
| **Switch** | 50×30 track, green when on, white knob | on, off, disabled, focus |
| **Segmented control** | `field` track, selected segment white with shadow. Only for up to 4 short options that change content in place, each on one line at 390 px | — |
| **Checkbox / radio** | 24–30 px circle (radio) or rounded square (checkbox); filled green with white check when on | — |
| **Choice card** (ballot) | White card, photo placeholder left, name, party dot + name, "View platform of …" inside the card. **Circle = choose one (tapping another switches), square = choose several.** Selected = green ring. "Leave blank" = dashed card with the matching shape. | unselected, selected, locked at the limit (names stay full strength; only the mark and a sentence show it) |
| **Ballot bar** | Sticky bottom bar: what is chosen or the counter, Back, Next (quiet "Skip" until something is chosen) | — |
| **Status pill** | Only for a real state that can change and matters; at most one per row; never for categories, counts, dates or "all is fine" rows. 26–30 px, radius full, dot + text. Ready (green-light/green-dark), In review (info), Waiting (wait), Problem (danger), Closed (grey `#F2F2F4`/`#3A3A3F`) | — |
| **Count badge** | 20 px, radius 10, 11/700. Urgent = `wait`; normal grey. Has a spoken label saying what it counts | — |
| **Callout** | Radius 18–20, icon + text. Warning (`warn`), Info (`info`), Error (`danger`) | — |
| **Toast** | White, radius 22, toast shadow, green check icon, title + one line, optional **Undo · 10 s** tonal button and shrinking 3 px green bar. Top-centre on desktop. On phones: at the top, moving to a free spot whenever it would cover a main (primary) button, also after scrolling, and keeping clear of the nav. **Never black.** | success, error (danger icon), info |
| **Dialog / sheet** | Phone: bottom sheet radius 28 top. Desktop: centred, max 480 px, radius 28. Title, one sentence of consequence, actions right (secondary + primary or destructive). Focus trapped, Esc closes. | — |
| **Stepper (segmented bar)** | Row of 6 px bars, done = green, todo = `#DCDCE0`, plus "3 of 5" | — |
| **Timeline / tracker** | Vertical: 24 px circles (done = green with check, current = 3 px green ring + pulse, todo = grey ring), 2 px connectors; title, one-line sub, date right | — |
| **Progress ring** | 84 px, 10 px stroke, `#EDEDF0` track, green value, % in centre | — |
| **Facts list** | Prefer one tile with label-left / number-right rows to a grid of stat tiles | — |
| **List row** | 44 px+, bare icon, label, value right, chevron; hairline divider | — |
| **Avatar** | Circle, party gradient or neutral green gradient, initials 800 | — |
| **Skeleton** | `#ECECEF` blocks with radius matching content, gentle shimmer (off under reduced motion) | — |
| **Decision block** | For 🔒 and two-person actions: where it stands, who has acted, who can act next (or that nobody can), what happens, then the button | blocked, waiting, done |
| **Demo strip** | `#E4E4E8` bg, `#3A3A3F` 11/500 text, centred, 18 px: "Demo · synthetic data" | — |

## 8. Patterns

**Page anatomy** (UX-RULES §1). Eyebrow and one `h1` → one short purpose sentence if needed → the content or next task, starting in the first screen at 390 × 844 and 1440 × 900 → compact filters → secondary actions and help. At most one hero tile. Related facts share a tile; no nested tiles; no large card for one sentence. Phone one column; desktop uses the width (side list or side help).

**Forms.**
- Labels always visible; never placeholder-only.
- Errors say what to do and sit next to the field (long forms may add a summary that links to each field).
- Prefer an active primary button that explains what is missing over a greyed one.
- Required fields are the default; mark optional ones "(optional)".
- Primary action is full width on phones; in long tasks use a sticky action or save bar.
- Wizards autosave to the mock server and show "Saved just now".
- Short privacy notice (3 lines + link) wherever personal data is collected.

**Staff data tables (AUD-24).** Inside a tile: search field (debounced 300 ms) · filters (underlined tabs for under 5, a select for 5 or more; never a row of pills) · result count ("128 waiting") · table with sortable headers (`aria-sort`) · row click opens detail · 25 rows per page with Prev / Next and "1–25 of 128" · filters and page kept in the URL query · bulk bar appears only for actions that are allowed in bulk · Export CSV button only for users with the permission. Empty result: "No matches. Clear filters." Phone: rows become compact labelled rows (`phoneRow`). Pagination hidden when there is one page. Default to the work to do, not "All".

**States (every screen).**

| State | Pattern |
|---|---|
| Loading | Skeletons in the shape of the content; buttons show spinner + verb ("Approving…") |
| Empty | Bare icon (48 px, green), one-line title, one sentence, one action if there is a next step |
| Error | Danger callout in place of the content: what happened + what to do + **Try again** |
| No permission | Tile: lock icon, "You don't have access to this page", who to ask, **Go to Today / Home**. Inside a page, hide actions the person cannot take and say which permission is needed |
| Offline / server down | Full-screen calm message (see message catalogue), auto-retry every 10 s, nothing lost if not submitted |
| Closed / locked | Grey Closed pill + a sentence saying when or why, and what still works |
| Success | Toast for small actions; full success screen for big moments (vote recorded, application filed) |

**Confirmations.** Use a dialog for anything that can't be undone or affects others: submit ballot, approve candidacy, certify, publish, pause or close voting, delete, unlock ballot. Use **Undo toasts** instead of dialogs for fast, reversible queue work (desk approvals, marking as read).

**Sensitive actions 🔒** (certify, publish, control voting, role changes, exports): after the confirm dialog, ask for the 6-digit re-confirm code (demo: shown in the Demo inbox). Two-person actions show who started it and who must approve.

**Charts.** Simple bars and rings. Exact numbers. A one-sentence summary. A table alternative. Candidates get equal treatment (one bar colour on the unofficial live tally). Party name always next to its colour. Results are labelled "Certified" or "UNOFFICIAL · Live tally · Not certified".

## 9. Copy tone

- Plain, calm, direct. Second person ("Your vote is recorded").
- Say what happened, then what to do next. No blame, no jargon ("masterlist" → "voter list" for students).
- Buttons are verbs: "Submit my ballot", "Approve", "Save and continue".
- Dates like "Apr 29, 5:00 PM". Times are Asia/Manila.
