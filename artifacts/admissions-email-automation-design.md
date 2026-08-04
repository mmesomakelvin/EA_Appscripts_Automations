# Admissions Email Automation Design

Date: 2026-08-04

Status: Deployed; pending safe operator setup and live verification

## Implementation Evidence

Implementation branch: `agent/admissions-email-automation`

- `e082dda` — admissions email eligibility rules and approved content
- `845a5da` — non-sending setup, existing-student protection, and idempotent trigger installation
- `af28755` — authorized edit handler, send-state transitions, duplicate prevention, and payment-trigger separation
- `0e65dea` — safe test command, Admissions Email menu, and Application status header
- Full local verification on 2026-08-04: 55 tests passed, 0 failed.
- Apps Script syntax verification: all 8 JavaScript source files passed `node --check`.
- `git diff --check`: passed with no whitespace errors.
- GitHub push: all four implementation phases are present on the remote branch.
- Clasp deployment on 2026-08-04: `Pushed 9 files.` to script ID `16LMmr9kRkZFP3e2YTLLC-lYhHlkIZ7ssTyUmYkJyfcjl1nvx2lS_cVeL`.
- Safe test-email checkpoint on 2026-08-04: the operator confirmed receipt from `edubridgeadmissions@gmail.com`; the `[TEST] Admission to EduBridge Academy Data School` subject and formatted HTML content were visible in the supplied screenshot.
- One-time setup and controlled live verification remain pending.

## Objective

Automatically send the EduBridge Academy Data School admissions email when a future Application row becomes `Done` and `Admitted`, provided the student has not been marked `Paid`. Protect students who already received the email, prevent duplicate sends, provide a safe test-email action, and record the outcome on the Application sheet.

## Eligibility Rule

A row is eligible for automatic sending only when all of these conditions are true:

1. The row is on `Application sheet` and below the header.
2. `Assessment Status` equals `Done`, ignoring case and surrounding spaces.
3. `Admission Status` equals `Admitted`, ignoring case and surrounding spaces.
4. `Payment Status` does not equal `Paid`.
5. `Email` contains a valid email-shaped value.
6. `Admission Email Status` is blank.

The installable edit trigger evaluates the complete row after an edit intersects Assessment Status or Admission Status. The two dropdowns may be completed in either order. A single edit or a pasted multi-row range is supported.

## Existing Students and One-Time Setup

The setup operation must never send an admissions email.

When `Set Up Automatic Admission Emails` runs, it will:

1. locate the Application columns by normalized headers;
2. add `Admission Email Status` if it does not already exist;
3. mark every current `Done + Admitted` row as `PREVIOUSLY SENT (before automation) on <timestamp>` when its Admission Email Status is blank;
4. leave any existing Admission Email Status unchanged;
5. remove duplicate installable edit triggers that use this automation's handler;
6. create exactly one installable spreadsheet edit trigger; and
7. report how many existing rows were protected and whether the trigger was installed.

Current `Done + Admitted` rows are protected regardless of Payment Status because the user confirmed that they already received the admissions email. There is no existing-row live-send backfill in this feature.

## Trigger and Authorization Architecture

The existing simple `onEdit(e)` continues to handle payment synchronization and Email/Name correction. Admissions sending uses a separate handler such as `admissionEmailOnEdit(e)` registered as an installable edit trigger.

This separation is required because simple triggers cannot call services that require authorization, while an installable trigger can call MailApp after the owner authorizes it. The installable trigger runs as the Google account that created it, so setup must be run while signed into the admissions account that should send the messages.

The admissions handler uses a document lock so two near-simultaneous edits cannot send the same row twice. It resolves columns by header instead of assuming fixed letters.

## Duplicate Prevention and Send Status

The Application sheet uses `Admission Email Status` as the durable send record.

For a new eligible row, the handler will:

1. re-read the row while holding the document lock;
2. confirm that Admission Email Status is still blank;
3. write `SENDING on <timestamp>`;
4. call `MailApp.sendEmail` once;
5. replace the status with `SENT on <timestamp>` after success; or
6. replace it with `FAILED on <timestamp>: <error>` if sending throws an error.

Any nonblank status prevents another automatic send. This includes `PREVIOUSLY SENT`, `SENDING`, `SENT`, and `FAILED`. To deliberately retry a failed row, the operator must first clear its Admission Email Status and then change either eligibility dropdown again.

Writing the status before the email call protects against duplicate mail if the process is interrupted. Apps Script writes made by the handler do not recursively activate edit triggers.

## Spreadsheet Controls

The Automations menu will include an Admissions Email submenu with:

- `Send TEST Admission Email`
- `Set Up Automatic Admission Emails`

`Send TEST Admission Email` prompts for a test recipient, sends exactly one clearly labelled test message, and does not change any Application status.

`Set Up Automatic Admission Emails` performs the non-sending protection and trigger installation described above. It is safe to run again because it preserves statuses and replaces duplicate handler triggers with one trigger.

There is no manual `Send Pending` or live backfill action because all existing admitted students have already received the message.

## Email Content

Subject:

`Admission to EduBridge Academy Data School`

Greeting:

`Dear Aspiring Data Professional,`

The message will have plain-text and formatted HTML versions with the same meaning. Configuration values are kept together so future cohorts can update the dates, fee, venue, bank information, and contact phone without rewriting send logic.

### Approved body

Dear Aspiring Data Professional,

We are thrilled to inform you that your application to EduBridge Academy's Global Data Analyst Program has been successful. You have met the required score for admission, and we congratulate you on achieving this milestone.

Congratulations!

By choosing to learn with EduBridge Academy, you can be assured that you are getting a world-class learning experience from leading and committed experts in the data field. We are excited to know that you have a winning attitude and are committed to becoming your best. We will work with you to help you achieve that goal.

### 1. About EduBridge Academy Data School

The EduBridge Academy Data Analysis Program is a 20-day, weekends-only hybrid intensive program dedicated to teaching the core skills needed for a career in the data analysis industry.

The program will run for 10 weekends, starting on Saturday, September 5, 2026.

- Saturdays: 10:00 a.m. to 6:00 p.m.
- Sundays: 12:00 noon to 6:00 p.m.

### 2. Requisite learning materials

To obtain maximum benefit from the program, candidates are encouraged to bring:

1. A portable computer with Microsoft Office 2016 or later installed.
2. SQL Server Management Studio and Microsoft Power BI.
3. Reliable internet access for downloading study resources and submitting weekly assignments.
4. Writing pads and stationery.

### 3. Payment details

The total program fee is ₦175,000.

If paying in installments, an initial payment of ₦87,500 must be made on or before the program start date. The remaining ₦87,500 must be completed four weeks into the program.

Payment should be made to:

- Bank: Zenith Bank
- Account Number: 1310251311
- Account Name: EduBridge Academy International Limited

To make payment tracking easier, we recommend paying through your bank app. If paying through a third party, ensure that your name is included in the payment description.

Payment is non-refundable, and there are no deferrals once payment is made.

### 4. Timetable

The detailed timetable will be sent a few days before resumption.

### 5. Address and description

The physical class will take place at the University of Lagos Staff School, Yaba.

Should you require clarification, reply to this email or call EduBridge Academy on 09034569802.

Kind regards,

EduBridge Academy Team

## Error Handling and Safety

- Missing Application sheet or required headers produces a clear setup or execution error.
- Invalid or blank email addresses are not sent.
- Paid rows are never sent by this automation.
- Existing admitted rows are marked as previously sent before the trigger is installed.
- The trigger does not send when only one of Done or Admitted is present.
- A status write and document lock prevent duplicate automatic messages.
- Test mode never writes a live send status.
- MailApp quota errors and other failures are recorded in Admission Email Status and logged.
- The payment trigger, payment history, second and third installments, and other email automations remain independent.

## Testing

Automated tests will prove that:

- Done + Admitted + Not Paid + valid email + blank status is eligible;
- Done without Admitted is ineligible;
- Admitted without Done is ineligible;
- Paid rows are ineligible;
- invalid emails are ineligible;
- any existing Admission Email Status prevents sending;
- current Done + Admitted rows are marked previously sent during setup without calling MailApp;
- the setup creates exactly one handler trigger when run repeatedly;
- edits in either eligibility dropdown can complete the rule;
- pasted multi-row edits send only eligible rows;
- success writes SENT and failure writes FAILED;
- repeated edits do not resend;
- test mode sends only to the entered test address and writes no Application status; and
- all existing payment, admissions, reminder, certificate, and cohort-email tests continue to pass.

## Deployment and Live Verification

Implementation will be committed and pushed in small tested phases. After the full local suite passes, clasp will deploy the source to the linked Apps Script project.

Live verification will proceed safely:

1. Send one TEST admission email to the operator's address and review the text and formatting.
2. Run setup while signed into the admissions sending account.
3. Confirm existing Done + Admitted rows are marked previously sent and receive no new email.
4. Create one controlled test student with a valid email, Not Paid, and blank Admission Email Status.
5. Set Done and Admitted in either order.
6. Confirm exactly one admissions email arrives and the row changes to SENT.
7. Edit the dropdowns again and confirm no second email is sent.

## Out of Scope

- Sending admissions emails to students already marked Paid.
- Sending admissions emails to existing Done + Admitted students during setup.
- A bulk live-send or existing-student backfill action.
- Automatically retrying FAILED or SENDING rows.
- Automatically sending when only Payment Status changes.
- Changing payment, reminder, certificate, or cohort-email behavior.

## Success Criteria

The feature is complete when setup protects all existing admitted students without sending, one authorized installable trigger sends the approved email only to future Done + Admitted + not-Paid rows, every attempt records a durable status, duplicates are prevented, test mode is safe, automated verification passes, and one live controlled send is confirmed.
