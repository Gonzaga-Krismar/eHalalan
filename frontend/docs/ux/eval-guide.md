# Voter Guide (PUB-16): evaluation, redesign and validation

Dec 4. Code: `src/screens/public/PUB-16-Guide.tsx`, `src/components/patterns/guide/`.

> **Honest limit:** everything below is an expert review (heuristics, a simulated five-second test, a cognitive walkthrough) plus automated measurements and click-throughs. **No real students have tested this page.** Section 6 is a ready script for doing that.

## 1. Problems with the old page

| Problem | Principle | Severity | Fix | Status |
|---|---|---|---|---|
| Six equal text cards; no starting point or reading order | Visual hierarchy, Prägnanz, Nielsen 8 | High | One next step, then the choice of method, then numbered steps | Fixed |
| Steps are paragraphs a student must read fully | Cognitive load, dual coding | High | A picture of each screen, a short title and one short sentence | Fixed |
| Online and polling-place voting look the same; their requirements are buried | Similarity (misused), Nielsen 2 | High | Two choices with different drawings, each stating its requirement; only the chosen path is shown | Fixed |
| "Before voting day" and "on voting day" are not distinguished | Mental model, proximity | High | Online steps grouped under the two dates | Fixed |
| "Register now" shown to everyone, even when registered or when voting has closed | Nielsen 1 and 5 | High | The next step follows the election phase and the student's status | Fixed |
| Six jump pills compete with the content | Hick, Von Restorff | Medium | Three quiet "Jump to" links below the choice | Fixed |
| Accessibility help is a card of text near the end; display settings need sign-in | WCAG 2.2, user-centred design | High | "Larger text" and "Listen to the steps" at the top, no account needed; help section explains assisted voting and the kiosk | Fixed |
| All details have equal weight | Progressive disclosure | Medium | "More about this step" under each step; common problems as an accordion | Fixed |
| No route to a human or to troubleshooting | Nielsen 9 and 10 | Medium | "My code didn't arrive" first, college desk and report-a-problem links | Fixed |

## 2. Where it differs from the suggested wireframe, and why

| Wireframe idea | What was built | Reason |
|---|---|---|
| Large welcome banner with a ballot-box drawing | A one-line next step with the button | The banner would push the choice off a phone screen and the drawing explains nothing |
| "Find out how" button that scrolls | The button does the actual task (register, vote, find a polling place) | One click closer to finishing; label matches the result |
| Icons inside tinted circles | Line drawings without boxes | Project design rule |
| Online steps only | Steps change with the chosen method | Polling-place voters need their own four steps |
| "Submit" as its own step after "Cast your vote" | "Check, then submit" with a picture of "Recorded" | The risky moment is submitting without checking, and not waiting for "Recorded" |

No election procedure was added or changed. Every statement comes from `docs/domain-rules.md` §5–7.

## 3. Five-second test (simulated on the first screen)

Question: with only the first screen, can a person answer these?

| Question | Phone 390 × 844 | Desktop 1440 × 900 | Small phone 320 × 640 |
|---|---|---|---|
| What is this page? | Yes: "How to vote" | Yes | Yes |
| When is voting? | Yes: date and hours in bold | Yes | Yes |
| What should I do now? | Yes: the only filled button | Yes | Yes |
| How can I vote? | Yes: both methods side by side | Yes, and the first step headings | **Partly:** the methods start near the bottom edge |

## 4. Cognitive walkthrough

For each task: will the person try the right thing, see the control, understand it, and know it worked?

| Task | Path | Result | Remaining risk |
|---|---|---|---|
| Register to vote online | Green button → registration | Passes: one click, label matches | A student may not know they need an email they can open now; the registration screen says so |
| "I didn't register. How do I vote?" | "At a polling place" ("No registration. Bring your CMU ID") → four steps | Passes: the answer is visible before tapping | The radio behaviour is learned by tapping; the line "Tap one to see its steps" supports it |
| Try without really voting | "Practice" link or "Try a practice ballot" | Passes | The section is below the steps on a phone |
| My code didn't arrive | "Help" → first item | Passes: two taps | None found |
| I need help reading | "Larger text" / "Listen to the steps" | Passes | Reading uses the device's voice; if none exists the button is hidden |

Found and fixed during the walkthrough: the pictured "Send me a code" button looked tappable. Pictures are now labelled "Example", drawn more quietly, and where a step has an action, tapping the picture does it. On phones the jump links moved below the two methods so both methods fit on the first screen.

## 5. Viewpoints

| Student | What serves them | Still weak |
|---|---|---|
| First-time voter | Numbered path with dates; practice ballot | — |
| Limited technical literacy | Pictures of the real steps; one sentence each | English only; consider Filipino and Bisaya |
| Only scans | Bold date, one button, headings that make sense alone | — |
| Small phone | One column of steps, no sideways scroll at 320 px | Long page for online voting (four steps) |
| Accessibility needs | No sign-in needed for text size or read-aloud; native radio, disclosure and heading structure; targets at least 44 px on phones | Needs a real screen-reader test (TalkBack, NVDA) |
| In a hurry | Next step is the first control | — |

## 6. Measured checks

- No sideways scrolling at 320, 390, 768, 1440 px.
- **Correction (Dec 4):** the first version of "Larger text" barely enlarged anything, because most sizes are fixed pixels; the first check only looked for overflow. It now zooms the page by 1.2. Measured: guide heading 36 → 43 px and text 21 → 25 px, no sideways scroll at 390 or 1440 px (also checked on Home, Candidates and the ballot). The Vue build should use rem sizes instead.
- One `h1`; no unnamed controls; no console errors.
- No text contrast failures in light or dark on this page.
- No targets under 44 px at 390 px.
- Next step checked for: visitor in campaign, visitor and registered and unregistered student on voting day, results period.
- Click-through: switching method (four polling-place steps), opening a step's details, larger text, read-aloud, "Help" jump, practice ballot, register.

## 7. Real user test (not yet done)

Five to eight students who have not used the system, including one who prefers the polling place and one who uses larger text or a screen reader. On their own phones.

1. Show the first screen for 5 seconds, hide it. Ask: What is this page for? What can you do next?
2. "You have not registered. Voting is tomorrow. How will you vote?"
3. "You want to vote from your phone. Show me what you would do first."
4. "Your code never arrived. Find what to do."
5. "Try voting without it counting."

Record: success without help, time, wrong taps, words they stumble on. Pass mark: at least 4 of 5 finish tasks 2–4 without help and nobody believes a practice vote counted.
