# 07 · Messages and notifications

One catalogue so that the same situation always uses the same words (HCI principle 2). Keys go into `vue-i18n` language files (DEC-66). Tone: plain, calm, second person; say what happened, then what to do (design-system §9).

## Status words

See `../domain-rules.md` §4. They are part of this catalogue.

The redesign reworded many screens. **Where a text here differs from the running screen, the screen is current**; keep one key per situation.

## Student messages

| Key | Text | Where |
|---|---|---|
| reg.not_on_list | We can't find this ID on the voter list. Visit your college desk to fix it. | STU-01 |
| reg.email_in_use | This email is already linked to another student. Use a different email. | STU-01 field |
| reg.already_activated | This student ID is already activated. If this wasn't you, visit your college desk. | STU-01 |
| reg.code_sent | We sent a 6-digit code to {email_masked}. It works for 10 minutes. | STU-01, PUB-23 |
| reg.code_wrong | That code isn't right. You have {n} tries left. | code input |
| reg.code_locked | Too many tries. Try again in {mm:ss}. | code input |
| reg.code_expired | This code has expired. Send a new one. | code input |
| reg.resend_wait | Resend in {m:ss} | button |
| reg.spam_tip | Check your Spam or Promotions folder. | help ladder |
| reg.change_email | Wrong email? Change it | link |
| reg.step2 | Almost done: show this QR code and your CMU ID at your college desk. | STU-02, STU-03 |
| reg.ready | You're ready to vote online. | STU-03 |
| reg.bounced | Your email bounced. Fix it here. | STU-03 (needs attention) |
| reg.closed | Registration is closed. You can still vote at your college polling place on {date}. | STU-02 |
| signin.not_registered | You haven't registered yet. Register now | PUB-23 |
| signin.email_down | Email codes are delayed. You can vote at your college polling place now. | PUB-23 banner |
| vote.not_registered_online | You haven't finished registering, so you can't vote online. Go to your college polling place with your CMU ID. It takes about 2 minutes. | STU-05 (AUD-29) |
| vote.ballots_today | You have {n} ballots today. | STU-05 |
| vote.after_prereq | Opens after ballot {n} | STU-05 |
| vote.choose_up_to | Choose up to {n} | STU-06 |
| vote.counter | {k} of {n} chosen | STU-06 (aria-live) |
| vote.max_reached | Unselect one to choose another. | STU-06 |
| vote.skip_blank | Skip · leave blank | STU-06 button |
| vote.review_blanks | You left {n} positions blank. You can still change this. | STU-07 |
| vote.cant_change | You can't change your vote after you submit. | STU-07 |
| vote.secret | Your choices are stored without your name. | STU-07 |
| vote.confirm_title | Submit your {election} ballot? | dialog |
| vote.confirm_body | You can't change it after this. | dialog |
| vote.checking | Checking your vote… | STU-08 |
| vote.checking_note | Keep this page open. If the connection drops we'll check again. You can't vote twice. | STU-08 |
| vote.recorded | Your vote is recorded | STU-08 |
| vote.recorded_detail | Recorded at {time}. Reference {reference}. Your choices are secret and are not shown here. | STU-08 |
| vote.reference_help | Proves you voted. It doesn't show your choices. | STU-08 |
| vote.not_recorded | Not recorded, please submit again. | STU-08 |
| vote.unconfirmed | We couldn't confirm yet. Don't submit again. | STU-08 + Check again |
| vote.all_done | All done. Thank you for voting. (only when every ballot is recorded; otherwise "{k} of {n} ballots recorded" or "You haven't voted yet") | STU-09 |
| vote.signing_out | Signing you out in {s} | STU-09 |
| vote.idle_warn | Are you still voting? Your ballot will be cleared in {m:ss}. | dialog (13 min) |
| vote.idle_cleared | Your ballot was cleared because you were away. Nothing was recorded. Start again. | STU-05 notice |
| vote.closing_15 / closing_5 | Voting closes in {n} minutes. Finish your ballot. | banner |
| vote.grace | Voting has closed. You can still submit this ballot until {time}. | banner |
| vote.closed | Voting has closed. | STU-05 |
| vote.paper_mode | Voting is held on paper at your college polling place. | STU-05 |
| practice.label | PRACTICE · not counted | PUB-22 |
| sys.unavailable | Voting is temporarily unavailable. Your vote is not lost if you hadn't submitted. Please try again in a few minutes. | full screen (auto-retry 10 s) |
| cand.filed | Filed (not yet approved). Reference {reference}. | CAN-05 |
| cand.needs_fixing | Needs fixing by {date}: {items}. | CAN-06 |
| cand.approved_hardcopy | Approved online. Submit your hardcopy by {date} at {venue}. | CAN-06 |
| cand.official | You're an official candidate. | CAN-06 |
| cand.filing_closed | Filing is closed. It was open {dates}. | CAN-01 |
| cand.file_type | Use a PDF, JPG or PNG file. | CAN-04 |
| cand.file_size | This file is {size} MB. The limit is 5 MB. | CAN-04 |
| case.window | Window closes in {h} h | STU-12 (not built, open question 6) |
| case.window_closed | The window closed on {date}. | STU-12 |

## Staff and officer messages

| Key | Text | Where |
|---|---|---|
| desk.other_request | Another email also tried to activate this ID · {email_masked}. Check the CMU ID photo. Approving cancels the other request. | REG-04 |
| desk.approved_toast | {name} approved · {extra} | REG-04 toast + Undo · 10 s |
| desk.already_approved | Already approved by {officer} {when}. | REG-04 |
| desk.other_college | This student belongs to {college}. Send them to the {college} desk. | REG-04 |
| desk.reg_closed | Registration is closed. This student can vote on-site on election day. | REG-04 |
| desk.cant_approve_reasons | ID doesn't match · No ID · Other college | REG-04 |
| reg.export_done | Exported {n} rows. Emails are not included. | REG-01 |
| reg.import_blocked | Fix or skip every issue before importing. Nothing is imported until then. | REG-02 |
| reg.frozen | The voter list is frozen. Use corrections. | REG-02/03 |
| ready.blocked | Voting can't open: {n} items left. ELECOM has been alerted. | VOT-01, STF-02 |
| control.reason_required | Add a reason. It is shown on the public timeline. | VOT-03 |
| two_person.waiting | Waiting for a second approver. {names} can approve. | all ⚖ actions |
| two_person.same | You started this, so someone else must approve it. | all ⚖ actions |
| reconfirm.prompt | We emailed you a code to confirm this action. | ReconfirmDialog |
| tally.blocked | Certification is blocked: {detail}. An incident was opened. ELECOM must record a decision in Records before anything else happens. | TAL-02 |
| tally.certified | Certified by {k} of {n} · {time}. Results are final. Ready to publish. | TAL-03 |
| tally.tie | Tie — ELECOM decides | TAL, PUB-12 |
| tally.tie_resolved | Tie resolved by {method} on {date}. | PUB-12 |
| live.unofficial | UNOFFICIAL · Live tally · Not certified | PUB-11 |
| live.hidden_names | Names stay hidden until ELECOM certifies the result. "Candidate 1" is shuffled for each position, so it isn't the first name on the ballot. | PUB-11 |
| officer.code_note | Tell the voter, don't write it down. One use · expires in 15 min. | POL-02 |
| officer.never_votes | This screen never shows how anyone voted. | POL-02 |
| kiosk.wrong_code | That code doesn't match. Ask the officer. | POL-03 |
| kiosk.cleared | This ballot was cleared. Ask the officer for a new code. | POL-03 |
| role.rule_1 … rule_7 | You can't change your own access. · Sensitive access needs approval from an ELECOM head. · A System Administrator can't hold election powers. · Candidates and party reps can't hold staff roles. · At least two people must hold Certify. · Access must end with the term. · (logged automatically) | ADM-02 |
| records.threshold | Disqualification threshold reached — ELECOM decision needed. | REC-02 |
| no_access | You don't have access to this page. Ask {who} if you need it. | NoAccess |

## Email notifications (Resend; Demo inbox in the prototype)

| ID | Trigger | To | Subject | Content (no choices, no secrets) |
|---|---|---|---|---|
| N-01 | Code requested | student / staff | Your eHalalan code | 6-digit code, valid 10 minutes, "If you didn't ask for this, ignore this email." |
| N-02 | Registration approved | student | You're ready to vote online | Voting date and hours, link to practice ballot |
| N-03 | ID already activated attempt | approved student + college rep | Someone tried to activate your student ID | "If this wasn't you, visit your college desk." |
| N-04 | Reminder (bulk) | Waiting students | Finish registering at your college desk | Desk location and hours, deadline |
| N-05 | Ballot recorded | student | Your vote was recorded | Time + reference, "Your choices are secret and are not shown here." |
| N-06 | Application filed | candidate | We received your application | Reference, "Filed (not yet approved)" |
| N-07 | Deficiency notice | candidate | Please fix your application by {date} | Items + notes; reminder 24 h before (N-07b) |
| N-08 | Approved online | candidate | Approved online: submit your hardcopy | Deadline, venue, print pack link; reminders 48 h and 24 h before |
| N-09 | Official / denied | candidate | Your candidacy: {status} | Reason if denied |
| N-10 | Slate request | party rep | {name} chose your party | Confirm / decline link |
| N-11 | Party decision | party rep | Your party registration: {status} | Reason if rejected |
| N-12 | Material decision | candidate | Your campaign material: {status} | Reason if rejected |
| N-13 | Correction decision (sent by `decideCorrection`) | student | Your voter information: {status} | Reason |
| N-14 | Case notice | respondent / filer | Case {reference}: {step} | Deadline |
| N-15 | New device sign-in | staff | New sign-in to your eHalalan account | Device, time, "Sign out all devices" link |
| N-16 | 🔒 re-confirm | staff | Confirm a sensitive action | Code, valid 5 minutes, the action named |
| N-17 | Grant request | ELECOM head | Approve sensitive access for {name} | Link to ADM-03 |
| N-20 | Second approval needed (unlock, live tally, reopen after recovery) | people who can approve | Approval needed: {action} | Who asked, where to approve |
| N-18 | Results published | all registered students (optional) | Official results are out | Link; protest window end |
| N-19 | Breach notice | affected students | Notice about your personal data | Template from REC-04 |

All emails include a plain-text version, the ELECOM contact, and no tracking pixels.
