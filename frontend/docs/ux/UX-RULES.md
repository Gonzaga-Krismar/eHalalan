# eHalalan UX rules (redesign, Dec 4)

These rules replace the parts of `design-system.md` and the reference images that conflict with them. Election rules (`domain-rules.md`), routes, mock API behaviour and the owner's preferences (grey canvas, white tiles, no icons in tinted boxes, white phone nav pill, one green primary button per view) still apply.

**Reference implementation:** the Candidates page (`src/screens/public/PUB-07-Candidates.tsx` and `src/components/patterns/public/CandidateBrowser.tsx`).

## 1. Order of every page
1. Where am I: eyebrow (election) and one `h1`.
2. What is this for: one short sentence, only if the title does not say it.
3. The thing the person came for (content or the next task). It must start in the first screen at 390 × 844 and 1440 × 900.
4. Ways to narrow it (filters), kept compact and beside or just above the content.
5. Secondary actions and help.

Why: visual hierarchy, Prägnanz, Nielsen 8 (minimalist design).

## 2. One component per job
| Job | Use | Never |
|---|---|---|
| Switch between views of one thing (2–5) | `Tabs` / `LinkTabs` (underlined text) | pills |
| Choose 1 of up to 4 short options that changes the content in place | `Segmented`, only if every label fits on one line at 390 px | wrapping labels |
| Choose from 5 or more options | `SelectField` (native), or a grouped side list on desktop with a picker sheet on phone | a wall of chips |
| The main action of the view | one `primary` Button | two primaries |
| Other actions | `tonal` or `secondary`; low-weight ones `text` | pill for every link |
| Go somewhere | a link or a `ListRow` | a button-shaped decoration |
| Status | `Pill`, only for a real state that can change. At most one per row | pills for categories, counts, dates or metadata (use plain text) |
| Related facts | one tile with rows and headings | one tile per fact |

Why: Jakob's law, similarity, consistency (Nielsen 4), Von Restorff (a highlight only works if it is rare).

## 3. Containers
- Group with space and headings first; use a tile only for a real region. No tile inside a tile inside a tile.
- Do not make a large card for one sentence or one link.
- At most one hero tile per screen, only for the single most important state or next step.
- Radius: `rounded-tile` for page regions, `rounded-card` for repeated items, `rounded-input` for fields and pickers.

Why: common region, proximity, cognitive load.

## 4. Choices and disclosure
- Show the common path first; put rare options behind "More", a disclosure row or a dialog (Hick, progressive disclosure).
- Default to the person's own context (their college, the current election phase).
- Long groups get headings. Long lists get search.

## 5. Targets and input
- Touch targets at least 44 × 44 px below 768 px (Fitts). Primary actions are full width on phones.
- Every field has a visible label. Errors say what to do and sit next to the field.
- Anything that looks clickable is clickable; selects show a down arrow.

## 6. Responsive, designed on purpose
- **Phone (390):** one column. Replace side lists with a picker sheet. Tables become labelled rows. No sideways scrolling.
- **Tablet (768):** two columns where items are compared; keep controls above content.
- **Desktop (1440):** use the width: side navigation or list beside detail. Keep text lines under about 75 characters. Do not stretch one small card across the page, and do not leave half the page empty beside a long column.

## 7. Colour and contrast (light and dark)
- Text at least 4.5:1 (3:1 for text 24 px or bigger). Use tokens. `text-green` is already adjusted for dark mode.
- Never put `text-ink*` on a fixed light colour (`bg-white`, party gradients): in dark mode the ink turns light. Use fixed dark text on fixed light surfaces.
- Never rely on colour alone.

## 8. Words and states
- Plain words, second person, buttons are verbs.
- Every list has loading, empty (with a next step), error and no-access states.
- Say what happens next after an action. Confirm only what cannot be undone.

## 9. Elections
- Candidates and parties get the same size, fields and number of lines; neutral order.
- Pages for reading about candidates say they are not the ballot.
- No vote counts during voting. Never optimistic success for a ballot.
