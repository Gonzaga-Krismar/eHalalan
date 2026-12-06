# eHALALAN admin manual

For ELECOM officers, college representatives, polling officers and the system administrator. Sign in at `/admin/login` with your email and password, then the 6-digit code we email you. You are signed out after 15 minutes without activity.

The left menu follows the election: **Before voting** (Info, Candidacy, Voter Registry), **Voting day** (Voting), **After voting** (Tally, Records). You only see what your role allows. Use the election switcher at the top to work on another election.

## Who does what

| Role | Main tasks |
|---|---|
| System administrator | Staff accounts and roles, masterlist import, settings, backups, kiosk devices, read-only mode. Cannot screen, control voting, canvass or certify. |
| Chief Commissioner | Everything ELECOM can do, plus: suspend or close voting, approve voter-list changes after the freeze, override the calendar Code check, certify results. |
| Canvassing Head / ELECOM officer | Announcements, calendar, screening, voting control (pause, extend), canvass, paper tallies, complaints, archive. |
| College representative | Approve activations after the in-person CMU ID check, review corrections, see turnout. Own college only. |
| Polling place officer | Issue and cancel on-site codes, report mismatches. Own polling place only. |
| Party representative | Party profile, logo, platform, materials, and members' application status. |

## Before voting

**Calendar (Info › Election calendar).** Enter each phase. The Code check shows ✓ or ✕ per Election Code rule. A failed check blocks Save; only the Chief Commissioner can save anyway, with a reason that goes to the audit log. Saving also sets the voting window and the voter-list freeze date.

**Announcements (Info › Announcements).** New post → type, title, body, optional PDF. Publish now, schedule, or keep as draft. Meeting notices warn when there are fewer than 3 days of notice. Select a post to copy its Facebook caption and link (eHALALAN does not post to Facebook).

**Masterlist (Voter Registry › Import masterlist).** Upload the registrar's CSV. Check the column mapping, then fix or skip every flagged row (duplicates, missing college, bad year level). Tick the DPO approval box and import. Use **Registrar refresh** to compare a new file with the current list: each difference becomes a correction to review. The list cannot be re-imported after the freeze date.

**Activations (Voter Registry › Activation approvals).** The student shows their CMU ID. Compare it with the record, tick "CMU ID checked in person", approve. Never photograph or keep the ID.

**Corrections (Voter Registry › List corrections).** Select a row, approve (the change applies at once) or reject with a note. After the freeze only the Chief Commissioner can approve.

**Screening (Candidacy › Screening queue).** Select an application. Open each document (links last 10 minutes and are logged). Tick the 7 qualifications of Art. IV §3. Mark qualified when all 7 are ticked, or send a deficiency notice with a deadline, or deny with remarks. Every decision is emailed. When screening is done, **Publish official list** creates the announcement.

**Materials (Candidacy › Materials and photos).** Approve or reject photos and campaign materials. Nothing is public before approval.

## Voting day

**Voting control.** Shows the status, ballot count and channels. Every action needs a reason and is logged: pause/resume on-site or online, extend closing time, suspend all voting and close voting (Chief Commissioner only). Voting also opens and closes on schedule.

**On-site check-in (tablet).** Tick that you checked the CMU ID, search the student ID, then **Issue on-site code**. Read the code to the student once; it expires in 5 minutes and works once. Cancel a code if the student leaves. Use **Report a mismatch** when the ID and the record disagree. Students without an online account can vote on-site.

**Kiosks.** The system administrator registers each tablet (Voting › Kiosk devices) and opens the pairing link on it. The kiosk shows "Connected"; when it shows "Disconnected", tell students to wait. After each ballot the kiosk shows the receipt and resets itself.

**Read-only mode (System › Settings).** Stops every change, including ballots, while pages stay readable. Use during an incident or a restore. Log the incident in Records › Technical incidents.

## After voting

**Turnout monitor.** Refreshes every 30 seconds. Candidate totals are never shown while voting is open.

**Canvass report.** After voting closes, generate the canvass. Check the reconciliation: receipts = ballots = participations. If they differ, results are held and an incident is opened automatically. Resolve each tie (method and witnesses), then **Send for proclamation**. A different officer (the Chief Commissioner) certifies. Certifying publishes the results at `/results` and starts the 24-hour complaint window. Export the watcher copy (PDF) any time.

**Paper tallies.** For polling places that used paper or ZipGrade: one officer encodes the sheet, another verifies it. Only verified tallies are added to the canvass, labeled "Paper".

## Records

**Audit log.** Read-only. Filter by module, outcome, date or person; export CSV or PDF.

**Complaints and motions.** Log complaints, recount motions, minor and grave offenses. For offenses, complete the three Art. VI §7 steps in order (written notice, explanation received, hearing held) before recording a decision. The offense counter shows minor offenses for the party or candidate; the 3rd means disqualification. **Run recount** recomputes from the ballots and compares with the certified report.

**Archive and handover.** Archive certified elections (they stay browsable). Tick the handover checklist and download the handover package (canvass PDFs, results CSV, announcements, cases, audit log).

## After the protest period

Run `php artisan ehalalan:purge-personal-data "HALALAN 2027"` on the server. It pseudonymizes voter records and deletes stored masterlist files and correction evidence. Ballots, tallies and certified results are kept.
