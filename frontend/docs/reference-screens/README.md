# Reference screens

These 18 images are renders of the approved v3 design canvas (https://claude.ai/artifact/3TKeGjwBYtH8kdbRNtFDwb). Attach them to Figma Make prompts so the generated screens match the look.

**Use them for layout, spacing, type, colour and component style.** Don't copy their sample numbers or names. The seed data and the guidelines win where they differ (see `00-audit/AUDIT.md` §8).

| Image | Screens it guides | Notes |
|---|---|---|
| `00-foundations.png` | All (P00 setup) | Colour, type scale, icons, logo, nav pill, motion notes |
| `01-components.png` | All (P00 setup) | Buttons, fields, code input, pills, choice cards, stepper, toast, dialog |
| `10-public-home.png` | PUB-01 (Voting phase), public phone layout | The other phases use the same layout with the hero text from screens-and-routes §8 |
| `11-public-candidates.png` | PUB-07, PUB-08 | Position chips, equal candidate cards |
| `12-public-live-tally.png` | PUB-11 | Shown only when the live tally setting is on (AUD-05). When off, the page shows turnout only. |
| `13-public-results-reveal.png` | PUB-12, PUB-13 | Dark theme example |
| `20-student-register-qr.png` | STU-01, STU-02, PUB-23 | QR + fallback code K7Q-4PX |
| `21-student-my-status.png` | STU-03, STU-05 | Voting-day state: "2 ballots are waiting" |
| `22-student-ballot.png` | STU-06, PUB-22, VOT-02, POL-04 | College C ballot: Governor (vote for 1) and Representatives (up to 3) |
| `23-student-confirm.png` | STU-07, STU-08, STU-09 | Review → Checking → Recorded |
| `24-candidate-filing.png` | CAN-01 to CAN-05 | Documents step "3 of 5". Max size is **5 MB**, not 10. |
| `25-candidate-tracker.png` | CAN-06, CAN-07 | Approved, hardcopy due Apr 9 (moment: Screening · Apr 6) |
| `30-staff-today.png` | STF-02, staff layout | Voting-day Today for Maria R. |
| `31-staff-desk-mode.png` | REG-04 | Juan D. approval with the duplicate warning, Undo toast |
| `32-staff-certify.png` | TAL-02, TAL-03, TAL-04 | Checks, approvals, publish. Certify times: 8:41 / 8:52 PM, publish 9:00 PM (AUD-08). |
| `33-staff-role-editor.png` | ADM-02, ADM-03 | Grid View / Manage / Approve, safety rules |
| `40-polling-officer-checkin.png` | POL-02 | The walk-in voter is **Kim Navarro** in the prototype (AUD-35) |
| `41-polling-kiosk.png` | POL-03, POL-04 | Idle: warn at 2:00, clear at 3:00 (AUD-07) |

## Candidate labels on the images → seed names

| Image label | Seed name | Race | Party |
|---|---|---|---|
| Candidate A | Carlo Mendoza | SSC President | Party Alpha |
| Candidate B | Benjo Navarro | SSC President | Party Beta |
| Candidate C | Camille Garcia | SSC Vice-President | Party Alpha |
| Candidate D | Dominic Salonga | SSC Vice-President | Party Beta |
| Candidate E | Gwen Flores | SSC General Treasurer (uncontested) | Party Alpha |
| Candidate F | Leo Domingo | SSC College Councilor, College C (tie) | Party Beta |
| Candidate G | Mika Santiago | SSC College Councilor, College C (tie) | Independent |
| Candidate H | Nathan Valdez | SSC College Councilor, College G | Party Alpha |
| Candidate I | Olivia Morales | SSC College Councilor, College H | Party Beta |
| Candidate K, L, M | Yna Abad, Zed Bernardo, Aira Cortez | College C Governor | Alpha, Beta, Independent |
| Candidate N–S | Bryan Dimaculangan, Celine Estrada, Darwin Fajardo, Ella Galang, Felix Hernandez, Gia Ilagan | College C Representatives (up to 3) | Alpha, Beta, Ind., Alpha, Beta, Ind. |

Rendered from the canvas `.dc.html` boards with a local Playwright script. To refresh them after a canvas change, re-render and replace the files with the same names.
