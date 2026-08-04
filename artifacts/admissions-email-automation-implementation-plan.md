# Admissions Email Automation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Automatically send the approved admissions email exactly once to future students whose Application row becomes `Done` and `Admitted`, provided they are not marked `Paid`, while protecting every existing admitted student from a repeat email.

**Architecture:** Add a focused admissions-email module with pure eligibility and content helpers, one idempotent setup command, a separately authorized installable edit-trigger handler, and a safe test-send command. The existing simple `onEdit(e)` remains responsible for payment synchronization; the new installable handler responds only to Assessment Status and Admission Status edits and records durable send state in `Admission Email Status`.

**Tech Stack:** Google Apps Script V8 JavaScript, Google Sheets `SpreadsheetApp`, `MailApp`, `ScriptApp`, `LockService`, Node.js built-in test runner (`node:test`), Node `vm` Apps Script loader, clasp CLI, Git/GitHub.

## Global Constraints

- The Application worksheet name is exactly `Application sheet`.
- A future row is eligible only when Assessment Status is `Done`, Admission Status is `Admitted`, Payment Status is not `Paid`, Email is valid, and Admission Email Status is blank.
- Status comparisons ignore capitalization and surrounding spaces.
- Setup sends no email and protects every current `Done + Admitted` row, regardless of Payment Status, with `PREVIOUSLY SENT (before automation) on <timestamp>`.
- Setup must preserve every existing nonblank Admission Email Status.
- Setup must leave exactly one installable edit trigger for `admissionEmailOnEdit` after any number of repeated runs.
- The trigger is installed by the Google account that should send admissions messages.
- Automatic sending reacts only to edits intersecting Assessment Status or Admission Status; Payment Status edits alone do not send.
- Single-row edits and pasted multi-row edits are supported.
- Before MailApp is called, write `SENDING on <timestamp>`; after success write `SENT on <timestamp>`; after an exception write `FAILED on <timestamp>: <error>`.
- Any nonblank Admission Email Status blocks another automatic attempt.
- Use a document lock and re-read each candidate row while locked.
- Test mode sends exactly one clearly labelled message to the entered address and never changes Application data.
- Do not add a bulk live-send or existing-student backfill command.
- Do not change the payment, payment-reminder, cohort welcome, certificate, or progress-report behavior.
- No new npm dependency.
- Every implementation task ends with focused tests, a commit, and a push to the current PR branch.
- Run `clasp.cmd push --force` only after the complete test and syntax suites pass.

---

## File Map

| File | Responsibility |
| --- | --- |
| `Source/8 - Admissions Email Automation.js` | Configuration, eligibility, approved plain-text/HTML content, setup, installable trigger, send-state transitions, test send, locking, and operator messages |
| `Source/2 - Admissions Workbook Builder.js` | Add the two Admissions Email menu controls and include Admission Email Status in new Application templates |
| `tests/admissions-email-automation.test.js` | Pure rules, approved content, setup protection, trigger idempotency, edit routing, send outcomes, duplicate blocking, and test-mode behavior |
| `tests/payment-status-trigger.test.js` | Regression proof that the existing simple payment `onEdit(e)` remains present and independent |
| `tests/admissions-compatibility.test.js` | Regression proof that Application templates preserve the new status column and existing extra columns |
| `README.md` | Operator setup, test, retry, status, and live-verification instructions |
| `artifacts/admissions-email-automation-design.md` | Approved behavior and final implementation evidence |
| `artifacts/admissions-email-automation-implementation-plan.md` | Test-first execution checklist |

## Public and Internal Interfaces

The new module must expose these Apps Script entry points:

```js
function sendTestAdmissionEmail()
function setupAutomaticAdmissionEmails()
function admissionEmailOnEdit(e)
```

Its tested internal interfaces are:

```js
function admissionEmailNormalize_(value): string
function admissionEmailLooksLikeEmail_(value): boolean
function admissionEmailEscapeHtml_(value): string
function admissionEmailFormatTimestamp_(date): string
function admissionEmailErrorMessage_(error): string
function admissionEmailResolveColumns_(headers, requireStatus): AdmissionEmailColumns
function admissionEmailIsEligibleRow_(row, columns): boolean
function admissionEmailBuildContent_(): { subject: string, body: string, htmlBody: string }
function admissionEmailEnsureStatusColumn_(sheet): number
function admissionEmailMarkExistingRows_(sheet, statusColumn, timestamp): number
function admissionEmailReplaceHandlerTriggers_(workbook): number
function admissionEmailRangeIntersectsColumns_(range, columnNumbers): boolean
function admissionEmailHandleEdit_(e): { sent: number, failed: number, skipped: number } | null
function admissionEmailProcessRow_(sheet, rowNumber, columns): 'sent' | 'failed' | 'skipped'
function admissionEmailRunWithDocumentLock_(callback): any
```

`AdmissionEmailColumns` contains zero-based indexes:

```js
{
  email: number,
  assessmentStatus: number,
  admissionStatus: number,
  paymentStatus: number,
  admissionEmailStatus: number
}
```

## Phase Reporting Contract

After every task, report:

1. what changed;
2. what it means in plain language;
3. the exact test command and observed result;
4. how the user can test that phase in Google Sheets when deployed; and
5. the Git commit SHA and push status.

---

### Task 1: Eligibility Rules and Approved Email Content

**Files:**
- Create: `Source/8 - Admissions Email Automation.js`
- Create: `tests/admissions-email-automation.test.js`

**Interfaces:**
- Produces: `ADMISSION_EMAIL_CONFIG`
- Produces: `admissionEmailNormalize_(value): string`
- Produces: `admissionEmailLooksLikeEmail_(value): boolean`
- Produces: `admissionEmailEscapeHtml_(value): string`
- Produces: `admissionEmailFormatTimestamp_(date): string`
- Produces: `admissionEmailErrorMessage_(error): string`
- Produces: `admissionEmailResolveColumns_(headers, requireStatus): AdmissionEmailColumns`
- Produces: `admissionEmailIsEligibleRow_(row, columns): boolean`
- Produces: `admissionEmailBuildContent_(): { subject, body, htmlBody }`

- [ ] **Step 1: Write failing eligibility tests**

Create `tests/admissions-email-automation.test.js`, load the new source through `tests/apps-script-loader.js`, and export the pure helpers. Use this shared header and row shape:

```js
const headers = [
  'Email',
  'Name',
  'Phone Number',
  'Assessment Status',
  'Admission Status',
  'Payment Status',
  'Notes',
  'Amount Paid',
  'Date paid',
  'Admission Email Status',
];

function applicationRow({
  email = 'student@example.com',
  assessment = 'Done',
  admission = 'Admitted',
  payment = 'Not Paid',
  admissionEmailStatus = '',
} = {}) {
  return [
    email, 'Student', '08012345678', assessment, admission, payment,
    '', '', '', admissionEmailStatus,
  ];
}
```

Assert the complete rule table:

```js
test('only a future Done, Admitted, not-Paid row with a valid email and blank status is eligible', () => {
  const columns = api.admissionEmailResolveColumns_(headers, true);
  assert.equal(api.admissionEmailIsEligibleRow_(applicationRow(), columns), true);
  assert.equal(api.admissionEmailIsEligibleRow_(applicationRow({ assessment: 'Pending' }), columns), false);
  assert.equal(api.admissionEmailIsEligibleRow_(applicationRow({ admission: 'Not Admitted' }), columns), false);
  assert.equal(api.admissionEmailIsEligibleRow_(applicationRow({ payment: 'Paid' }), columns), false);
  assert.equal(api.admissionEmailIsEligibleRow_(applicationRow({ email: 'Student Name' }), columns), false);
  assert.equal(api.admissionEmailIsEligibleRow_(applicationRow({ admissionEmailStatus: 'SENT on 2026-08-04' }), columns), false);
  assert.equal(api.admissionEmailIsEligibleRow_(applicationRow({ assessment: ' done ', admission: ' admitted ', payment: ' not paid ' }), columns), true);
});
```

Add assertions that missing Email, Assessment Status, Admission Status, or Payment Status headers throw an error naming every missing header. When `requireStatus` is true, a missing Admission Email Status must also throw.

- [ ] **Step 2: Write failing content tests**

Assert that `admissionEmailBuildContent_()` returns:

```js
assert.equal(content.subject, 'Admission to EduBridge Academy Data School');
assert.match(content.body, /Dear Aspiring Data Professional,/);
assert.match(content.body, /Saturday, September 5, 2026/);
assert.match(content.body, /₦175,000/);
assert.match(content.body, /initial payment of ₦87,500/);
assert.match(content.body, /remaining ₦87,500/);
assert.match(content.body, /Zenith Bank/);
assert.match(content.body, /1310251311/);
assert.match(content.body, /University of Lagos Staff School, Yaba/);
assert.match(content.body, /09034569802/);
assert.match(content.htmlBody, /<h3>1\. About EduBridge Academy Data School<\/h3>/);
assert.match(content.htmlBody, /<strong>₦175,000<\/strong>/);
```

Assert that neither body contains the incorrect claim that the 50% installment is ₦175,000.

- [ ] **Step 3: Run the new test and verify the RED state**

Run:

```powershell
node --test tests/admissions-email-automation.test.js
```

Expected: FAIL because `Source/8 - Admissions Email Automation.js` and its helpers do not exist.

- [ ] **Step 4: Implement constants, normalization, header resolution, and eligibility**

Create `Source/8 - Admissions Email Automation.js` with these exact configuration values:

```js
const ADMISSION_EMAIL_SHEET_NAME = 'Application sheet';
const ADMISSION_EMAIL_STATUS_HEADER = 'Admission Email Status';
const ADMISSION_EMAIL_TRIGGER_HANDLER = 'admissionEmailOnEdit';

const ADMISSION_EMAIL_CONFIG = {
  subject: 'Admission to EduBridge Academy Data School',
  programName: 'EduBridge Academy Data Analysis Program',
  startDate: 'Saturday, September 5, 2026',
  saturdayTime: '10:00 a.m. to 6:00 p.m.',
  sundayTime: '12:00 noon to 6:00 p.m.',
  totalFee: '₦175,000',
  installment: '₦87,500',
  bankName: 'Zenith Bank',
  accountNumber: '1310251311',
  accountName: 'EduBridge Academy International Limited',
  venue: 'University of Lagos Staff School, Yaba',
  phone: '09034569802',
};
```

Implement normalization as `String(value || '').trim().toLowerCase()`. Use the repository's strict email shape:

```js
function admissionEmailLooksLikeEmail_(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}
```

Resolve columns by normalized exact header names. Accumulate missing names and throw:

```js
throw new Error(`Application sheet is missing required column(s): ${missing.join(', ')}.`);
```

Eligibility must be implemented exactly as:

```js
function admissionEmailIsEligibleRow_(row, columns) {
  return (
    admissionEmailLooksLikeEmail_(row[columns.email]) &&
    admissionEmailNormalize_(row[columns.assessmentStatus]) === 'done' &&
    admissionEmailNormalize_(row[columns.admissionStatus]) === 'admitted' &&
    admissionEmailNormalize_(row[columns.paymentStatus]) !== 'paid' &&
    String(row[columns.admissionEmailStatus] || '').trim() === ''
  );
}
```

Define the three shared utility helpers explicitly:

```js
function admissionEmailEscapeHtml_(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function admissionEmailFormatTimestamp_(date) {
  const timeZone = Session.getScriptTimeZone() || 'Africa/Lagos';
  return Utilities.formatDate(date, timeZone, 'yyyy-MM-dd HH:mm:ss');
}

function admissionEmailErrorMessage_(error) {
  return error && error.message ? String(error.message) : String(error || 'Unknown error');
}
```

- [ ] **Step 5: Implement the approved text and HTML builders**

Build the complete message from `ADMISSION_EMAIL_CONFIG`. Both versions must contain the approved sections in this order:

1. generic greeting and congratulations;
2. About EduBridge Academy Data School;
3. Requisite learning materials;
4. Payment details with ₦175,000 total and two ₦87,500 installments;
5. Timetable notice;
6. University of Lagos Staff School address;
7. clarification phone number; and
8. EduBridge Academy Team sign-off.

Use headings and `<ul>` lists in HTML, escape every interpolated configuration value with `admissionEmailEscapeHtml_`, and return `{ subject, body, htmlBody }`.

- [ ] **Step 6: Run focused tests and verify GREEN**

Run:

```powershell
node --test tests/admissions-email-automation.test.js
node --check "Source/8 - Admissions Email Automation.js"
```

Expected: all Task 1 tests pass and syntax exits 0.

- [ ] **Step 7: Commit and push Task 1**

```powershell
git add "Source/8 - Admissions Email Automation.js" tests/admissions-email-automation.test.js
git commit -m "Add admissions email rules and content"
git push
```

Layman checkpoint: the program can now decide who qualifies and construct the correct email, but it cannot send anything yet.

---

### Task 2: Safe One-Time Setup and Existing-Student Protection

**Files:**
- Modify: `Source/8 - Admissions Email Automation.js`
- Modify: `tests/admissions-email-automation.test.js`

**Interfaces:**
- Consumes: `admissionEmailResolveColumns_(headers, requireStatus)`
- Produces: `admissionEmailEnsureStatusColumn_(sheet): number`
- Produces: `admissionEmailMarkExistingRows_(sheet, statusColumn, timestamp): number`
- Produces: `admissionEmailReplaceHandlerTriggers_(workbook): number`
- Produces: `setupAutomaticAdmissionEmails(): { protected: number, triggersInstalled: number }`

- [ ] **Step 1: Add failing status-column and protection tests**

Using `FakeSheet` and `FakeWorkbook`, create rows for:

- Done + Admitted + Not Paid + blank status;
- Done + Admitted + Paid + blank status;
- Done + Admitted + existing `SENT` status;
- Done + not-Admitted + blank status; and
- not-Done + Admitted + blank status.

Call `admissionEmailEnsureStatusColumn_` and `admissionEmailMarkExistingRows_` with the fixed timestamp `2026-08-04 10:30:00`. Assert:

```js
assert.equal(protectedCount, 2);
assert.equal(sheet.readCell_(2, statusColumn), 'PREVIOUSLY SENT (before automation) on 2026-08-04 10:30:00');
assert.equal(sheet.readCell_(3, statusColumn), 'PREVIOUSLY SENT (before automation) on 2026-08-04 10:30:00');
assert.equal(sheet.readCell_(4, statusColumn), 'SENT on earlier date');
assert.equal(sheet.readCell_(5, statusColumn), '');
assert.equal(sheet.readCell_(6, statusColumn), '');
```

Assert a missing status header is appended once, styled through the available range methods, and repeated calls return the same column number without adding another header.

- [ ] **Step 2: Add failing idempotent-trigger setup tests**

Provide a ScriptApp fake with two existing `admissionEmailOnEdit` triggers and one unrelated trigger. Its `newTrigger` builder must record `.forSpreadsheet(workbook).onEdit().create()`.

Call `setupAutomaticAdmissionEmails()` twice and assert after each call:

- MailApp was never called;
- the unrelated trigger remains;
- exactly one `admissionEmailOnEdit` trigger remains;
- the first run protects all current Done + Admitted rows;
- the second run protects zero rows because statuses are nonblank; and
- the returned `triggersInstalled` value is `1`.

- [ ] **Step 3: Run the setup tests and verify the RED state**

Run:

```powershell
node --test --test-name-pattern="status column|protects|setup|trigger" tests/admissions-email-automation.test.js
```

Expected: FAIL because setup, status-column, and ScriptApp trigger functions do not exist.

- [ ] **Step 4: Implement status-column creation and existing-row protection**

`admissionEmailEnsureStatusColumn_(sheet)` must search normalized headers and return the existing one-based column number. If absent, append `Admission Email Status`, apply the existing green header styling, set width to 310, and return the appended column number.

`admissionEmailMarkExistingRows_` must:

1. resolve Email, Assessment Status, Admission Status, Payment Status, and status columns;
2. read every data row once;
3. ignore Payment Status and email validity for this protection operation;
4. mark only rows whose Assessment is Done, Admission is Admitted, and status is blank;
5. write `PREVIOUSLY SENT (before automation) on ${timestamp}`; and
6. return the number of newly protected rows.

- [ ] **Step 5: Implement trigger replacement and non-sending setup**

Implement trigger replacement exactly around the named handler:

```js
function admissionEmailReplaceHandlerTriggers_(workbook) {
  ScriptApp.getProjectTriggers().forEach((trigger) => {
    if (trigger.getHandlerFunction() === ADMISSION_EMAIL_TRIGGER_HANDLER) {
      ScriptApp.deleteTrigger(trigger);
    }
  });
  ScriptApp.newTrigger(ADMISSION_EMAIL_TRIGGER_HANDLER)
    .forSpreadsheet(workbook)
    .onEdit()
    .create();
  return 1;
}
```

`setupAutomaticAdmissionEmails()` must get the active workbook, locate `Application sheet`, ensure the status column, protect existing rows first, and only then replace the trigger. It must never reference or call `MailApp`. Return:

```js
{ protected: protectedCount, triggersInstalled: 1 }
```

Show an operator toast containing both values and the reminder that automatic emails are sent by the account that ran setup.

- [ ] **Step 6: Run focused tests and verify GREEN**

Run:

```powershell
node --test --test-name-pattern="status column|protects|setup|trigger" tests/admissions-email-automation.test.js
node --check "Source/8 - Admissions Email Automation.js"
```

Expected: all Task 2 tests pass, setup makes zero MailApp calls, and syntax exits 0.

- [ ] **Step 7: Commit and push Task 2**

```powershell
git add "Source/8 - Admissions Email Automation.js" tests/admissions-email-automation.test.js
git commit -m "Add safe admissions email setup"
git push
```

Layman checkpoint: the setup command can now protect old students and install one automatic trigger, but the handler still does not send live mail.

---

### Task 3: Installable Edit Handler and Exactly-Once Delivery

**Files:**
- Modify: `Source/8 - Admissions Email Automation.js`
- Modify: `tests/admissions-email-automation.test.js`
- Modify: `tests/payment-status-trigger.test.js`

**Interfaces:**
- Consumes: eligibility, content, resolved columns, status column, and `MailApp.sendEmail`
- Produces: `admissionEmailOnEdit(e)`
- Produces: `admissionEmailHandleEdit_(e): { sent, failed, skipped } | null`
- Produces: `admissionEmailProcessRow_(sheet, rowNumber, columns): 'sent' | 'failed' | 'skipped'`
- Produces: `admissionEmailRunWithDocumentLock_(callback): any`
- Produces: `admissionEmailRangeIntersectsColumns_(range, columnNumbers): boolean`

- [ ] **Step 1: Add failing edit-routing and multi-row tests**

Build events in the same shape used by payment tests:

```js
function editEvent(workbook, sheet, row, column, numRows = 1, numColumns = 1) {
  return {
    source: workbook,
    range: sheet.getRange(row, column, numRows, numColumns),
  };
}
```

Assert that edits to Assessment Status or Admission Status evaluate the complete row. Assert edits to Email, Payment Status, Notes, the header row, and unrelated sheets return `null` and call MailApp zero times.

For a pasted range spanning four rows, include one eligible row, one Paid row, one invalid-email row, and one row with existing SENT status. Assert exactly one message is sent and the summary is:

```js
{ sent: 1, failed: 0, skipped: 3 }
```

- [ ] **Step 2: Add failing send-state and duplicate tests**

Capture the Admission Email Status value at the instant the MailApp fake is called. Assert it begins with `SENDING on `, proving the pre-send write happened first. After success assert the status begins with `SENT on ` and the sent object has exactly:

```js
{
  to: 'student@example.com',
  subject: 'Admission to EduBridge Academy Data School',
  body: content.body,
  htmlBody: content.htmlBody,
}
```

Run the same edit again and assert MailApp remains at one call and the second summary reports `{ sent: 0, failed: 0, skipped: 1 }`.

- [ ] **Step 3: Add failing error-state and lock tests**

Make MailApp throw `Error('Daily email quota exceeded')`. Assert the handler does not send again, records a status matching:

```js
/^FAILED on .*: Daily email quota exceeded$/
```

Assert the fake document lock records one `waitLock(30000)` and one `releaseLock()` even when MailApp throws. Assert a nonblank FAILED or SENDING status blocks later edits.

- [ ] **Step 4: Run the handler tests and verify the RED state**

Run:

```powershell
node --test --test-name-pattern="edit|multi-row|SENDING|SENT|FAILED|duplicate|lock" tests/admissions-email-automation.test.js
```

Expected: FAIL because the installable handler and state transitions do not exist.

- [ ] **Step 5: Implement range filtering and document locking**

`admissionEmailHandleEdit_(e)` must:

1. return null without a valid event range;
2. require the edited sheet to be `Application sheet`;
3. ignore header-only edits;
4. resolve the current header indexes;
5. continue only if the edited columns intersect Assessment Status or Admission Status;
6. build one candidate row number for every edited data row; and
7. call the processing loop through `admissionEmailRunWithDocumentLock_`.

Use this exact intersection helper so pasted ranges are handled consistently:

```js
function admissionEmailRangeIntersectsColumns_(range, columnNumbers) {
  const firstColumn = range.getColumn();
  const lastColumn = firstColumn + range.getNumColumns() - 1;
  return columnNumbers.some(
    (columnNumber) => columnNumber >= firstColumn && columnNumber <= lastColumn
  );
}
```

Use the lock contract:

```js
function admissionEmailRunWithDocumentLock_(callback) {
  const lock = LockService.getDocumentLock();
  lock.waitLock(30000);
  try {
    return callback();
  } finally {
    lock.releaseLock();
  }
}
```

The public trigger remains a thin wrapper:

```js
function admissionEmailOnEdit(e) {
  return admissionEmailHandleEdit_(e);
}
```

- [ ] **Step 6: Implement one-row re-read and send-state transitions**

For each row, `admissionEmailProcessRow_` must re-read the row after the lock is acquired, then return `skipped` unless `admissionEmailIsEligibleRow_` is true. For an eligible row:

```js
const sendingText = `SENDING on ${admissionEmailFormatTimestamp_(new Date())}`;
sheet.getRange(rowNumber, columns.admissionEmailStatus + 1).setValue(sendingText);
SpreadsheetApp.flush();

try {
  const content = admissionEmailBuildContent_();
  MailApp.sendEmail({
    to: String(row[columns.email] || '').trim(),
    subject: content.subject,
    body: content.body,
    htmlBody: content.htmlBody,
  });
  sheet.getRange(rowNumber, columns.admissionEmailStatus + 1)
    .setValue(`SENT on ${admissionEmailFormatTimestamp_(new Date())}`);
  return 'sent';
} catch (error) {
  const message = admissionEmailErrorMessage_(error);
  sheet.getRange(rowNumber, columns.admissionEmailStatus + 1)
    .setValue(`FAILED on ${admissionEmailFormatTimestamp_(new Date())}: ${message}`);
  Logger.log(`Admission email failed for row ${rowNumber}: ${message}`);
  return 'failed';
}
```

Aggregate each result into `{ sent, failed, skipped }`. Do not clear status automatically.

- [ ] **Step 7: Add the payment-trigger independence regression assertion**

In `tests/payment-status-trigger.test.js`, retain the existing proof that `onEdit(e)` delegates to `paymentStatusHandleEdit_(e)`. Add a combined-source load assertion showing both globals exist with different names:

```js
assert.equal(typeof combined.onEdit, 'function');
assert.equal(typeof combined.admissionEmailOnEdit, 'function');
```

This prevents replacing the payment trigger while adding authorized admissions sending.

- [ ] **Step 8: Run focused integration tests and verify GREEN**

Run:

```powershell
node --test tests/admissions-email-automation.test.js tests/payment-status-trigger.test.js
node --check "Source/8 - Admissions Email Automation.js"
```

Expected: all focused tests pass, exactly-once behavior is proven, and syntax exits 0.

- [ ] **Step 9: Commit and push Task 3**

```powershell
git add "Source/8 - Admissions Email Automation.js" tests/admissions-email-automation.test.js tests/payment-status-trigger.test.js
git commit -m "Send admissions email from authorized edit trigger"
git push
```

Layman checkpoint: future eligible dropdown changes can now send one email and visibly record whether the attempt succeeded or failed.

---

### Task 4: Safe Test Command, Menu Controls, and New-Workbook Header

**Files:**
- Modify: `Source/8 - Admissions Email Automation.js`
- Modify: `Source/2 - Admissions Workbook Builder.js:15-24`
- Modify: `Source/2 - Admissions Workbook Builder.js:28-48`
- Modify: `tests/admissions-email-automation.test.js`
- Modify: `tests/admissions-compatibility.test.js`
- Modify: `tests/payment-status-trigger.test.js`

**Interfaces:**
- Consumes: `admissionEmailBuildContent_()`
- Produces: `sendTestAdmissionEmail(): number`
- Produces menu items for `sendTestAdmissionEmail` and `setupAutomaticAdmissionEmails`
- Produces default Application header `Admission Email Status`

- [ ] **Step 1: Add failing test-send tests**

Stub the UI prompt and MailApp. Assert a valid test address sends exactly one message with:

```js
assert.equal(message.to, 'operator@example.com');
assert.equal(message.subject, '[TEST] Admission to EduBridge Academy Data School');
assert.match(message.body, /^TEST MODE ONLY/);
assert.match(message.htmlBody, /<strong>TEST MODE ONLY<\/strong>/);
```

Snapshot the Application sheet before and after; assert every cell is unchanged. Add separate cases for cancel and invalid email, both returning `0` with zero MailApp calls.

- [ ] **Step 2: Add failing menu and template tests**

Extend the FakeMenu assertion so `Automations` contains a separate `Admissions Email` submenu with exactly:

```js
{ label: 'Send TEST Admission Email', functionName: 'sendTestAdmissionEmail' }
{ label: 'Set Up Automatic Admission Emails', functionName: 'setupAutomaticAdmissionEmails' }
```

In `tests/admissions-compatibility.test.js`, assert `ADMISSIONS_APPLICATION_HEADERS` ends with `Admission Email Status`, a new workbook receives it once, and an existing Application sheet with extra columns retains those extras.

- [ ] **Step 3: Run the control tests and verify the RED state**

Run:

```powershell
node --test --test-name-pattern="TEST Admission|Automations menu|Application template" tests/admissions-email-automation.test.js tests/payment-status-trigger.test.js tests/admissions-compatibility.test.js
```

Expected: FAIL because the test command and new menu/header entries are absent.

- [ ] **Step 4: Implement the safe test-send command**

Use `SpreadsheetApp.getUi().prompt` to request the recipient and normalize it. Cancel or invalid input returns `0` after a toast. For valid input, call MailApp once:

```js
MailApp.sendEmail({
  to: testRecipient,
  subject: `[TEST] ${content.subject}`,
  body: `TEST MODE ONLY\n\n${content.body}`,
  htmlBody: `<p><strong>TEST MODE ONLY</strong></p>${content.htmlBody}`,
});
return 1;
```

Do not open, read, or write `Application sheet` inside this command.

- [ ] **Step 5: Add menu controls and the default status header**

Append `Admission Email Status` to `ADMISSIONS_APPLICATION_HEADERS`. Create a separate submenu and add it to `Automations` after the existing Admissions submenu:

```js
const admissionsEmailMenu = ui.createMenu('Admissions Email')
  .addItem('Send TEST Admission Email', 'sendTestAdmissionEmail')
  .addItem('Set Up Automatic Admission Emails', 'setupAutomaticAdmissionEmails');
```

Add `.addSubMenu(admissionsEmailMenu)` to the `Automations` menu chain. Do not rename or remove any existing submenu or item.

- [ ] **Step 6: Run focused tests and verify GREEN**

Run:

```powershell
node --test tests/admissions-email-automation.test.js tests/admissions-compatibility.test.js tests/payment-status-trigger.test.js
node --check "Source/2 - Admissions Workbook Builder.js"
node --check "Source/8 - Admissions Email Automation.js"
```

Expected: all focused tests pass and both source files pass syntax checking.

- [ ] **Step 7: Commit and push Task 4**

```powershell
git add "Source/2 - Admissions Workbook Builder.js" "Source/8 - Admissions Email Automation.js" tests/admissions-email-automation.test.js tests/admissions-compatibility.test.js tests/payment-status-trigger.test.js
git commit -m "Add admissions email controls"
git push
```

Layman checkpoint: the operator can safely preview the exact message in their own inbox and can run the one-time setup from the sheet menu.

---

### Task 5: Documentation, Full Verification, Git Push, and Clasp Deployment

**Files:**
- Modify: `README.md`
- Modify: `artifacts/admissions-email-automation-design.md`

**Interfaces:**
- Consumes: the verified implementation from Tasks 1 through 4
- Produces: operator instructions, implementation evidence, deployed Apps Script source, and a controlled live-test checklist

- [ ] **Step 1: Document operator setup and behavior**

Add an Admissions Email Automation section to README with these exact operational facts:

- Run `Automations > Admissions Email > Send TEST Admission Email` first.
- Review the subject, formatting, dates, payment wording, bank information, venue, and phone number.
- While signed into `edubridgeadmissions@gmail.com`, run `Automations > Admissions Email > Set Up Automatic Admission Emails` once.
- Setup marks all current Done + Admitted rows as previously sent and sends no email.
- Future Not Paid rows send only after both Done and Admitted are present.
- SENT, FAILED, SENDING, and PREVIOUSLY SENT statuses all block duplicates.
- To retry a failed row deliberately, clear Admission Email Status and then edit Assessment Status or Admission Status again.
- Changing Payment Status alone never sends an admissions email.

- [ ] **Step 2: Record implementation evidence in the design artifact**

Change its status to `Implemented; pending live verification` and record:

- each Task 1–4 commit SHA;
- the complete Node test count and zero-failure result;
- source syntax-check result;
- Git push result; and
- clasp push result.

Keep live verification pending until the user confirms the controlled spreadsheet test.

- [ ] **Step 3: Run fresh complete verification**

Run:

```powershell
node --test tests/*.test.js
Get-ChildItem Source -Filter *.js | ForEach-Object { node --check $_.FullName; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } }
git diff --check
```

Expected: every Node test passes with 0 failures, all eight JavaScript source files exit syntax checking with code 0, and `git diff --check` prints no errors.

- [ ] **Step 4: Commit and push documentation**

```powershell
git add README.md artifacts/admissions-email-automation-design.md
git commit -m "Document admissions email automation"
git push
```

- [ ] **Step 5: Verify the clasp target and deploy**

Run:

```powershell
clasp.cmd status
clasp.cmd push --force
```

Expected: clasp targets script `16LMmr9kRkZFP3e2YTLLC-lYhHlkIZ7ssTyUmYkJyfcjl1nvx2lS_cVeL`, lists the manifest plus eight JavaScript source files, and reports `Pushed 9 files.`

- [ ] **Step 6: Test the email without touching a student row**

1. Refresh the Google Sheet.
2. Open `Automations > Admissions Email > Send TEST Admission Email`.
3. Enter the operator's email address.
4. Confirm exactly one `[TEST] Admission to EduBridge Academy Data School` email arrives.
5. Verify the dates, ₦175,000 total, two ₦87,500 installments, Zenith account, venue, phone number, plain-text fallback, and HTML formatting.
6. Confirm no Application row received an Admission Email Status.

- [ ] **Step 7: Run one-time setup safely**

1. Confirm the active Google account is `edubridgeadmissions@gmail.com`.
2. Choose `Automations > Admissions Email > Set Up Automatic Admission Emails`.
3. Approve the requested Google permissions.
4. Confirm every existing Done + Admitted row now says `PREVIOUSLY SENT (before automation) on ...`.
5. Confirm no existing student receives a new admissions email.
6. In Apps Script Triggers, confirm exactly one trigger exists for `admissionEmailOnEdit` with event type `On edit`.

- [ ] **Step 8: Perform one controlled live eligibility test**

1. Add a test student using an inbox controlled by the operator.
2. Leave Payment Status as `Not Paid` and Admission Email Status blank.
3. Select `Done` in Assessment Status; confirm no email yet if Admission Status is not Admitted.
4. Select `Admitted` in Admission Status.
5. Confirm exactly one real admissions email arrives.
6. Confirm the row status changes to `SENT on ...`.
7. Toggle either dropdown and return it to the eligible value.
8. Confirm no second email arrives.
9. Mark a second controlled row `Paid` before completing Done + Admitted and confirm it receives no admissions email.

- [ ] **Step 9: Close the feature after live evidence**

After the user supplies the successful results, change the design status to `Complete`, record the live verification date and observations, commit/push that evidence, mark the draft PR ready for review, and merge only with explicit user approval.

---

## Final Acceptance Checklist

- [ ] Setup sends zero emails.
- [ ] Every existing Done + Admitted row is protected regardless of Payment Status.
- [ ] Setup preserves existing statuses and leaves one installable handler trigger.
- [ ] The sending account is the account that ran setup.
- [ ] Future Done + Admitted + Not Paid rows receive exactly one admissions email.
- [ ] Paid, invalid-email, incomplete, or already-statused rows receive no admissions email.
- [ ] Either dropdown order and multi-row pastes work.
- [ ] SENDING is written before MailApp is called.
- [ ] Success records SENT and failure records FAILED.
- [ ] Nonblank status prevents automatic retry and duplicate mail.
- [ ] Test mode sends only to the entered address and changes no Application data.
- [ ] Existing payment synchronization still works through the original simple `onEdit(e)`.
- [ ] All Node tests and Apps Script syntax checks pass.
- [ ] GitHub and clasp receive the verified implementation.
- [ ] The user completes the safe test email, setup check, and controlled live send.
