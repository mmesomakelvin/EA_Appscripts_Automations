# Data School SE Automations

Automation repository for Data School operations.

## Structure

- `Source/Admissions Automations`
  - Admissions workbook creation and update logic.
  - Menu and button wiring for admissions and email actions.
  - Contains its own `appsscript.json` manifest.
- `Source/Admissions Automations/PaymentReminderEmail.js`
  - Dedicated payment reminder email script (preview, test send, live send).
- `Source/certificate scripts`
  - Certificate and portfolio reporting scripts.
  - Contains its own `appsscript.json` manifest.
- `Source/appsscript.json`, `Source/Result.js`
  - Legacy root-level script files retained in repo.

## Clasp Configuration

Current `.clasp.json` points to Admissions:

- `scriptId`: `1M4hcDKnMg2VFUtcRWPuwn2iY3rWsDpZ6AgMM7iq72BsLuMzV_NCxl4Fm`
- `rootDir`: `Source\\Admissions Automations`

If you need to push certificate scripts, switch `rootDir` back to:

- `Source\\certificate scripts`

## Admissions Features

### Workbook creation and update

- `createAdmissionsWorkbook`
  - Prompts for workbook name before creating a new file.
  - Creates required tabs.
  - Stores the created workbook ID as default in Script Properties.
  - Imports eligible leads from source `Application sheet`.
- `updateDefaultAdmissionsWorkbook`
  - Opens the stored default workbook.
  - Re-applies latest structure updates.
  - Appends newly eligible leads.

### Lead import filtering (Application sheet)

Rows are imported only when all checks pass:

- `Notes` is not `Not Interested`
- Person is not found in `Attendance List` (by email or name)
- Email is not present in `Payment sheet`

Imported columns:

- `Name`
- `Email`
- `Phone Number`

## Payment Reminder Email Automation

Payment reminder functions are separated into:

- `Source/Admissions Automations/PaymentReminderEmail.js`

Payment reminder logic reads `Payment sheet` and checks:

- `Payable`
- `1st Installment`
- `2nd Installment`

Reminder condition:

- If `Payable > (1st Installment + 2nd Installment)`, student is flagged.
- Outstanding amount is calculated as:
  - `Outstanding = Payable - (1st Installment + 2nd Installment)`

Email behavior:

- Personalized greeting by student name.
- Includes total payable, total paid, and outstanding amount.
- Includes week-5 continuation notice for outstanding balances.

### Email run modes

- `previewPaymentReminderEmails`
  - Creates/updates `Email Preview` sheet with generated subject/body.
  - Does not send email.
- `sendTestPaymentReminderEmails`
  - Sends all generated reminders to a test recipient only.
  - Uses active user email where available, otherwise prompts.
  - Marks send status in `Email Preview`.
- `sendLivePaymentReminderEmails`
  - Sends real reminders to each student email.
  - Requires confirmation prompt.
  - Marks send status in `Email Preview`.

## Spreadsheet Menu

On spreadsheet open, menu is:

- `Automations > Admissions > Create New Workbook`
- `Automations > Admissions > Update Default Workbook`
- `Automations > Email > Preview Payment Reminder Emails`
- `Automations > Email > Send TEST Payment Reminder Emails`
- `Automations > Email > Send LIVE Payment Reminder Emails`

Button assignments:

- Create button -> `buttonCreateAdmissionsWorkbook`
- Update button -> `buttonUpdateDefaultAdmissionsWorkbook`
- Email button -> `buttonSendAdmissionsEmails` (safe preview mode)

## End-to-End Testing

### 1) Push latest admissions code

```powershell
clasp push --force
```

### 2) Build a new admissions workbook

1. Open source workbook.
2. Run `createAdmissionsWorkbook`.
3. Enter a workbook name in prompt.
4. Confirm a new workbook is created with all required tabs.

### 3) Validate import rules

1. In source `Application sheet`, include mixed records.
2. Add at least one `Not Interested` in `Notes`.
3. Add at least one matching attendee in `Attendance List`.
4. Add at least one matching email in `Payment sheet`.
5. Run `updateDefaultAdmissionsWorkbook`.
6. Confirm excluded records are not imported.

### 4) Validate email preview

1. In target `Payment sheet`, keep some rows where paid total is less than payable.
2. Run `previewPaymentReminderEmails`.
3. Confirm `Email Preview` sheet contains:
   - student details
   - outstanding amount
   - generated subject/body
   - status `Not Sent`

### 5) Validate test email mode

1. Run `sendTestPaymentReminderEmails`.
2. Confirm prompt and recipient behavior.
3. Confirm emails arrive in test inbox only.
4. Confirm `Email Preview` status updates to `TEST sent ...`.

### 6) Validate live email mode

1. Run `sendLivePaymentReminderEmails`.
2. Confirm YES/NO prompt appears.
3. After YES, confirm recipient inbox delivery.
4. Confirm `Email Preview` status updates to `LIVE sent ...`.

## Git Workflow

Recommended sequence:

1. `git status`
2. `git add -A`
3. `git commit -m "your message"`
4. `git push origin main`
