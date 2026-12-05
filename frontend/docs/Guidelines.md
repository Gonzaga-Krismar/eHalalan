# eHalalan prototype — Guidelines (read first, every time)

## What you are building

**eHalalan** is the election management and voting system of the Central Mindanao University Supreme Student Council ELECOM. You are building its **interactive prototype**: every screen, every state, connected through one shared mock dataset and a simulated backend.

- This prototype is the **specification** that developers will rebuild in Vue 3 + Laravel. Layout, behaviour, states, copy and data shapes must be exact. Code quality matters because developers will read it.
- It runs on **synthetic demo data only**. A grey strip at the top of every screen says `Demo · synthetic data`.
- Nothing is sent anywhere. No real email, no Supabase, no external APIs, no analytics. All "server" behaviour lives in `src/mock/api/`.

## Files in this folder (read in this order)

1. `Guidelines.md` — this file: the rules that always apply.
2. `ux/UX-RULES.md` — the redesign rules; they win over older design text and images.
   `design-system.md` — colours, type, shapes, components, patterns.
3. `domain-rules.md` — roles, phases, statuses, and the election rules the UI must enforce or simulate.
4. `screens-and-routes.md` — every screen ID, its route, layout and navigation.
5. `mock-api.md` — how the simulated backend, the store and the Demo controls work.

The mock data lives in `src/data/seed.ts` (with `seed-core.ts`, `seed-people.ts`, `seed-results.ts`, `generate-voters.ts`) and the types in `src/data/types.ts`. **Use them as written. Don't invent people, numbers or rules.** If something is missing, add it to the seed in the same style and keep totals consistent.

## Non-negotiable rules

**Design**
1. Apple-style bento: grey canvas `#F2F2F4`, white rounded tiles, one green hero tile per screen at most. Page order, component choice and containers follow `ux/UX-RULES.md`: tabs are underlined text, 5 or more options use a select or side list, pills only for a changing state.
2. Icons are bare Lucide line icons in green (`#14663C`). **Never put an icon inside a tinted square or circle.** The app logo is the only boxed mark. No emoji.
3. Phone bottom nav is a **white floating pill** with green icons. **Never black.** Page content must end above it.
4. Inter font, tabular numbers for all figures.
5. One primary (green) button per view. Everything else is tonal, white or text.

**Behaviour**
6. **Never lie about state.** No optimistic success for ballots, approvals, certification or publishing. Show a loading state, then the server result.
7. Every screen has all its states: **loading, empty, ready, error, no permission**, plus any listed in its spec (expired, offline, closed, locked).
8. Every destructive or irreversible action has a confirmation dialog that names the consequence. Sensitive actions (🔒) also ask for a re-confirm code.
9. Use the **same words** for the same status everywhere (see `domain-rules.md` §4). Students and staff see the same status names.
10. Ballot choices live in component memory only. Never put ballots, codes or personal data in `localStorage` or the URL.

**Accessibility (WCAG 2.2 AA)**
11. Semantic HTML: real `<button>`, `<a>`, `<label>`, headings in order, landmarks.
12. Visible focus ring (`3px #14663C`, offset 2px) on everything focusable. Full keyboard use.
13. Touch targets at least 44×44 px. Text contrast at least 4.5:1.
14. Colour is never the only signal: pair it with text or an icon.
15. Async results are announced with `aria-live="polite"`. Every chart has a table alternative.
16. Respect `prefers-reduced-motion`: no movement, values appear instantly.

## Code structure (keep it exactly like this)

```
src/
  App.tsx                 router + layout selection only
  routes.ts               the route table from screens-and-routes.md
  data/types.ts           entity types (do not rename fields)
  data/seed.ts            the shared mock dataset (joins seed-core / seed-people / seed-results + generate-voters)
  mock/store.ts           in-memory state, initialised from seed
  mock/api/*.ts           simulated backend, one file per area; function names = real endpoints
  mock/scenarios.ts       failure toggles (slow network, email down, mismatch…)
  mock/rules.ts           pure rule helpers (eligibility, phase gates, two-person checks)
  demo/DemoBar.tsx        role switcher, phase controller, scenarios, demo inbox
  layouts/                PublicLayout, StudentLayout, StaffLayout, OfficerLayout, KioskLayout
  components/ui/          design-system components (Button, Tile, Pill, Field…)
  components/patterns/    DataTable, Stepper, Timeline, ConfirmDialog, Toast, EmptyState…
  screens/<area>/<ID>-<Name>.tsx   one file per screen, e.g. screens/public/PUB-01-Home.tsx
```

- Each screen component's root element has `data-screen="PUB-01"`.
- Screens read and write data **only through `mock/api`**, never by importing the seed directly. This keeps the swap to real Laravel endpoints mechanical.
- The prototype uses hash routing (`#/console`); the real build uses Laravel routes.

## How to work across prompts

- Each prompt names the screens to build. **Only create or change the files those screens need.** Don't restyle, rename or "improve" other screens.
- Reuse the existing components in `components/`. If a component is missing, add it to `components/ui` or `components/patterns`, then use it.
- Keep screen IDs, routes, copy and seed values exactly as written in these guidelines and in the prompt.
- When a prompt says "interim rule", build the rule as written. It may change later.

## Definition of done for a screen

- [ ] Matches `ux/UX-RULES.md`, `design-system.md` and the running prototype (`reference-screens/` are historical where they differ)
- [ ] "Larger text" works (the prototype zooms the page; the real build uses `rem`)
- [ ] All states reachable: use the Demo bar's scenario toggles to show error, empty and slow states
- [ ] Works at 390 px (phone), 768 / 1024 px (tablet) and 1440 px (desktop) with no sideways scrolling, light and dark
- [ ] Every button does something visible: navigates, opens a dialog, changes data in the store, or shows a toast
- [ ] Permission checked: the wrong role sees "You don't have access to this page" with a way back
- [ ] Keyboard path works and focus is visible
- [ ] `data-screen` attribute set
