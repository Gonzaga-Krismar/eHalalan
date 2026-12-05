# Validation gate

The prototype is handed to developers only after it passes this gate. Run it after P11, and do a lighter version after each prompt (that prompt's checklist).

## Gate steps

| # | Check | Tool | Who | Pass when |
|---|---|---|---|---|
| 1 | Every screen exists, with the right ID, route and layout | `state-coverage-matrix.md` (Exists column) | Team member A | 100% of P1 and P2 rows; P3 rows exist |
| 2 | Every required state is reachable | `state-coverage-matrix.md` + Demo bar | Team member A | All P1 cells ticked; P2 loading / empty / error / no-access ticked |
| 3 | Journeys run end to end | `journey-scripts.md` J1–J8 | Two people, one reads, one clicks | No dead end, no wrong number, no rule broken |
| 4 | Design consistency | `review-checklist.md` §A | Designer / team member B | No item failed on the 18 reference screens' counterparts |
| 5 | Behaviour rules | `review-checklist.md` §B | Team member C | All items pass |
| 6 | Accessibility | `review-checklist.md` §C + axe extension + keyboard run | Team member B | No serious or critical axe issues on the 6 key screens; keyboard run of J1 passes |
| 7 | Data consistency | `review-checklist.md` §D | Team member C | Numbers match the seed everywhere |
| 8 | Handoff readiness | `review-checklist.md` §E | Project lead | Code exported, specs current, open questions listed |
| 9 | Quick usability pilot (optional before the formal DEC-73 study) | 3–5 students run J1 on their own phones | Team | Ballot ≤ 5 min; note confusions |

**Record results** in `review-checklist.md` → "Gate record" with the date, the checkpoint name in Figma Make, and who checked.

## If something fails

1. Write the screen ID and the problem in "Session notes".
2. Fix it with a small follow-up prompt naming the screen ID (see `03-prompts/README.md`).
3. Re-run only the failed step, then save a new checkpoint.

## Exit criteria (all must be true)

- [ ] Gate steps 1–8 passed and recorded
- [ ] No open item in "Session notes" marked **blocker**
- [ ] `00-audit/AUDIT.md` §4 items still pending with ELECOM are listed in the handoff email
- [ ] Code exported and stored with `04-handoff/`
