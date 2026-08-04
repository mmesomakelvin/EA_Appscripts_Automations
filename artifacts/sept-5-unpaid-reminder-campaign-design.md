# September 5 Unpaid-Student Reminder Campaign Design

Date: 2026-08-04

Status: Implemented; pending preview, test, setup, and live activation

## Implementation Evidence

Tasks 1-5 have been implemented and pushed on `agent/admissions-email-automation`:

- Task 1: `a3af6d8` (with cutoff follow-up `05c0dc7`)
- Task 2: `8104de5` (with audience-gate follow-up `7098715`)
- Task 3: `0abe0bf` (with menu-label follow-ups `5a981cc` and `b03ecb0`)
- Task 4: `de79bf6` (with delivery-state follow-up `0c01129`)
- Task 5: `54fb0c5` (with final-window follow-ups `ac9b813` and `10e9ea1`)

Fresh repository verification before this documentation update:

- `node --test tests/*.test.js`: 95 passed, 0 failed.
- `Get-ChildItem Source -Filter *.js | ForEach-Object { node --check $_.FullName }`: all nine numbered JavaScript sources passed syntax validation.
- `git diff --check`: passed with no whitespace errors.

Documentation release result: commit `8ae6bce` (`Document September campaign operations`) was pushed successfully to `origin/agent/admissions-email-automation` (`10e9ea1..8ae6bce`).

Clasp target verified from `.clasp.json`: `16LMmr9kRkZFP3e2YTLLC-lYhHlkIZ7ssTyUmYkJyfcjl1nvx2lS_cVeL`. `clasp.cmd status` listed nine numbered JavaScript source files and `Source/appsscript.json`, with no untracked files. `clasp.cmd push --force` completed successfully with `Pushed 10 files.` and listed those same ten files.

This implementation is not evidence of preview, TEST, non-sending setup, or LIVE activation. No campaign email has been sent as part of this repository release work.

## Objective

Convert admitted but unpaid applicants into paying students for the September 5, 2026 EduBridge Academy Data School cohort through a nine-email campaign. The campaign uses a different persuasive angle in each message, asks every recipient to confirm attendance, stops immediately when the student pays or declines the cohort, and keeps a visible audit trail in Google Sheets.

## Audience and Eligibility

A student is eligible for a scheduled campaign email only when every condition is true:

1. The row is on `Application sheet` below the header.
2. Email is valid.
3. Assessment Status equals `Done`, ignoring case and surrounding spaces.
4. Admission Status equals `Admitted`, ignoring case and surrounding spaces.
5. Payment Status equals `Not Paid`, ignoring case and surrounding spaces.
6. Admission Email Status starts with `SENT` or `PREVIOUSLY SENT`.
7. Sept 5 Availability is blank, `Pending Response`, or `Confirmed`.
8. Sept 5 Availability is not `Not Attending`.
9. The campaign is active.
10. The specific campaign email has not already been sent to that normalized email address.
11. The scheduled time has arrived and is before the campaign cutoff, except for the special September 5 final email.

Students marked `Partial` are excluded from this sales sequence. They continue to use the separate outstanding-balance reminder workflow. Blank Payment Status rows are excluded until staff deliberately selects `Not Paid`.

## Cohort Availability and Manual Reply Workflow

Each message asks the student to reply with one of these responses:

- `YES — I am available for the September 5 cohort.`
- `NO — I will not be attending this cohort.`

Staff records the reply in a new `Sept 5 Availability` dropdown on Application sheet:

- `Pending Response`
- `Confirmed`
- `Not Attending`

Selecting `Confirmed` keeps an unpaid student in the campaign. Selecting `Not Attending` excludes the student from every future send and records `STOPPED — Not attending`. A blank availability cell is treated as `Pending Response` so new students can join automatically.

This response remains manual because free-text replies such as “I may attend” or “I need more time” require human judgment. The automation does not inspect Gmail or guess the meaning of replies.

## Application Sheet Controls

The automation adds two visible columns without moving or clearing existing data:

1. `Sept 5 Availability`
2. `Sept 5 Reminder Status`

The reminder status uses these operator-readable values:

- `ACTIVE — Email <number> of 9 sent on <timestamp>`
- `WAITING — Email quota`
- `SENDING — Email <number> of 9 on <timestamp>`
- `FAILED — Email <number> of 9 on <timestamp>: <error>`
- `STOPPED — Paid`
- `STOPPED — Not attending`
- `STOPPED — Campaign paused`
- `COMPLETED — Final email sent on <timestamp>`

The status is informational; the detailed send log is the durable duplicate-prevention record.

## Campaign Log

A dedicated sheet named `Sept 5 Campaign Log` stores one row per student and campaign message attempt with these columns:

1. `Unique Key`
2. `Email`
3. `Name`
4. `Campaign Email Number`
5. `Scheduled Date/Time`
6. `Actual Attempt Time`
7. `Result`
8. `Error`

The Unique Key is the normalized email plus the campaign identifier and message number, for example:

`student@example.com|sept-5-2026|3`

Before MailApp is called, the log records `SENDING`. After a successful call it records `SENT`; an exception records `FAILED`. Any existing `SENDING`, `SENT`, or `FAILED` record blocks automatic duplicate delivery. `FAILED` requires operator review before a deliberate retry.

## Global Cohort Schedule

The campaign uses one cohort-wide calendar rather than starting a separate nine-message timeline for each student.

- Email 1 sends immediately after the operator confirms LIVE activation.
- Emails 2–8 are scheduled every three days from activation.
- The intended time alternates between noon and 9:00 a.m. Africa/Lagos time:
  - Email 2: noon
  - Email 3: 9:00 a.m.
  - Email 4: noon
  - Email 5: 9:00 a.m.
  - Email 6: noon
  - Email 7: 9:00 a.m.
  - Email 8: noon
- Email 9 is a special final message scheduled for September 5, 2026 at 9:00 a.m. Africa/Lagos time.
- Scheduled Emails 2–8 that fall on or after September 5 are omitted. On September 5, a first activation before 9:00 a.m. may send Email 1 immediately; from 9:00 a.m. onward Email 9 is the only message that may be sent.
- Email 9 has a final delivery window from 9:00 a.m. until, but not including, the 10:00 a.m. program start.
- At or after 10:00 a.m. Africa/Lagos on September 5, activation and every campaign send path are blocked.

If activation occurs on August 4, 2026, the intended cohort calendar is:

| Email | Intended date and time |
| --- | --- |
| 1 | August 4, immediately after confirmation |
| 2 | August 7, noon |
| 3 | August 10, 9:00 a.m. |
| 4 | August 13, noon |
| 5 | August 16, 9:00 a.m. |
| 6 | August 19, noon |
| 7 | August 22, 9:00 a.m. |
| 8 | August 25, noon |
| 9 | September 5, 9:00 a.m. |

New students who become eligible after activation join at the next scheduled cohort email. Earlier campaign messages are not sent retroactively, which prevents an early awareness message from arriving when the cohort is about to begin.

Apps Script time-driven triggers can run within a randomized window rather than at an exact minute. The menu and preview display the intended times, while the system accepts delivery within approximately 9:00–10:00 a.m. or 12:00–1:00 p.m. Reference: https://developers.google.com/apps-script/guides/triggers/installable

## Scheduler Architecture

A focused source module owns this campaign and remains separate from admissions sending and outstanding-balance reminders.

The non-sending setup command creates the required sheet columns and log, stores a paused campaign state, replaces duplicate campaign triggers, and installs:

1. one hourly time-driven trigger for due-message processing; and
2. one installable edit trigger for immediate visible status updates when Sept 5 Availability or Payment Status changes.

The LIVE activation command stores the cohort schedule and active state in Script Properties and displays the eligible-recipient count for confirmation. A first activation before 9:00 a.m. on September 5 runs Email 1 immediately. A first activation from 9:00 a.m. until, but not including, 10:00 a.m. sends only Email 9. At or after 10:00 a.m., activation is rejected with `Campaign closed because the program has started.` and changes no state.

The hourly scheduler uses a document lock and performs this flow:

1. Confirm the campaign is active.
2. Resolve Application columns by normalized header names.
3. Determine which global campaign message is due.
4. Build the current eligible-recipient list.
5. Update Paid and Not Attending rows to their STOPPED status.
6. Check the campaign log for each unique key.
7. Check remaining MailApp quota.
8. Write SENDING to the log and Application row.
9. Recheck the 10:00 a.m. hard cutoff, then send one plain-text plus HTML email.
10. Write SENT or FAILED.
11. Mark the campaign complete after Email 9.

The edit trigger never sends an email. It only updates STOPPED or ACTIVE visibility. The hourly scheduler and explicit `Run Due Reminders Now` command are the only LIVE send paths.

## Menu Controls

The Automations menu adds a `Sept 5 Reminder Campaign` submenu with:

- `Preview All 9 Campaign Emails`
- `Send TEST 9-Email Campaign`
- `Set Up Sept 5 Campaign — No Emails`
- `Activate LIVE Sept 5 Campaign`
- `Pause Sept 5 Campaign`
- `Run Due Reminders Now`

Preview creates or refreshes a `Sept 5 Campaign Preview` sheet containing all nine subjects and bodies. It sends nothing and changes no Application status.

TEST mode prompts for one controlled recipient, sends exactly nine clearly labelled test messages to that address, and changes no student row or LIVE campaign log.

Setup creates the Application controls, dropdown validation, Campaign Log, and paused trigger configuration. It sends no email and displays a summary of the rows that are currently eligible, Paid, Partial, Not Attending, or otherwise excluded.

LIVE activation displays the current eligible-recipient count, the subject that is actually due, and requires an explicit confirmation. Before 9:00 a.m. on September 5 a first activation runs Email 1 immediately. Between 9:00 and 10:00 a.m. it runs only Email 9. At or after the 10:00 a.m. program start, activation is blocked without changing state or sending. Re-running activation preserves history and does not resend any logged message.

Pause changes the campaign state to paused and removes or disables the hourly campaign trigger without deleting history. While paused, Application rows display `STOPPED — Campaign paused` when refreshed by the campaign controller. Reactivation continues from the current global schedule; it does not backfill missed messages.

Run Due Reminders Now uses the same eligibility, quota, schedule, lock, and duplicate checks as the hourly scheduler. It is a recovery tool, not an override.

## Quota and Batch Safety

The sending account is `edubridgeadmissions@gmail.com`, a consumer Gmail account. Google currently documents a MailApp quota of 100 email recipients per day for consumer accounts, subject to change. Reference: https://developers.google.com/apps-script/guides/services/quotas

Before every batch, the scheduler calls `MailApp.getRemainingDailyQuota()` and preserves a reserve of 10 recipients for admissions and other operational messages.

- If remaining quota minus the reserve can cover the batch, the batch proceeds.
- If only part of the batch fits, recipients are processed in stable Application row order until the reserve is reached; remaining recipients stay due for the next hourly run.
- If no safe quota remains, no MailApp call occurs and affected rows show `WAITING — Email quota`.
- A quota wait does not create a SENT, SENDING, or FAILED unique-key record and therefore remains safely retryable.

## Stop and Resume Rules

The scheduler re-reads each Application row immediately before sending.

- Payment Status `Paid`: do not send; write `STOPPED — Paid`.
- Sept 5 Availability `Not Attending`: do not send; write `STOPPED — Not attending`.
- Campaign paused: do not send; write `STOPPED — Campaign paused`.
- Invalid or blank email: do not send; record a skipped/error result for operator review.
- Admission email not recorded as sent or previously sent: do not enroll.
- Payment Status `Partial`: exclude from this campaign; leave outstanding-balance reminders responsible for follow-up.
- Campaign resumed: only future global campaign emails are considered.
- Availability changed from Not Attending to Confirmed: future scheduled emails may resume; past emails are not backfilled.
- Payment changed away from Paid: future scheduled emails may resume only if every other eligibility condition is met; past emails are not backfilled.
- After Email 9: write COMPLETED and never send another Sept 5 campaign email.

## Message Voice and Conversion Principles

The voice is confident, warm, experienced, and direct. It sells the value of the program without inventing testimonials, employment guarantees, salaries, or specific remaining-seat numbers.

The sequence uses truthful conversion drivers:

- the fixed September 5 start date;
- practical Excel, SQL, Power BI, and business communication skills;
- hybrid weekend delivery;
- hands-on career relevance;
- the student's existing successful admission;
- a clear initial installment option;
- enrollment momentum and the fact that the class is filling up; and
- progressively stronger urgency as the cohort approaches.

Every email includes:

- the student's first name when available;
- the September 5 cohort date;
- a request to reply YES or NO;
- the ₦87,500 initial installment and ₦175,000 full fee;
- Zenith Bank, account 1310251311, EduBridge Academy International Limited;
- this exact payment sentence: `Make payment using the account details below to secure your spot, and send us a copy of the receipt once payment is made.`;
- contact phone 09034569802; and
- EduBridge Academy Admissions Team sign-off.

## Shared Availability and Payment Block

Emails 1–8 end with this exact block:

> Please reply to this email with one of these responses:
>
> **YES — I am available for the September 5 cohort.**  
> **NO — I will not be attending this cohort.**
>
> You can pay the ₦87,500 initial installment or the full program fee of ₦175,000.
>
> **Make payment using the account details below to secure your spot, and send us a copy of the receipt once payment is made.**
>
> **Bank:** Zenith Bank  
> **Account Number:** 1310251311  
> **Account Name:** EduBridge Academy International Limited
>
> If you need clarification, call 09034569802.
>
> Kind regards,  
> **EduBridge Academy Admissions Team**

The HTML version presents the response options and payment details in a clear highlighted panel. The plain-text version preserves the same wording.

## Email 1 — Availability and Commitment

**Subject:** `Are you joining us on September 5?`

**Body:**

Hi {{First Name}},

Congratulations again on your admission to the EduBridge Academy Data School.

The next cohort begins on Saturday, September 5, 2026, and we are now confirming the students who will be joining us. You have already taken the important first step by applying and earning admission. The next step is to confirm your availability and secure your place.

This is a practical, weekends-only hybrid program designed to help you build job-relevant data analysis skills while keeping your weekday commitments.

Please do not leave your decision until the last minute. Let us know whether to expect you in the September 5 cohort.

Append the Shared Availability and Payment Block.

## Email 2 — Career Transformation

**Subject:** `Your data career can begin this September`

**Body:**

Hi {{First Name}},

Many people want a career change, but progress begins when learning becomes structured, practical, and accountable.

The EduBridge Academy Data School is designed to move you beyond watching disconnected tutorials. Over 10 weekends, you will learn through guided instruction, hands-on exercises, assignments, and practical business scenarios.

You will develop the ability to work with data, find useful patterns, build reports, and communicate insights that support better decisions. These are skills used across finance, operations, sales, marketing, healthcare, technology, and many other industries.

September 5 can become the date you stopped postponing your data journey and started building it properly.

Append the Shared Availability and Payment Block.

## Email 3 — Excel and Analytical Thinking

**Subject:** `Turn Excel into a powerful career skill`

**Body:**

Hi {{First Name}},

Excel is used in countless workplaces, but there is a major difference between entering data and using Excel to solve real business problems.

In the Data School, you will strengthen your ability to organize information, clean messy data, apply formulas, summarize performance, identify trends, and present findings clearly. You will learn to approach spreadsheets with the mindset of an analyst—not simply as tables of numbers.

Strong Excel skills can help you work faster, answer business questions with evidence, and become more valuable in almost any professional role.

The September 5 cohort is an opportunity to develop these skills through structured practice instead of trial and error.

Append the Shared Availability and Payment Block.

## Email 4 — SQL and Real Data

**Subject:** `Learn the language behind business data`

**Body:**

Hi {{First Name}},

Businesses store enormous amounts of information in databases. SQL is the skill that allows analysts to ask those databases the right questions and retrieve useful answers.

During the program, you will learn how to work with SQL Server Management Studio, write queries, filter and combine data, calculate business measures, and explore the information behind reports and decisions.

SQL is more than another tool to list on your CV. It helps you become someone who can independently find the data needed to investigate a problem.

If building practical, employer-relevant skills matters to you, confirm your September 5 availability and secure your place.

Append the Shared Availability and Payment Block.

## Email 5 — Power BI and Data Storytelling

**Subject:** `Build dashboards that decision-makers understand`

**Body:**

Hi {{First Name}},

Good analysis is valuable, but its impact depends on whether other people can understand and act on it.

Power BI helps analysts transform data into interactive dashboards, performance summaries, and visual stories. In the EduBridge Academy Data School, you will learn how to prepare data, build meaningful visualizations, track important measures, and communicate what the numbers are saying.

The goal is not to create colourful charts for their own sake. It is to help decision-makers see what is happening, understand why it matters, and know what action to take.

This combination of technical analysis and clear storytelling is a major part of becoming an effective data professional.

Append the Shared Availability and Payment Block.

## Email 6 — Business Communication and Hybrid Learning

**Subject:** `Technical skills are only half the story`

**Body:**

Hi {{First Name}},

Knowing how to calculate an answer is important. Knowing how to explain that answer clearly is what makes people trust and use your work.

That is why the Data School includes business communication alongside Excel, SQL, and Power BI. You will practise presenting findings, structuring recommendations, and translating technical work into language that colleagues and decision-makers can understand.

The weekends-only hybrid format gives you structure, direct guidance, classroom interaction, and continued learning support without requiring you to abandon your weekday responsibilities.

If you are serious about becoming a well-rounded data professional—not only a software user—the September 5 cohort was designed with that goal in mind.

Append the Shared Availability and Payment Block.

## Email 7 — Cohort Momentum and FOMO

**Subject:** `The September 5 class is filling up`

**Body:**

Hi {{First Name}},

Enrollment for the September 5 Data School cohort is progressing, and the class is filling up.

You have already earned admission, but admission alone does not complete enrollment. Your place is secured when you confirm your availability and make your payment.

Waiting until every doubt disappears often means missing the right opportunity. You do not need to know everything before you begin—the purpose of the program is to give you the structure, practical tools, and expert guidance needed to grow.

If this cohort fits your goals, act while enrollment is still open. Confirm that you are attending and secure your place with the initial installment or full payment.

Append the Shared Availability and Payment Block.

## Email 8 — Final Pre-Start Conversion

**Subject:** `Don’t postpone the opportunity you applied for`

**Body:**

Hi {{First Name}},

You applied to the EduBridge Academy Data School because something about a future in data appealed to you. You completed the assessment and earned admission. The remaining decision is whether you will take the next step.

The September 5 cohort will give you a structured path through Excel, SQL, Power BI, analytical thinking, and business communication. It will also give you deadlines, practice, feedback, and a community—things that are difficult to reproduce when learning alone.

There will always be reasons to wait. Progress usually begins when you choose a date, make a commitment, and start.

If you intend to join this cohort, confirm now and complete the payment needed to secure your place.

Append the Shared Availability and Payment Block.

## Email 9 — Program Starts Today

**Subject:** `We start today—and you can still join us`

**Body:**

Hi {{First Name}},

The EduBridge Academy Data School September cohort starts today.

If you have been interested but have not completed your enrollment, you can still contact us immediately about joining the program. Today’s physical class begins at 10:00 a.m. at the University of Lagos Staff School, Yaba.

The program runs for 10 weekends and covers practical Excel, SQL, Power BI, analytical thinking, and business communication. This is your final campaign reminder for the September 5 cohort.

Reply **YES** now if you want to join, or call 09034569802 immediately so the admissions team can guide you.

You can pay the ₦87,500 initial installment or the full program fee of ₦175,000.

**Make payment using the account details below to secure your spot, and send us a copy of the receipt once payment is made.**

**Bank:** Zenith Bank  
**Account Number:** 1310251311  
**Account Name:** EduBridge Academy International Limited

If you will not attend this cohort, reply **NO** and we will stop further campaign messages.

Kind regards,  
**EduBridge Academy Admissions Team**

## Error Handling and Recovery

- Missing Application sheet or required headers produces a clear operator error and no send.
- Invalid email addresses are skipped and logged.
- A missing campaign log is recreated with the approved headers before processing.
- Duplicate log keys prevent repeat sends during manual runs, repeated triggers, or concurrent execution.
- MailApp exceptions write FAILED and do not advance that recipient automatically.
- A SENDING record is never automatically retried because the delivery result may be uncertain; the operator reviews it first.
- Insufficient quota writes WAITING without creating a delivery-attempt key and is safely reconsidered later.
- Trigger failures are visible in Apps Script Executions and Google sends failure notifications to the trigger owner.
- Pausing and reactivating preserve the campaign log.
- The existing admissions email, payment synchronization, outstanding-balance reminder, cohort welcome, certificate, and progress-report automations remain independent.

## Testing Strategy

Automated tests will prove:

- exact audience eligibility and all exclusion branches;
- case- and whitespace-tolerant status matching;
- blank availability behaves as Pending Response;
- Paid, Partial, and Not Attending stop or exclude correctly;
- only SENT or PREVIOUSLY SENT admission recipients enroll;
- global schedule generation and alternating intended times;
- scheduled Emails 2–8 due on or after September 5 are omitted, while a first activation before 9:00 a.m. may still send Email 1;
- Email 9 is due only on September 5 and is the final message;
- late admissions join the next future message without backfill;
- all nine subjects, core benefit claims, fee values, bank details, YES/NO request, receipt instruction, and contact number are present;
- every assembled email contains the exact sentence `Make payment using the account details below to secure your spot, and send us a copy of the receipt once payment is made.`;
- preview and TEST mode modify no LIVE student or log data;
- setup sends nothing and leaves exactly one hourly plus one edit trigger in paused state;
- activation requires confirmation before changing the campaign to active;
- activation sends Email 1 exactly once;
- pause blocks every live send and resume does not backfill;
- Run Due uses the same safety rules as the trigger;
- normalized email plus message number prevents duplicates;
- SENDING is recorded before MailApp;
- success, failure, and quota-wait states are distinct;
- the 10-recipient quota reserve is enforced;
- multi-recipient batches stop safely at the quota boundary;
- Payment or availability changes immediately prevent the next send; and
- all existing repository tests remain green.

## Safe Release and Live Verification

1. Generate the nine-email preview and review every subject and body.
2. Send all nine TEST messages to the operator’s controlled inbox.
3. Verify formatting, reply instructions, dates, fees, bank details, venue, and phone number.
4. Run campaign setup in paused mode and verify the two Application columns, dropdown, preview, and log.
5. Use one controlled eligible row to verify availability and stop behavior without live mass sending.
6. Confirm the Gmail remaining quota exceeds the eligible-recipient count plus the 10-recipient reserve.
7. Display the LIVE activation recipient count and obtain explicit operator confirmation.
8. Activate and confirm Email 1 is logged once for every eligible recipient.
9. Mark one controlled row Paid and one Not Attending; confirm neither can receive the next message.
10. Confirm the hourly trigger and manual due command cannot duplicate Email 1.

## Out of Scope

- Automatically reading or interpreting Gmail replies.
- Sending to Partial or Paid students through this sales campaign.
- Fabricated testimonials, income claims, employment guarantees, or specific false scarcity numbers.
- Retroactively sending missed campaign messages to late admissions.
- Sending any Sept 5 campaign message at or after the 10:00 a.m. program start on September 5, 2026.
- Replacing the existing outstanding-balance reminder system.
- Deliverability analytics such as opens, clicks, or unsubscribe webhooks.

## Success Criteria

The feature is complete when the operator can preview and test all nine approved messages, activate one cohort-wide campaign, automatically send each due message once to eligible admitted and unpaid students, visibly stop Paid and Not Attending students, respect Gmail quota and campaign pause state, deliver the special September 5 final email, preserve a reliable audit trail, pass the full automated suite, deploy through clasp, and complete one controlled live verification without duplicate mail.
