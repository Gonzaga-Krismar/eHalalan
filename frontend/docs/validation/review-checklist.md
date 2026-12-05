# Review checklist

Tick while reviewing in the Figma Make preview. Use the Demo bar for roles, moments and scenarios.

## A. Design consistency (design-system.md)

- [ ] Grey canvas `#F2F2F4`, white tiles radius 24–28, no borders, no card shadows
- [ ] At most one hero (green gradient) tile per screen
- [ ] Icons are bare green Lucide line icons; **none inside tinted squares or circles** (logo excepted); no emoji
- [ ] Phone nav: white floating pill, green icons, light-green active tab; **never black**; content ends above it
- [ ] One green primary button per view; others tonal, white or text
- [ ] Inter everywhere; numbers tabular; no ALL-CAPS labels
- [ ] Status pills use dot + word with the 5 colours; same words as domain-rules §4
- [ ] Toasts white (never black), top-centre on desktop, above the nav on phone
- [ ] Dialogs: bottom sheet on phone, centred on desktop, consequence sentence, verb buttons
- [ ] Party colour always next to the party name
- [ ] Dark mode: tokens switch; kiosk stays light; nav pill stays white
- [ ] Matches the reference image for each P1 screen (layout, hierarchy, spacing)

## B. Behaviour rules

- [ ] No success shown before the "server" confirms (ballot, approvals, certify, publish)
- [ ] Destructive and irreversible actions have confirm dialogs; 🔒 actions ask for the re-confirm code
- [ ] Two-person actions can't be completed by the same person
- [ ] Desk approvals are one at a time with Undo 10 s; no bulk approve anywhere
- [ ] Ballot selections vanish on refresh; nothing in localStorage / URL (DevTools → Application)
- [ ] Voting flow hides nav and Demo pill; closing banners and grace period work with the demo clock
- [ ] Kiosk clears at 3:00 idle and resets 10 s after recording; Back shows nothing
- [ ] Named counts never visible during Voting (Today, Tally, public)
- [ ] Live tally off by default; when on, labels shuffled, UNOFFICIAL, uncontested hidden
- [ ] Certification blocked on mismatch with no override
- [ ] Scope: College C staff never see College F data (try direct URLs)
- [ ] Wrong role on any console URL → NoAccess with a way back
- [ ] Every button does something visible (navigate, dialog, data change, toast)

## C. Accessibility

- [ ] Keyboard only: J1 (register → vote) completes; focus always visible; no traps except in dialogs
- [ ] Focus moves to the h1 after navigation; dialogs return focus to the trigger
- [ ] Screen reader (NVDA or VoiceOver) announces: ballot counter, Checking, Recorded, Saved, desk approval
- [ ] Form errors appear under fields and in a summary with links
- [ ] Targets ≥ 44 px on phone; kiosk targets larger
- [ ] Contrast spot-check passes (axe); colour never the only signal (winner, status, party)
- [ ] 200% zoom and 320 px width: no horizontal scroll, nothing cut off
- [ ] Reduced motion: results reveal instant, no animations; reduced transparency: nav solid white
- [ ] Every chart has Show as table and a one-sentence summary
- [ ] axe: no serious/critical issues on PUB-01, STU-01, STU-06, REG-04, TAL-03, POL-04

## D. Data consistency (seed)

- [ ] 15,000 voters; College C 1,210 (870 / 128 / 206 / 6)
- [ ] Voting · 1:30 PM: 6,412 voted (42.7%), ballots in box 6,412
- [ ] Final: 10,412 of 15,000; College C turnout 1,068
- [ ] President 4,210 vs 3,987 (51.4 / 48.6), blanks 2,215, won by 223
- [ ] VP 5,120 (Dominic Salonga, Party Beta) vs 4,903, won by 217; Treasurer 8,996 uncontested
- [ ] College C councilor tie 512 – 512 (Leo Domingo vs Mika Santiago)
- [ ] Certified 8:41 PM and 8:52 PM; published 9:00 PM
- [ ] References: 7KQ-4P2-XM (Lea SSC), 3HD-9WT-LP (Lea College C), COC-2027-0142 (Carlo)
- [ ] QR fallback K7Q-4PX; first on-site code 482 913
- [ ] 24 SSC candidates; Party Gamma rejected (Campaign) / pending (Preparation, Screening)
- [ ] No invented people or numbers anywhere

## E. Handoff readiness

- [ ] Every screen file has `data-screen`; screens import only `mock/api.ts`
- [ ] Each screen file starts with a comment: purpose, route, permission, api functions
- [ ] `04-handoff/screens/*.md` updated for anything changed during prompting
- [ ] Code exported (ZIP or GitHub) next to `04-handoff/`
- [ ] Open ELECOM items (AUDIT §4) and session notes copied into the handoff email

## Session notes

| Date | Prompt | Screen ID | Note / change made by hand | Blocker? |
|---|---|---|---|---|
| | | | | |

## Gate record

| Date | Figma Make checkpoint | Steps passed | Checked by |
|---|---|---|---|
| | | | |
