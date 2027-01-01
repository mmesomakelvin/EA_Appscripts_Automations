# EA Apps Script Automations

Automation repository for EduBridge Academy Google Apps Script projects.

## Folder Layout

- `Source/appsscript.json` (Data School project manifest)
- `Source/1 - Payment Reminder.js`
- `Source/2 - Admissions Workbook Builder.js`
- `Source/3 - Certificate Email Portfolio Report.js`
- `Source/4 - Certificate Portfolio Submission Report.js`
- `Source/5 - Student Progress Report.js`
- `Source/6 - Cohort Welcome Follow-up Email.js`
- `Source/7 - Payment Status Automation.js`
- `Source/8 - Admissions Email Automation.js`
- `Source/9 - Sept 5 Reminder Campaign.js`
- `projects/project-finance-automations/.clasp.json` (Project Finance deployment target)
- `projects/project-finance-automations/Source/Code.js` (Project Finance cohort automation)
- `projects/project-finance-automations/Source/appsscript.json` (Project Finance manifest)
- `projects/july-26-ap-certificate/.clasp.json` (July 26 AP Certificate deployment target)
- `projects/july-26-ap-certificate/Source/Code.js` (feedback PDF matching automation)
- `projects/july-26-ap-certificate/Source/appsscript.json` (July 26 AP Certificate manifest)
- `projects/facilitator-emails/Source/` (facilitator New Year greetings)
- `tests/` (dependency-free Node tests for payment rules and spreadsheet behavior)
- `artifacts/` (design and phased implementation records)
- `docs/superpowers/` (approved designs and implementation plans)

## Multiple Apps Script Projects

Each Google Apps Script project has its own clasp configuration. Always run clasp from the correct directory.

- The repository-root `.clasp.json` deploys the Data School files in `Source/`.
- `projects/project-finance-automations/.clasp.json` deploys only Project Finance files in `projects/project-finance-automations/Source/`.
- `projects/july-26-ap-certificate/.clasp.json` deploys only the July 26 AP Certificate files in `projects/july-26-ap-certificate/Source/`.
- `projects/facilitator-emails/.clasp.json` targets the facilitator spreadsheet.
- Never copy one project's script ID into another project's `.clasp.json`.

## Keep Apps Script IDs local

Git ignores `.clasp.json`, named `.clasp.*.json` configurations and `.clasprc.json`
at every level. Keep actual script IDs in local configurations. Use
`<LOCAL_SCRIPT_ID>` in documentation and examples. Git ignore rules match file
names, so an ID pasted into a tracked file will still appear in Git.

On a new laptop, open the target spreadsheet, go to **Extensions → Apps Script →
Project Settings**, and copy its Script ID. Create `.clasp.json` in the corresponding
project folder and replace the placeholder locally.

```json
{"scriptId":"<LOCAL_SCRIPT_ID>","rootDir":"Source"}
```

Check that the file exists in the current project before running clasp. If it is
missing, clasp can use a parent folder's configuration. Run `git check-ignore .clasp.json`
in that project to confirm Git excludes it.

## Facilitator New Year emails

### Preview and test the 2027 greeting

1. Open the facilitator spreadsheet with the account you want to send from. Reload the sheet.
2. Choose **Facilitator Emails → Preview New Year greeting**. Review the artwork,
   recipient count and any skipped rows. The script reads **Facilitators** and
   **Email** from row 1 of **Sheet1**.
3. Choose **Facilitator Emails → Send test to myself**. Approve the requested
   Google permissions on first use. Only your signed-in account receives the test.
4. Look for **[TEST] Happy New Year from EduBridge Academy!** in your inbox.
   The preview and test use the first ready facilitator's name, or **Dear Facilitator,**
   if the list is empty. Check that the greeting appears above the centered artwork
   and that the full image fits your phone.
   The email embeds the PNG directly. Plain-text readers get the message in
   `newYearGreeting_`. The test leaves the live delivery log untouched.

### Send to facilitators

Choose **Facilitator Emails → Refresh New Year report** to create or update the
**New Year Report** tab without sending mail. Check the names, addresses and
source row numbers against **Sheet1**. Make corrections in **Sheet1**, then refresh.

Choose **Facilitator Emails → Send New Year greetings**. Check the sending account
and count. Type the exact confirmation shown, such as `SEND 35` for 35 ready
addresses, to send one email per address. Each greeting uses the full name from
the **Facilitators** column, for example **Dear Ada Okafor,**. Cancel to exit without sending.

The report updates automatically during live sending. Leave the report in its
original order until the run finishes. Refreshing it rebuilds the current list
from Sheet1 and the script's saved history for the Lagos calendar year.

| Status | Meaning |
| --- | --- |
| Ready | Eligible for the next confirmed send. |
| Sent | Google accepted the message for sending. The timestamp uses Lagos time. Older sends may lack a timestamp. |
| Skipped | The row has a missing name, invalid email or duplicate address. |
| Check delivery | The outcome is uncertain. Check the sending account's Sent folder before retrying this address. |

Repeat runs skip sent and pending addresses. The script uses Script Properties
for duplicate protection. Editing the report cannot reset delivery history.
The 2027 artwork has a year check to prevent reuse in later years.

### Deploy from a fresh checkout

From the repository root, run the following after creating the facilitator project's
local clasp configuration. Supply the original PNG path on your computer.

```powershell
cd projects/facilitator-emails
node embed-artwork.js "$env:USERPROFILE\Downloads\Thank You Instagram Post.png"
clasp.cmd -P . status
```

Verify that clasp lists `Source/Code.js`, `Source/appsscript.json` and
`Source/Artwork.js`. The generated artwork file is ignored by Git. Run
`clasp.cmd -P . push` to save all three files to Apps Script. Reload the sheet
and use the preview and test steps above.

## Safe Data School Push Commands

```powershell
clasp.cmd status
clasp.cmd push
```

`clasp.cmd status` should show all nine numbered script files plus `appsscript.json`.

If clasp reports `Skipping push` after an intentional verified change, use `clasp.cmd push --force` only after confirming `.clasp.json` contains the intended script ID.

On Windows PowerShell, use `clasp.cmd` because the local script execution policy may block `clasp.ps1`.

## Project Finance Cohort Automation

### Deployment target

- Apps Script project: `Project Finance Automations`
- Local project: `projects/project-finance-automations`

From the Project Finance directory, verify the target before every push:

```powershell
cd projects/project-finance-automations
clasp.cmd status
clasp.cmd push
```

The status command must list only `Source/Code.js` and `Source/appsscript.json`.

### Spreadsheet controls

Reload the Project Finance spreadsheet after deployment. The **Project Finance** menu provides:

- **Set Up Cohort Sheets**: renames `Paid` to `Cohort 1` and creates `Cohort 2`. It is safe to run again.
- **Refresh Cohort 2**: completely rebuilds `Cohort 2` from the latest `Form Responses 1` data.

Refresh copies only these source columns:

1. First `Email Address` (source column B)
2. `Full Name` (source column C)
3. Second `Email Address` (source column D)
4. `Phone Number` (source column E)

It excludes red-shaded responses, people whose first or second normalized email appears in `Cohort 1` column B, duplicate applicants, and rows without either email. Yellow, blue and uncoloured rows remain eligible. Source colours are not copied.

Each refresh reports the number imported and the number excluded as red, paid, duplicate or missing-email records. It does not edit `Form Responses 1` or `Cohort 1`.

### Optional visible buttons

To add a visible Google Sheets button:

1. Select `Insert > Drawing` and create a labelled shape.
2. Save and position it in the spreadsheet.
3. Open its three-dot menu and choose `Assign script`.
4. Assign `setupProjectFinanceCohorts` for setup or `refreshProjectFinanceCohort2` for refresh, without parentheses.

### Manual test checklist

1. Run **Set Up Cohort Sheets** and confirm `Paid` becomes `Cohort 1` and `Cohort 2` appears.
2. Run **Refresh Cohort 2** and reconcile the displayed counts.
3. Confirm red-shaded and paid people are absent.
4. Confirm eligible yellow, blue and uncoloured people are present.
5. Confirm Cohort 2 contains only the four approved columns and no copied source colours.
6. Run both commands again and confirm no duplicate tabs or applicants appear.

## July 26 AP Certificate Feedback Matching

### Deployment target

- Spreadsheet: `JULY 26 AP CERTIFICATE LIST`
- Spreadsheet ID: `1QWSECQeRX3UriDMVue51XBbs4I_nIcU4olnheEReXug`
- Feedback PDF folder ID: `1zVhqM7vpqu5upmbhunnRWtCcc3AnFPua`
- Local project: `projects/july-26-ap-certificate`

Run clasp only from the July 26 project directory:

```powershell
cd projects/july-26-ap-certificate
clasp.cmd status
clasp.cmd push
```

`clasp.cmd status` must list only `Source/Code.js` and `Source/appsscript.json`.

### Safe matching workflow

Reload the spreadsheet after deployment. The **July 26 Certificates** menu contains:

1. **Preview Feedback PDF Matches**
   - Scans PDF files in the configured Drive folder.
   - Matches filenames to names across `Finance` and `Management Consulting`.
   - Ignores filename text such as `Candidate Review`, accepts unique missing-middle-name matches, and tolerates a small spelling/transposition difference.
   - Requires a strong unique match in both directions; close competing names remain `Not Sure`.
   - Rebuilds `Feedback PDF Match Review` without changing either participant tab.
   - Includes every PDF filename and URL, including unused PDFs.

2. **Apply Confirmed Feedback Links**
   - Applies the current review tab without rebuilding it, preserving manual review work.
   - Writes automatic `Matched` PDF URLs and reviewer-confirmed `Manual Match` PDF URLs into blank `Feedback` cells.
   - Writes `Not Sure` for unresolved participant rows and ignores surplus PDF-only rows.
   - Never overwrites a nonblank Feedback value.

3. **Build Certificate Send Test Sheet**
   - Rebuilds `Certificate Send Test` from real `Finance` rows.
   - Uses the `Completion` and `Proficiency` YES/NO columns to select one attendance-only case, one proficiency-only case, and one case with both certificates.
   - Uses an existing confirmed Feedback link or safely matches the participant's Feedback PDF during the build, so the Finance Feedback column does not have to be populated first.
   - Replaces only the recipient email for safe testing: attendance-only uses `victoriaobiokwu1@gmail.com`, proficiency-only uses `mmesomakelvin@gmail.com`, and both certificates uses `ogehuzezi@gmail.com`.
   - Sends no email.

Review meanings:

- `Matched`: one participant and one PDF share the same normalized name.
- `Manual Match`: a reviewer confirmed the single PDF URL on that participant row.
- `Preserved`: the participant already had a Feedback value, so it was not changed.
- `Not Sure`: the match is missing, duplicated, partial, or ambiguous and requires manual review.

The matching phase contains no email-sending function and requests no Gmail permissions.

### Manual verification

1. Run **Preview Feedback PDF Matches** first and approve Drive/Sheets access.
2. Inspect all `Not Sure` rows and every PDF URL in `Feedback PDF Match Review`.
3. Correct filenames or participant names when a match is obvious, then preview again.
4. For a manually confirmed participant row, place exactly one link in `PDF URL` and change `Match Status` to `Manual Match`.
5. Run **Apply Confirmed Feedback Links** only after the review looks correct. It preserves the review sheet and ignores surplus PDF-only rows.
6. Run **Build Certificate Send Test Sheet** and confirm every selected row contains Feedback plus its intended certificate combination.
7. To reconsider a row that already contains `Not Sure`, clear that Feedback cell and run preview/apply again.
8. Run preview a second time to confirm existing URLs are reported as `Preserved`.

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

## September 5 Unpaid-Student Reminder Campaign

### Audience and safety limits

The campaign may send only to Application-sheet students with a valid email who are `Done`, `Admitted`, and `Not Paid`, and whose Admission Email Status begins with `SENT` or `PREVIOUSLY SENT`. A blank, `Pending Response`, or `Confirmed` Sept 5 Availability remains eligible.

Do not use this campaign for students who are `Paid`, `Partial`, `Not Attending`, missing a payment status, missing an admission-email record, invalid-email, or otherwise ineligible. The scheduler reserves 10 Gmail recipients for admissions and other operations. It sends in stable Application-row order only when the remaining daily quota can safely support the batch.

Google time-driven triggers are approximate. Intended 9:00 a.m. and noon sends can run during approximately 9:00-10:00 a.m. and 12:00-1:00 p.m. Africa/Lagos windows. The final September 5 email is allowed only from 9:00 a.m. until before the 10:00 a.m. program start. No campaign activation or send is allowed at or after 10:00 a.m. Africa/Lagos on September 5, 2026.

### Operator runbook (approval-gated)

The campaign is implemented but is not live until the following operator checks are completed. Do not substitute a live student address for the controlled TEST inbox.

1. Refresh the spreadsheet and run `Automations > Sept 5 Reminder Campaign > Preview All 9 Campaign Emails`. Review all nine subjects and both rendered bodies; preview sends nothing.
2. Run `Send TEST 9-Email Campaign`, enter a controlled inbox, and confirm exactly nine TEST messages arrive there. Verify the receipt sentence, fee options, Zenith account details, YES/NO instructions, contact number, and each message's distinct sales angle. TEST changes no student row or LIVE log.
3. While signed in as `edubridgeadmissions@gmail.com`, run `Set Up Sept 5 Campaign — No Emails`. It is non-sending. Inspect the two Application columns, three-value availability dropdown, Preview sheet, Campaign Log, paused state, and exactly one hourly plus one edit trigger.
4. Record and keep replies current in `Sept 5 Availability` through the September 5 cohort date. Use `Pending Response`, `Confirmed`, or `Not Attending`; a `Not Attending` row must visibly become STOPPED and receive no future campaign email.
5. Before any LIVE action, check the displayed eligible-recipient count and the remaining Gmail quota. Capacity must cover the intended recipient batch while preserving the 10-recipient reserve.
6. Use `Activate LIVE Sept 5 Campaign` only after an authorized operator explicitly reviews and confirms the actual eligible count, due-message subject, and immediate recipient list. Never activate after the September 5 10:00 a.m. Africa/Lagos cutoff.
7. Use `Pause Sept 5 Campaign` for an emergency stop. It preserves campaign history and blocks hourly and manual sending.
8. Use `Run Due Reminders Now` only for safe recovery of a currently due message. It uses the same schedule, eligibility, quota, lock, and duplicate protections as the hourly trigger; it is not a bypass or a resend command.
9. Never clear `SENDING`, `SENT`, or `FAILED` Sept 5 Campaign Log keys without first reviewing delivery history. Those keys prevent duplicate mail; `SENDING` can mean delivery outcome is uncertain and `FAILED` requires deliberate operator review.

After an approved LIVE activation, verify that each eligible recipient has exactly one `SENT` log key for Email 1. Use controlled Paid and Not Attending rows to verify stop behavior before future due messages. Record the preview, TEST, setup, activation approval, recipient count, Email 1, and stop-rule evidence before declaring the campaign complete.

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
