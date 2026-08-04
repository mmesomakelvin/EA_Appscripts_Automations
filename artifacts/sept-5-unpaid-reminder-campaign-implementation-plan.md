# September 5 Unpaid-Student Reminder Campaign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build, test, and deploy a nine-email cohort-calendar campaign that converts admitted `Not Paid` students, stops Paid or Not Attending students, respects Gmail quota, prevents duplicate delivery, and sends a final “starts today” message on September 5, 2026.

**Architecture:** Add one focused campaign module that owns approved copy, schedule generation, Application controls, campaign log, preview/test/setup actions, time-driven delivery, availability-status updates, pause/activation state, and quota-safe batching. Keep the existing admissions email, payment synchronization, and outstanding-balance reminder modules independent; expose the new operator actions through a separate Automations submenu.

**Tech Stack:** Google Apps Script V8 JavaScript, `SpreadsheetApp`, `MailApp`, `ScriptApp`, `PropertiesService`, `LockService`, Node.js `node:test`, Node `vm` Apps Script loader, clasp CLI, Git/GitHub.

## Global Constraints

- Source worksheet is exactly `Application sheet`.
- Audience requires valid Email, Assessment Status `Done`, Admission Status `Admitted`, Payment Status exactly `Not Paid`, and Admission Email Status beginning with `SENT` or `PREVIOUSLY SENT`.
- Payment Status `Partial`, `Paid`, blank, or any other value is excluded.
- Sept 5 Availability blank, `Pending Response`, or `Confirmed` may receive mail; `Not Attending` never receives another campaign email.
- Emails 1–8 use one cohort-wide calendar beginning at LIVE activation; new students join the next future message without backfill.
- Emails 2–8 are three calendar days apart and alternate noon, 9 a.m., noon, 9 a.m. in `Africa/Lagos`.
- Scheduled Emails 2–8 due on or after September 5, 2026 are omitted; a first activation before 9:00 a.m. on September 5 may send Email 1 immediately.
- Email 9 is due September 5, 2026 at 9 a.m. and may send only before the 10 a.m. program start.
- At or after `2026-09-05T09:00:00.000Z` (10:00 a.m. Africa/Lagos), activation and every campaign send path are blocked.
- Every assembled email must contain exactly: `Make payment using the account details below to secure your spot, and send us a copy of the receipt once payment is made.`
- Every email includes the ₦87,500 installment, ₦175,000 full fee, Zenith Bank, account 1310251311, EduBridge Academy International Limited, YES/NO availability request, and 09034569802.
- No fabricated testimonial, salary, employment guarantee, or numeric scarcity claim.
- Preview, TEST, and setup send no live student email and create no live delivery-attempt rows; setup may create the empty Campaign Log header.
- LIVE activation requires confirmation. A first activation before Email 9 is due sends Email 1 immediately exactly once; a first activation from 9:00 a.m. until before 10:00 a.m. on September 5 sends only Email 9; activation at or after 10:00 a.m. is rejected without state change.
- Use normalized email plus campaign ID plus message number as the duplicate key.
- Write SENDING before MailApp, then SENT or FAILED; SENDING and FAILED block automatic retry.
- Preserve 10 recipients from `MailApp.getRemainingDailyQuota()` for other automations.
- Campaign processing uses a document lock and stable Application row order.
- Setup leaves exactly one hourly trigger and one campaign edit trigger in paused state.
- No new npm dependency.
- Every task ends with focused tests, a commit, and a push to `agent/admissions-email-automation`.
- Do not run clasp until the complete suite and all source syntax checks pass.

---

## File Map

| File | Responsibility |
| --- | --- |
| `Source/9 - Sept 5 Reminder Campaign.js` | Campaign configuration, approved templates, schedule, eligibility, sheet/log state, preview/test/setup, triggers, delivery, activation, pause, and manual recovery |
| `Source/2 - Admissions Workbook Builder.js` | Add default campaign columns and the separate Sept 5 Reminder Campaign submenu |
| `tests/sept5-campaign-content.test.js` | Exact subjects, required copy, fees, bank details, HTML/plain-text parity, and schedule generation |
| `tests/sept5-campaign-state.test.js` | Eligibility, status normalization, sheet controls, log keys, setup idempotency, and menu behavior |
| `tests/sept5-campaign-delivery.test.js` | Due selection, quota boundary, send-state order, failure blocking, stops, pause/resume, late admission, activation, and duplicate prevention |
| `tests/fake-spreadsheet.js` | Add only generally useful fake methods required by real campaign behavior |
| `README.md` | Operator instructions and safe release procedure |
| `artifacts/sept-5-unpaid-reminder-campaign-design.md` | Approved requirements, nine full drafts, and implementation evidence |
| `artifacts/sept-5-unpaid-reminder-campaign-implementation-plan.md` | This test-first execution checklist |

## Public Entry Points

```js
function previewSept5CampaignEmails()
function sendTestSept5CampaignEmails()
function setupSept5Campaign()
function activateLiveSept5Campaign()
function pauseSept5Campaign()
function runDueSept5CampaignEmails()
function sept5CampaignHourlyTrigger()
function sept5CampaignEditTrigger(e)
```

## Core Internal Interfaces

```js
function sept5CampaignNormalize_(value): string
function sept5CampaignLooksLikeEmail_(value): boolean
function sept5CampaignBuildTemplates_(): CampaignTemplate[]
function sept5CampaignRenderTemplate_(messageNumber, firstName): { subject: string, body: string, htmlBody: string }
function sept5CampaignBuildSchedule_(activationDate): CampaignScheduleItem[]
function sept5CampaignDeserializeSchedule_(serializedSchedule): CampaignScheduleItem[]
function sept5CampaignResolveColumns_(headers): CampaignColumns
function sept5CampaignClassifyRow_(row, columns): { eligible: boolean, reason: string }
function sept5CampaignBuildUniqueKey_(email, messageNumber): string
function sept5CampaignEnsureApplicationControls_(sheet): CampaignColumns
function sept5CampaignEnsureLogSheet_(workbook): GoogleAppsScript.Spreadsheet.Sheet
function sept5CampaignReadLogIndex_(logSheet): Map<string, CampaignLogEntry>
function sept5CampaignGetState_(): CampaignState
function sept5CampaignSetState_(state): void
function sept5CampaignReplaceTriggers_(workbook): { hourly: number, edit: number }
function sept5CampaignFindDueItem_(schedule, now): CampaignScheduleItem | null
function sept5CampaignRunDue_(workbook, now): CampaignRunSummary
function sept5CampaignSendOne_(context: CampaignSendContext): 'sent' | 'failed' | 'skipped'
function sept5CampaignRunWithDocumentLock_(callback): any
```

```js
// CampaignTemplate
{
  number: number,
  subject: string,
  body: string,
  htmlBody: string,
  intendedHour: number | null,
  isFinal: boolean
}

// CampaignScheduleItem
{
  number: number,
  dueAt: Date,
  isFinal: boolean
}

// CampaignColumns (all indexes are zero-based)
{
  email: number,
  name: number,
  assessmentStatus: number,
  admissionStatus: number,
  paymentStatus: number,
  admissionEmailStatus: number,
  availability: number,
  reminderStatus: number
}

// CampaignState
{
  campaignId: 'sept-5-2026',
  workbookId: string,
  active: boolean,
  activationIso: string,
  schedule: { number: number, dueIso: string, isFinal: boolean }[]
}

// CampaignRunSummary
{
  messageNumber: number | null,
  sent: number,
  failed: number,
  skipped: number,
  waitingForQuota: number
}

// CampaignLogEntry
{
  rowNumber: number,
  result: string
}

// CampaignSendContext
{
  applicationSheet: GoogleAppsScript.Spreadsheet.Sheet,
  logSheet: GoogleAppsScript.Spreadsheet.Sheet,
  applicationRowNumber: number,
  applicationRow: any[],
  columns: CampaignColumns,
  dueItem: CampaignScheduleItem,
  rendered: { subject: string, body: string, htmlBody: string },
  logIndex: Map<string, CampaignLogEntry>
}
```

## Phase Reporting Contract

After every task, report:

1. what changed;
2. what it means in plain language;
3. the test command and observed pass/fail count;
4. how the user will test it in Google Sheets after deployment; and
5. the commit SHA and push status.

---

### Task 1: Approved Templates and Global Cohort Schedule

**Files:**
- Create: `Source/9 - Sept 5 Reminder Campaign.js`
- Create: `tests/sept5-campaign-content.test.js`

**Interfaces:**
- Produces: `SEPT5_CAMPAIGN_CONFIG`
- Produces: `sept5CampaignBuildTemplates_(): CampaignTemplate[]`
- Produces: `sept5CampaignRenderTemplate_(messageNumber, firstName): { subject, body, htmlBody }`
- Produces: `sept5CampaignBuildSchedule_(activationDate): CampaignScheduleItem[]`
- Produces: normalization, HTML escaping, local-date parsing, and timestamp formatting helpers

- [ ] **Step 1: Write failing template tests**

Load the new source through `tests/apps-script-loader.js`. Assert the nine literal subjects in order:

```js
assert.deepEqual(templates.map((item) => item.subject), [
  'Are you joining us on September 5?',
  'Your data career can begin this September',
  'Turn Excel into a powerful career skill',
  'Learn the language behind business data',
  'Build dashboards that decision-makers understand',
  'Technical skills are only half the story',
  'The September 5 class is filling up',
  'Don’t postpone the opportunity you applied for',
  'We start today—and you can still join us',
]);
```

Render every template for first name `Ada`, assert the output begins with the personalized greeting and contains no unresolved token, then assert body and htmlBody both contain these hand-checked literals:

```js
const rendered = api.sept5CampaignRenderTemplate_(template.number, 'Ada');
assert.match(rendered.body, /^Hi Ada,/);
assert.doesNotMatch(rendered.body, /\{\{First Name\}\}/);

const receiptSentence =
  'Make payment using the account details below to secure your spot, and send us a copy of the receipt once payment is made.';

assert.match(rendered.body, /September 5/);
assert.match(rendered.body, /₦87,500/);
assert.match(rendered.body, /₦175,000/);
assert.match(rendered.body, /Zenith Bank/);
assert.match(rendered.body, /1310251311/);
assert.match(rendered.body, /EduBridge Academy International Limited/);
assert.match(rendered.body, /YES/);
assert.match(rendered.body, /NO/);
assert.match(rendered.body, /09034569802/);
assert.ok(rendered.body.includes(receiptSentence));
assert.ok(rendered.htmlBody.includes(receiptSentence));
```

Add message-specific assertions: Email 3 contains Excel, Email 4 SQL, Email 5 Power BI, Email 6 business communication, Email 7 `class is filling up`, and Email 9 contains `starts today`, `10:00 a.m.`, and `University of Lagos Staff School, Yaba`. Assert none contains a salary, job guarantee, testimonial, or numeric remaining-seat count.

- [ ] **Step 2: Write failing schedule tests**

With activation `2026-08-04T08:15:00.000Z` (9:15 a.m. Lagos), assert exact ISO due times:

```js
assert.deepEqual(schedule.map((item) => [item.number, item.dueAt.toISOString()]), [
  [1, '2026-08-04T08:15:00.000Z'],
  [2, '2026-08-07T11:00:00.000Z'],
  [3, '2026-08-10T08:00:00.000Z'],
  [4, '2026-08-13T11:00:00.000Z'],
  [5, '2026-08-16T08:00:00.000Z'],
  [6, '2026-08-19T11:00:00.000Z'],
  [7, '2026-08-22T08:00:00.000Z'],
  [8, '2026-08-25T11:00:00.000Z'],
  [9, '2026-09-05T08:00:00.000Z'],
]);
```

Add an August 25 activation case proving ordinary messages that would land on or after September 5 are omitted while Email 9 remains once.

Serialize the first schedule to `{ number, dueIso, isFinal }` records, call `sept5CampaignDeserializeSchedule_`, and assert the same message numbers, ISO instants, and final flags return.

- [ ] **Step 3: Run Task 1 tests and verify RED**

```powershell
node --test tests/sept5-campaign-content.test.js
```

Expected: FAIL because Source 9 and the template/schedule helpers do not exist.

- [ ] **Step 4: Implement configuration and approved templates**

Create these exact fixed values:

```js
const SEPT5_CAMPAIGN_CONFIG = {
  id: 'sept-5-2026',
  applicationSheet: 'Application sheet',
  logSheet: 'Sept 5 Campaign Log',
  previewSheet: 'Sept 5 Campaign Preview',
  availabilityHeader: 'Sept 5 Availability',
  statusHeader: 'Sept 5 Reminder Status',
  timeZone: 'Africa/Lagos',
  finalSendIso: '2026-09-05T08:00:00.000Z',
  programStartIso: '2026-09-05T09:00:00.000Z',
  quotaReserve: 10,
  initialInstallment: '₦87,500',
  fullFee: '₦175,000',
  bankName: 'Zenith Bank',
  accountNumber: '1310251311',
  accountName: 'EduBridge Academy International Limited',
  contactPhone: '09034569802',
};
```

Implement all nine bodies from `artifacts/sept-5-unpaid-reminder-campaign-design.md` verbatim as immutable template records. Compose Emails 1–8 from their approved lead body plus one shared availability/payment block. Email 9 uses its approved same-day body. `sept5CampaignRenderTemplate_` selects by message number, interpolates the supplied first name, falls back to `Aspiring Data Professional`, and throws `Unknown Sept 5 campaign email number: <number>` for any number outside 1–9.

The shared block must contain the exact receipt sentence as a standalone sentence. HTML must escape the first name and all interpolated configuration values.

- [ ] **Step 5: Implement schedule generation**

Use `Utilities.formatDate` and `Utilities.parseDate` with `Africa/Lagos` so calendar-day increments do not depend on the runtime machine. Email 1 uses the activation Date exactly. For ordinary Email `n`, add `(n - 1) * 3` calendar days to the activation date, then use hour 12 for even numbers and hour 9 for odd numbers. Omit any ordinary due time greater than or equal to the fixed final send. Append Email 9 exactly once. `sept5CampaignDeserializeSchedule_` converts each stored dueIso back into a Date and rejects invalid dates.

- [ ] **Step 6: Run Task 1 tests and verify GREEN**

```powershell
node --test tests/sept5-campaign-content.test.js
node --check "Source/9 - Sept 5 Reminder Campaign.js"
```

Expected: all content and schedule tests pass; syntax exits 0.

- [ ] **Step 7: Commit and push Task 1**

```powershell
git add "Source/9 - Sept 5 Reminder Campaign.js" tests/sept5-campaign-content.test.js
git commit -m "Add September 5 campaign copy and schedule"
git push
```

Layman checkpoint: all nine messages and their dates exist, but nothing can read students or send mail.

---

### Task 2: Eligibility, Application Controls, and Campaign Log

**Files:**
- Modify: `Source/9 - Sept 5 Reminder Campaign.js`
- Create: `tests/sept5-campaign-state.test.js`
- Modify: `tests/fake-spreadsheet.js`

**Interfaces:**
- Consumes: campaign configuration
- Produces: `sept5CampaignResolveColumns_`, `sept5CampaignClassifyRow_`, `sept5CampaignBuildUniqueKey_`, `sept5CampaignEnsureApplicationControls_`, `sept5CampaignEnsureLogSheet_`, and `sept5CampaignReadLogIndex_`

- [ ] **Step 1: Write failing eligibility decision-table tests**

Use literal Application rows and assert:

```js
assert.deepEqual(classify(validRow), { eligible: true, reason: 'eligible' });
assert.equal(classify(row({ assessment: 'Pending' })).reason, 'assessment');
assert.equal(classify(row({ admission: 'Pending' })).reason, 'admission');
assert.equal(classify(row({ payment: 'Paid' })).reason, 'paid');
assert.equal(classify(row({ payment: 'Partial' })).reason, 'partial');
assert.equal(classify(row({ payment: '' })).reason, 'payment-status');
assert.equal(classify(row({ admissionEmailStatus: '' })).reason, 'admission-email');
assert.equal(classify(row({ availability: 'Not Attending' })).reason, 'not-attending');
assert.equal(classify(row({ email: 'Student Name' })).reason, 'invalid-email');
```

Assert status comparisons tolerate spaces and case, blank availability is eligible, and Confirmed remains eligible while Not Attending does not.

- [ ] **Step 2: Write failing sheet-control and log tests**

Assert `sept5CampaignEnsureApplicationControls_` appends each header once, adds the three-value dropdown, preserves every existing cell, and returns zero-based resolved indexes. Assert repeated setup adds no duplicate column.

Assert the log headers are exactly:

```js
[
  'Unique Key', 'Email', 'Name', 'Campaign Email Number',
  'Scheduled Date/Time', 'Actual Attempt Time', 'Result', 'Error',
]
```

Assert `sept5CampaignBuildUniqueKey_(' Student@Example.COM ', 3)` equals `student@example.com|sept-5-2026|3`, and repeated log rows collapse to one Map key whose value points to the last physical log row and its result.

- [ ] **Step 3: Run Task 2 tests and verify RED**

```powershell
node --test tests/sept5-campaign-state.test.js
```

Expected: FAIL because the state helpers are missing.

- [ ] **Step 4: Extend only reusable spreadsheet fakes**

Add FakeRange methods used by production sheet behavior: `setDataValidation`, `setWrap`, `setFontFamily`, and `setFontSize`, all returning `this`. Add FakeSheet storage for validation rules and a real `clear()` that empties values/formulas. Do not add production-only shortcuts to the fake.

- [ ] **Step 5: Implement exact header resolution and eligibility**

Resolve Email, Name, Assessment Status, Admission Status, Payment Status, Admission Email Status, Sept 5 Availability, and Sept 5 Reminder Status by normalized exact header name. Throw one error listing all missing required columns.

Return one explicit reason from `sept5CampaignClassifyRow_`; eligibility must not depend on campaign log state because duplicate state is checked separately.

- [ ] **Step 6: Implement Application controls and log schema**

Append missing columns without rewriting existing rows. Apply dropdown values `Pending Response`, `Confirmed`, and `Not Attending`. Create or repair the Campaign Log header row without clearing existing log rows. Format header cells in the existing dark green/white style.

- [ ] **Step 7: Run Task 2 tests and verify GREEN**

```powershell
node --test tests/sept5-campaign-state.test.js tests/admissions-compatibility.test.js
node --check "Source/9 - Sept 5 Reminder Campaign.js"
```

Expected: all state and compatibility tests pass.

- [ ] **Step 8: Commit and push Task 2**

```powershell
git add "Source/9 - Sept 5 Reminder Campaign.js" tests/sept5-campaign-state.test.js tests/fake-spreadsheet.js
git commit -m "Add campaign eligibility and tracking sheets"
git push
```

Layman checkpoint: the system can identify the correct audience and safely prepare visible tracking, but still cannot send.

---

### Task 3: Preview, Nine-Email TEST Send, Non-Sending Setup, and Menu

**Files:**
- Modify: `Source/9 - Sept 5 Reminder Campaign.js`
- Modify: `Source/2 - Admissions Workbook Builder.js`
- Modify: `tests/sept5-campaign-state.test.js`
- Modify: `tests/sept5-campaign-content.test.js`
- Modify: `tests/payment-status-trigger.test.js`
- Modify: `tests/admissions-compatibility.test.js`

**Interfaces:**
- Produces: `previewSept5CampaignEmails`, `sendTestSept5CampaignEmails`, `setupSept5Campaign`, `sept5CampaignReplaceTriggers_`, and Script Properties state helpers

- [ ] **Step 1: Write failing preview and TEST tests**

Assert preview creates exactly nine rows containing message number, intended timing, subject, plain-text body, HTML body, and `NOT SENT`. It must call MailApp zero times and leave Application values unchanged.

TEST must prompt for one valid address and send exactly nine messages to only that address. Subjects begin `[TEST Email <n> of 9]`. Each test body states the original campaign email number. Cancelled or invalid input sends zero. Application, LIVE log, and CampaignState remain byte-for-byte unchanged. Remaining quota below 19 (nine test recipients plus the 10-recipient reserve) sends zero and displays the required-versus-available count.

- [ ] **Step 2: Write failing setup and trigger-idempotency tests**

Start with two existing hourly handler triggers, two campaign edit triggers, and one unrelated trigger. Run setup twice. Assert:

```js
assert.deepEqual(first, { hourlyTriggers: 1, editTriggers: 1, eligible: 4 });
assert.deepEqual(second, { hourlyTriggers: 1, editTriggers: 1, eligible: 4 });
assert.equal(mailCalls.length, 0);
assert.equal(state.active, false);
assert.equal(state.activationIso, '');
```

Assert one unrelated trigger remains and exactly one of each campaign trigger exists.

- [ ] **Step 3: Write failing menu/template tests**

Assert `ADMISSIONS_APPLICATION_HEADERS` ends with both `Sept 5 Availability` and `Sept 5 Reminder Status` exactly once. Assert a separate `Sept 5 Reminder Campaign` submenu contains these items in order:

```js
[
  ['Preview All 9 Campaign Emails', 'previewSept5CampaignEmails'],
  ['Send TEST 9-Email Campaign', 'sendTestSept5CampaignEmails'],
  ['Set Up Sept 5 Campaign — No Emails', 'setupSept5Campaign'],
  ['Activate LIVE Sept 5 Campaign', 'activateLiveSept5Campaign'],
  ['Pause Sept 5 Campaign', 'pauseSept5Campaign'],
  ['Run Due Reminders Now', 'runDueSept5CampaignEmails'],
]
```

- [ ] **Step 4: Run Task 3 tests and verify RED**

```powershell
node --test --test-name-pattern="preview|TEST|setup|Sept 5 Reminder Campaign|template" tests/sept5-campaign-content.test.js tests/sept5-campaign-state.test.js tests/payment-status-trigger.test.js tests/admissions-compatibility.test.js
```

Expected: FAIL because the controls and public commands do not exist.

- [ ] **Step 5: Implement preview and test mode**

Preview writes the exact nine assembled messages and never accesses MailApp. TEST prompts once, validates the email, checks `MailApp.getRemainingDailyQuota() >= 19`, calls MailApp nine times with plain text and HTML, and never calls log or Application status writers.

- [ ] **Step 6: Implement paused setup and Script Properties**

Store state under key `SEPT5_CAMPAIGN_STATE`. Setup ensures controls/log/preview, counts currently eligible rows, writes state:

```js
{
  campaignId: 'sept-5-2026',
  workbookId: workbook.getId(),
  active: false,
  activationIso: '',
  schedule: [],
}
```

Delete only duplicate triggers whose handlers equal `sept5CampaignHourlyTrigger` or `sept5CampaignEditTrigger`; create one hourly `.timeBased().everyHours(1)` trigger and one `.forSpreadsheet(workbook).onEdit()` trigger. Setup never references MailApp.

- [ ] **Step 7: Add menu and default headers**

Append both campaign headers to new Application templates. Add the exact separate submenu without renaming existing Admissions, Admissions Email, Email, Marketing, Payments, or Certificate controls.

- [ ] **Step 8: Run Task 3 tests and verify GREEN**

```powershell
node --test tests/sept5-campaign-content.test.js tests/sept5-campaign-state.test.js tests/payment-status-trigger.test.js tests/admissions-compatibility.test.js
node --check "Source/2 - Admissions Workbook Builder.js"
node --check "Source/9 - Sept 5 Reminder Campaign.js"
```

Expected: all affected tests pass; setup proves zero MailApp calls.

- [ ] **Step 9: Commit and push Task 3**

```powershell
git add "Source/2 - Admissions Workbook Builder.js" "Source/9 - Sept 5 Reminder Campaign.js" tests/sept5-campaign-content.test.js tests/sept5-campaign-state.test.js tests/payment-status-trigger.test.js tests/admissions-compatibility.test.js
git commit -m "Add safe September campaign controls"
git push
```

Layman checkpoint: the operator can inspect and test all nine emails and prepare the sheet, but LIVE state remains paused.

---

### Task 4: Quota-Safe LIVE Delivery and Duplicate Prevention

**Files:**
- Modify: `Source/9 - Sept 5 Reminder Campaign.js`
- Create: `tests/sept5-campaign-delivery.test.js`

**Interfaces:**
- Produces: `sept5CampaignFindDueItem_`, `sept5CampaignRunDue_`, `sept5CampaignSendOne_`, `sept5CampaignRunWithDocumentLock_`, and `sept5CampaignHourlyTrigger`

- [ ] **Step 1: Write failing due-selection tests**

Assert before activation returns null, the interval after Email 3 but before Email 4 selects only Email 3, missing Email 2 is not backfilled, September 5 from 9:00 a.m. until before 10:00 a.m. selects only Email 9, and 10:00 a.m. or later returns null.

- [ ] **Step 2: Write failing successful-batch tests**

Create eligible, Paid, Partial, Not Attending, invalid-email, and missing-admission-email rows. With Email 3 due and quota 15, assert the 10-recipient reserve permits exactly five eligible sends in stable row order.

At the instant each MailApp call occurs, assert Application and log both say SENDING. After success assert both say SENT/ACTIVE, the unique key exists once, and the summary is literal:

```js
{ messageNumber: 3, sent: 5, failed: 0, skipped: 5, waitingForQuota: 0 }
```

Run again and assert zero MailApp calls and no duplicate log rows.

- [ ] **Step 3: Write failing stop, quota, and failure tests**

Assert:

- Paid becomes `STOPPED — Paid`.
- Not Attending becomes `STOPPED — Not attending`.
- Partial receives nothing.
- quota equal to 10 sends zero and writes WAITING without a log key.
- quota 12 sends two and leaves later eligible rows WAITING.
- MailApp exception writes FAILED in both locations and blocks the next automatic run.
- existing SENDING, SENT, or FAILED unique key blocks delivery.
- lock waits 30 seconds and always releases, including an exception.

- [ ] **Step 4: Run Task 4 tests and verify RED**

```powershell
node --test tests/sept5-campaign-delivery.test.js
```

Expected: FAIL because LIVE delivery helpers do not exist.

- [ ] **Step 5: Implement due selection and locked batch processing**

Select the greatest schedule item whose dueAt is at or before now and whose successor is still future; this naturally skips earlier missed messages. Return null at or after `SEPT5_CAMPAIGN_CONFIG.programStartIso`. Re-read each row immediately before sending, then recheck the current clock against `programStartIso` immediately before MailApp so a long batch cannot cross the hard cutoff.

Compute capacity as:

```js
const safeCapacity = Math.max(
  MailApp.getRemainingDailyQuota() - SEPT5_CAMPAIGN_CONFIG.quotaReserve,
  0
);
```

Process in Application row order. Quota-wait rows receive no log attempt key.

- [ ] **Step 6: Implement durable send transitions**

Before MailApp, append or update one log row with SENDING, write Application SENDING, and call `SpreadsheetApp.flush()`. Catch only a `MailApp.sendEmail` exception and update both locations to FAILED without throwing out of the batch loop. After MailApp returns successfully, update the same log row to SENT and then Application to `ACTIVE — Email <n> of 9 sent on <timestamp>` or COMPLETED for Email 9. A post-send SENT-log failure must leave durable SENDING; a later Application-write failure must leave durable SENT. Neither post-send persistence failure may be converted to FAILED.

Use one lock:

```js
const lock = LockService.getDocumentLock();
lock.waitLock(30000);
try {
  return callback();
} finally {
  lock.releaseLock();
}
```

- [ ] **Step 7: Implement hourly entry point**

Open the stored workbook ID, return a zero summary while paused, and pass current Date to the same internal runner used by manual execution. Do not duplicate any delivery logic in the trigger wrapper.

- [ ] **Step 8: Run Task 4 tests and verify GREEN**

```powershell
node --test tests/sept5-campaign-delivery.test.js tests/sept5-campaign-state.test.js tests/sept5-campaign-content.test.js
node --check "Source/9 - Sept 5 Reminder Campaign.js"
```

Expected: all delivery tests pass with exact quota and duplicate behavior.

- [ ] **Step 9: Commit and push Task 4**

```powershell
git add "Source/9 - Sept 5 Reminder Campaign.js" tests/sept5-campaign-delivery.test.js
git commit -m "Add quota-safe September campaign delivery"
git push
```

Layman checkpoint: the send engine exists and is protected, but setup leaves it paused until explicit activation.

---

### Task 5: Activation, Pause, Availability Status, and Manual Recovery

**Files:**
- Modify: `Source/9 - Sept 5 Reminder Campaign.js`
- Modify: `tests/sept5-campaign-delivery.test.js`
- Modify: `tests/sept5-campaign-state.test.js`

**Interfaces:**
- Produces: `activateLiveSept5Campaign`, `pauseSept5Campaign`, `runDueSept5CampaignEmails`, and `sept5CampaignEditTrigger`

- [ ] **Step 1: Write failing activation tests**

Assert cancellation changes no state and sends nothing. Confirmed activation with four eligible rows stores active state and the exact schedule, then calls the due runner once so Email 1 sends four times. Repeating activation does not duplicate Email 1 because its keys already exist. A first activation from 9:00 a.m. until before 10:00 a.m. on September 5 confirms and sends only Email 9. A first activation at or after 10:00 a.m. displays `Campaign closed because the program has started.`, changes no state, and sends nothing. A batch whose clock reaches 10:00 a.m. stops before the next MailApp call.

- [ ] **Step 2: Write failing pause/manual-run tests**

Assert pause sets active false and sends nothing. While paused, hourly and manual runs both return zero. After reactivation at a later global date, only the current due message sends; missed messages are not backfilled. `Run Due Reminders Now` uses the exact same runner and duplicate checks as hourly execution.

- [ ] **Step 3: Write failing edit-status tests**

An edit intersecting Sept 5 Availability or Payment Status must update only the edited data rows:

```js
Not Attending -> 'STOPPED — Not attending'
Paid          -> 'STOPPED — Paid'
Confirmed + Not Paid -> 'ACTIVE — Awaiting next scheduled email'
Pending Response + Not Paid -> 'ACTIVE — Awaiting next scheduled email'
```

The edit handler must call MailApp zero times. Header edits, including edits that rename a required header, unrelated columns, and unrelated sheets return null without resolving the now-invalid header row.

- [ ] **Step 4: Run Task 5 tests and verify RED**

```powershell
node --test --test-name-pattern="activate|pause|manual|availability edit|Payment Status edit" tests/sept5-campaign-delivery.test.js tests/sept5-campaign-state.test.js
```

Expected: FAIL because public lifecycle controls and edit-status routing are absent.

- [ ] **Step 5: Implement activation and confirmation**

Count current eligible rows, determine the message actually due at the confirmation time, show that subject, and require YES. On first confirmation before Email 9 is due, store activation ISO and serialized schedule, set active true, and immediately send Email 1 through the shared due runner. On first confirmation from 9:00 a.m. until before 10:00 a.m. on September 5, store activation state and send only Email 9. If activationIso already exists, preserve the original activation and schedule, set active true, and run only the currently due global message. Recheck the clock inside the lock after confirmation. At or after `programStartIso`, display `Campaign closed because the program has started.`, reject activation, and make no state change.

- [ ] **Step 6: Implement pause and manual due execution**

Pause only changes active state and visible statuses; it preserves triggers, schedule, and log. Manual due execution requires active state and invokes `sept5CampaignRunDue_` under the same lock. Neither action deletes history.

- [ ] **Step 7: Implement non-sending edit status routing**

The installable edit handler rejects header-only ranges before resolving required headers, then responds only to Payment Status and Sept 5 Availability edits, supports pasted multi-row ranges, and writes the four exact statuses from Step 3. It never calls the scheduler or MailApp.

- [ ] **Step 8: Run Task 5 tests and verify GREEN**

```powershell
node --test tests/sept5-campaign-delivery.test.js tests/sept5-campaign-state.test.js
node --check "Source/9 - Sept 5 Reminder Campaign.js"
```

Expected: all lifecycle and edit-status tests pass.

- [ ] **Step 9: Commit and push Task 5**

```powershell
git add "Source/9 - Sept 5 Reminder Campaign.js" tests/sept5-campaign-delivery.test.js tests/sept5-campaign-state.test.js
git commit -m "Add September campaign lifecycle controls"
git push
```

Layman checkpoint: the operator now controls when LIVE mail starts and stops, and the sheet dropdown immediately controls future eligibility.

---

### Task 6: Documentation, Full Verification, Clasp Deployment, and Safe Live Rollout

**Files:**
- Modify: `README.md`
- Modify: `artifacts/sept-5-unpaid-reminder-campaign-design.md`

**Interfaces:**
- Consumes: verified Tasks 1–5
- Produces: operator runbook, implementation evidence, deployed source, and live-verification record

- [ ] **Step 1: Document the complete operator workflow**

README must state:

1. Preview all nine emails.
2. Send nine TEST emails to a controlled inbox.
3. Run non-sending setup and inspect columns/log.
4. Update reply outcomes through Sept 5 Availability.
5. Check eligible count and remaining quota.
6. Activate LIVE only after explicit review.
7. Use Pause for an emergency stop.
8. Use Run Due only for safe recovery.
9. Never clear SENDING, SENT, or FAILED log keys without reviewing delivery history.

Include the exact audience, Paid/Partial/Not Attending exclusions, 10-recipient reserve, approximate one-hour delivery windows, and September 5 final cutoff.

- [ ] **Step 2: Run fresh complete verification**

```powershell
node --test tests/*.test.js
Get-ChildItem Source -Filter *.js | ForEach-Object { node --check $_.FullName; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } }
git diff --check
```

Expected: every test passes with zero failures, all nine JavaScript sources pass syntax, and diff check is clean.

- [ ] **Step 3: Record implementation evidence**

Change design status to `Implemented; pending preview, test, and live activation`. Record Task 1–5 SHAs, final test count, syntax result, Git push result, and clasp result after deployment. Do not claim LIVE success before operator evidence.

- [ ] **Step 4: Commit and push documentation**

```powershell
git add README.md artifacts/sept-5-unpaid-reminder-campaign-design.md
git commit -m "Document September campaign operations"
git push
```

- [ ] **Step 5: Verify clasp target and deploy**

```powershell
clasp.cmd status
clasp.cmd push --force
```

Expected: script ID `16LMmr9kRkZFP3e2YTLLC-lYhHlkIZ7ssTyUmYkJyfcjl1nvx2lS_cVeL`, nine numbered JavaScript files plus `appsscript.json`, and `Pushed 10 files.`

- [ ] **Step 6: Perform preview and TEST verification**

1. Refresh the spreadsheet.
2. Run `Preview All 9 Campaign Emails`.
3. Review every subject and body against the design.
4. Run `Send TEST 9-Email Campaign` to the operator inbox.
5. Confirm exactly nine messages arrive and each contains the exact receipt sentence, fee options, account details, YES/NO instructions, contact number, and correct unique sales angle.

- [ ] **Step 7: Run non-sending setup verification**

1. Run `Set Up Sept 5 Campaign — No Emails` while signed into `edubridgeadmissions@gmail.com`.
2. Confirm no live student receives mail.
3. Confirm both Application columns, three-value dropdown, Preview sheet, Campaign Log, paused state, one hourly trigger, and one edit trigger.
4. Mark one controlled row Not Attending and confirm the visible STOPPED status without mail.
5. Return it to Pending Response only if the test row should remain eligible.

- [ ] **Step 8: Obtain explicit LIVE activation approval**

Display the eligible-recipient count, safe quota capacity, Email 1 subject, and expected immediate recipient list. Activate only after the user explicitly confirms the real batch.

- [ ] **Step 9: Verify Email 1 and stop rules**

After activation, confirm each eligible email has exactly one SENT log key for Email 1. Mark one controlled row Paid and another Not Attending; run due manually and confirm neither can receive a duplicate or future message.

- [ ] **Step 10: Close after evidence**

Record preview, TEST, setup, activation, recipient count, Email 1 results, and stop-rule evidence. Change design status to Complete only after these checks. Commit/push the evidence and merge the branch only with explicit user approval.

---

## Final Acceptance Checklist

- [ ] All nine approved messages render in plain text and HTML.
- [ ] Every message contains the exact required receipt sentence.
- [ ] Only Done + Admitted + Not Paid admission recipients are eligible.
- [ ] Paid, Partial, blank-payment, invalid-email, and Not Attending rows receive nothing.
- [ ] Confirmed and Pending Response remain eligible.
- [ ] New admissions join the next global message without backfill.
- [ ] Emails 1–8 follow the approved three-day alternating schedule.
- [ ] Email 9 sends only from 9:00 a.m. until before 10:00 a.m. on September 5.
- [ ] No campaign message sends at or after the 10:00 a.m. program start.
- [ ] Preview, TEST, and setup produce no live send.
- [ ] Setup is idempotent and leaves one hourly plus one edit trigger.
- [ ] LIVE activation requires confirmation and sends Email 1 once.
- [ ] Pause blocks hourly and manual sends while preserving history.
- [ ] SENDING precedes MailApp and SENT/FAILED state is durable.
- [ ] Email plus message number prevents duplicates.
- [ ] The 10-recipient quota reserve and stable batching are enforced.
- [ ] Application availability and reminder status are visible and controllable.
- [ ] Existing automations and all regression tests remain green.
- [ ] GitHub and clasp receive the verified implementation.
- [ ] Operator completes preview, TEST, non-sending setup, and approved LIVE verification.
