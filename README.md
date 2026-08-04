# Data School SE Automations

Automation repo for Data School workflows.

## Folder Layout

- `Source/appsscript.json` (single manifest for this project)
- `Source/1 - Payment Reminder.js`
- `Source/2 - Admissions Workbook Builder.js`
- `Source/3 - Certificate Email Portfolio Report.js`
- `Source/4 - Certificate Portfolio Submission Report.js`
- `Source/5 - Student Progress Report.js`
- `Source/6 - Cohort Welcome Follow-up Email.js`
- `Source/7 - Payment Status Automation.js`
- `Source/8 - Admissions Email Automation.js`
- `tests/` (dependency-free Node tests for payment rules and spreadsheet behavior)
- `artifacts/` (design and phased implementation records)

## Single Project Setup

This repo is now configured as one Apps Script project so all scripts appear together in one Apps Script editor.

- `.clasp.json` uses one `scriptId`
- `.clasp.json` uses `rootDir = Source`
- There is only one active clasp config file

## Script ID Note

- Each Apps Script project has its own unique `scriptId`
- If you bind the same codebase to another spreadsheet, it will get a different `scriptId`
- Same code can be pushed to multiple spreadsheets, but each bound project is a separate Apps Script project

## Safe Push Commands

```powershell
clasp.cmd status
clasp.cmd push
```

`clasp.cmd status` should show all eight numbered script files plus `appsscript.json`.

If clasp reports `Skipping push` after an intentional verified change, use `clasp.cmd push --force` only after confirming `.clasp.json` contains the intended script ID.

On Windows PowerShell, use `clasp.cmd` because the local script execution policy may block `clasp.ps1`.

## Admissions Features

- `createAdmissionsWorkbook`
  - Prompts for workbook name
  - Creates a new workbook template
  - Stores created workbook ID as default
- `updateDefaultAdmissionsWorkbook`
  - Updates the stored default workbook
  - Imports newly eligible leads

Lead import excludes:

- `Notes = Not Interested`
- Anyone in `Attendance List`
- Emails already in `Payment Status`

## Admissions Email Automation

The admissions email is sent automatically only for a future Application row that meets all of these conditions:

- `Assessment Status` is `Done`.
- `Admission Status` is `Admitted`.
- `Payment Status` is not `Paid`.
- Email is valid.
- `Admission Email Status` is blank.

Changing Payment Status alone never sends this email. The automatic handler reacts only when Assessment Status or Admission Status is edited, and either dropdown may be completed first.

### Safe setup

1. Run `Automations > Admissions Email > Send TEST Admission Email`.
2. Enter an address you control and review the subject, formatting, dates, ₦175,000 total fee, two ₦87,500 installments, bank details, venue, and phone number.
3. Confirm you are signed into `edubridgeadmissions@gmail.com`.
4. Run `Automations > Admissions Email > Set Up Automatic Admission Emails` once and approve the requested Google permissions.

Setup sends no email. It first adds `Admission Email Status` when needed and marks every current `Done + Admitted` row as `PREVIOUSLY SENT (before automation) on ...`, including students already marked Paid. It then replaces duplicate admissions handlers with exactly one authorized edit trigger. Emails are sent from the Google account that ran setup.

### Send statuses and retry

- `SENDING on ...` is written before Google is asked to send.
- `SENT on ...` confirms successful delivery to MailApp.
- `FAILED on ...: <error>` records a sending error.
- `PREVIOUSLY SENT (before automation) on ...` protects an existing admitted student.

Any nonblank status prevents another automatic attempt. To retry a failed row deliberately, clear its Admission Email Status and then edit Assessment Status or Admission Status again. Do not clear SENT or PREVIOUSLY SENT statuses unless a repeat email is genuinely intended.

## Payment Status Automation

The `Application sheet` automatically creates or updates a student in `Payment Status` when the same Application row contains all three required values:

- `Payment Status` is `Paid`
- `Amount Paid` is a positive amount
- `Date paid` contains a date or payment information

The Application row remains in place. Email is used as the duplicate-prevention key, so editing a payment later updates the existing Payment Status row instead of adding another copy.

Payment Status columns are:

- `Email`
- `Name`
- `Phone Number`
- `Amount Payable` (₦175,000)
- `1st Payment` (from Application `Amount Paid`)
- `2nd Payment` (entered manually)
- `3rd Payment` (entered manually)
- `Amount Pending`
- `Payment Type`
- `Payment Date/Information`

`Amount Pending` is ₦175,000 minus the total of all three payments, with a minimum of ₦0. `Payment Type` becomes `Full Payment` when the total reaches ₦175,000; otherwise it is `Partial Payment`.

### Existing Paid Students

Run `Automations > Payments > Sync Existing Payments` to import existing eligible Application rows. Running it again is safe: matching emails are updated, not duplicated.

### Automatic Email and Name Correction

The Application edit trigger safely corrects a row when the two identity values are clearly reversed:

- `Email` contains a non-email value such as `MMESOMA`.
- `Name` contains a valid email such as `MMESOMAKELVIN@GMAIL.COM`.

After an edit to either identity column, the automation swaps only those two cells. If the corrected row is also `Paid` and has an amount and payment date/information, its Payment Status record is created or updated immediately.

`Sync Existing Payments` applies the same correction to existing Application rows before payment validation. The completion message reports how many Email/Name pairs it corrected.

The automation does not guess when the pattern is uncertain. It leaves a row unchanged when both cells contain emails, neither contains an email, either cell is blank, or Email is already valid.

### Visible Sync Button

To add a visible button in Google Sheets:

1. Select `Insert > Drawing` and create a shape labeled `Sync Existing Payments`.
2. Save and place the drawing on the sheet.
3. Open the drawing's three-dot menu and select `Assign script`.
4. Enter `syncExistingPayments` without parentheses.

The menu action and visible button run the same safe backfill function.

### Local Tests

```powershell
node --test tests/*.test.js
```

These tests cover admissions-email eligibility and send safety, Naira amount parsing, full/partial classification, formulas, Email-first layouts, strict Email/Name correction, automatic edits, backfill, duplicate prevention, installment preservation, menus, admissions compatibility, and reminder totals.

## Payment Reminder Features

Functions in `Source/1 - Payment Reminder.js`:

- `previewPaymentReminderEmails`
- `sendTestPaymentReminderEmails`
- `sendLivePaymentReminderEmails`

Reminder rule:

- Send reminder if `Amount Payable > (1st Payment + 2nd Payment + 3rd Payment)`
- Email includes outstanding amount and Week 5 continuation notice

## Cohort Welcome / Marketing Follow-up Email Features

Functions in `Source/6 - Cohort Welcome Follow-up Email.js`:

- `previewCohortWelcomeFollowUpEmails`
- `sendTestCohortWelcomeFollowUpEmails`
- `sendLiveCohortWelcomeFollowUpEmails`

Behavior:

- Builds recipients from `Application sheet` (`Name` + `Email`)
- De-duplicates emails and skips rows where `Notes = Not Interested`
- Sends only to rows where `Cohort Welcome Email Status` is blank
- `LIVE` sends create/update a `Cohort Welcome Email Status` column on `Application sheet`
- Preview sheet is created only when you run `previewCohortWelcomeFollowUpEmails`
- `LIVE` mode sends directly to recipients (no preview sheet update)
- `TEST` mode prompts for a recipient email in a dialog box, then sends exactly one sample email (no preview sheet update)
- Includes payment details, hybrid program info, curriculum snapshot, and brochure link

### Cohort Email Status Column

- Header name: `Cohort Welcome Email Status`
- Blank cell means the row is still eligible for cohort welcome sending
- Any non-blank value means that row is skipped on preview, test, and live sends
- Values include timestamped statuses such as:
  - `LIVE sent on ...`
  - `FAILED (...) on ...: <error>`

## Spreadsheet Menu

- `Automations > Admissions > Create New Workbook`
- `Automations > Admissions > Update Default Workbook`
- `Automations > Admissions Email > Send TEST Admission Email`
- `Automations > Admissions Email > Set Up Automatic Admission Emails`
- `Automations > Email > Preview Payment Reminder Emails`
- `Automations > Email > Send TEST Payment Reminder Emails`
- `Automations > Email > Send LIVE Payment Reminder Emails`
- `Automations > Marketing > Preview Cohort Welcome Emails`
- `Automations > Marketing > Send TEST Cohort Welcome Emails`
- `Automations > Marketing > Send LIVE Cohort Welcome Emails`
- `Automations > Payments > Sync Existing Payments`
- `Certificate Reports > Consolidate Portfolio Submissions`
- `Certificate Reports > Send Submission Reports`

## Note About Script Order

The Google Apps Script editor is flat (no folder tree).  
Numbered file names are used to keep a clear visual order in the editor:

1. Payment Reminder
2. Admissions Workbook Builder
3. Certificate Email Portfolio Report
4. Certificate Portfolio Submission Report
5. Student Progress Report
6. Cohort Welcome Follow-up Email
7. Payment Status Automation
8. Admissions Email Automation
