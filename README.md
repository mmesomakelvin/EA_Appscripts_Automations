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
clasp status
clasp push --force
```

`clasp status` should show all six numbered script files plus `appsscript.json`.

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
- Emails already in `Payment sheet`

## Payment Reminder Features

Functions in `Source/1 - Payment Reminder.js`:

- `previewPaymentReminderEmails`
- `sendTestPaymentReminderEmails`
- `sendLivePaymentReminderEmails`

Reminder rule:

- Send reminder if `Payable > (1st Installment + 2nd Installment)`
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
- `Automations > Email > Preview Payment Reminder Emails`
- `Automations > Email > Send TEST Payment Reminder Emails`
- `Automations > Email > Send LIVE Payment Reminder Emails`
- `Automations > Marketing > Preview Cohort Welcome Emails`
- `Automations > Marketing > Send TEST Cohort Welcome Emails`
- `Automations > Marketing > Send LIVE Cohort Welcome Emails`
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
