# eHalalan prototype

Clickable prototype of the CMU eHalalan student election system. It is the **visual and behavioural specification** for the real build in Vue 3 + Inertia + Laravel. All data is synthetic; nothing is sent anywhere.

## Run it

Needs Node.js 20.19 or newer.

```
npm install
npm run dev        # http://localhost:5180
npm run build      # type check and production build
```

Use the **Demo** button (Alt+D) to switch person, election stage and test situations. Emails and codes appear in its Inbox tab. The mock data lives in memory, so reloading the page forgets what you did.

## Where to read

1. `docs/STATUS.md`: what is done, tested and still missing.
2. `docs/handoff/README.md`: the developer handoff and its reading order.
3. `docs/handoff/10-open-questions.md`: decisions ELECOM still has to make. Settle these before building the affected parts.
4. `docs/domain-rules.md`: the election rules. This is the authority when anything disagrees.
5. `docs/ux/`: why each screen looks and behaves as it does. `UX-RULES.md` is binding for new screens.

Pictures in `docs/reference-screens/` predate the redesign. Where they differ, follow the running prototype and `docs/ux/`.

## Code map

| Folder | Contents |
|---|---|
| `src/routes.ts` | Every screen ID, route and access rule |
| `src/screens/<area>/` | One file per screen, each starting with a header comment |
| `src/components/` | Shared interface parts |
| `src/mock/` | Simulated server: endpoints, permissions, store |
| `src/data/` | Synthetic seed data |
| `tools/` | Optional checks (Python 3, Playwright, Microsoft Edge); the dev server must be running |

## Not covered

No testing with real students or with a screen reader yet. A test script is in `docs/ux/eval-guide.md`. Security, real email, file storage and accessibility certification belong to the real build (`docs/handoff/08-security-privacy-a11y.md`).
