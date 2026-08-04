# Payment Status Automation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Automatically synchronize completed Application sheet payment entries into Payment Status, track up to three installments, calculate the outstanding balance against ₦175,000, and safely backfill existing paid students.

**Architecture:** Add one focused Apps Script module that separates pure payment rules from Google Sheets adapters. The module upserts Payment Status rows by normalized email, uses formulas for balance and classification, routes spreadsheet edits, and exposes a batch backfill command. Existing admissions and reminder modules receive only the compatibility changes required by the new sheet name and three-installment schema.

**Tech Stack:** Google Apps Script V8 JavaScript, Google Sheets services, Node.js 24 built-in test runner (`node:test`), Node `vm` for Apps Script source loading, clasp CLI via `clasp.cmd`, Git/GitHub.

## Global Constraints

- Program fee and default `Amount Payable`: exactly ₦175,000.
- Application eligibility requires `Payment Status = Paid`, a positive `Amount Paid`, and non-empty `Date paid` information.
- Students remain on the Application sheet.
- Email is the normalized, case-insensitive unique key.
- Application synchronization may update the first payment and first-payment information but must preserve the second and third payments.
- `Amount Pending` cannot be negative.
- Payment classification is `Full Payment` when total installments are at least the payable amount; otherwise it is `Partial Payment`.
- Repeated automatic edits and repeated backfills must not create duplicates.
- No new npm dependency is required.
- Every task ends with tests, a focused commit, and a push to `origin/agent/payment-status-automation-design`.
- Do not run `clasp push` until local validation passes and the user explicitly approves deployment.

---

## File Map

| File | Responsibility |
| --- | --- |
| `Source/7 - Payment Status Automation.js` | Payment rules, sheet schema, idempotent upsert, edit routing, backfill, and user feedback |
| `Source/2 - Admissions Workbook Builder.js` | Existing menu integration, Payment Status sheet naming, non-destructive template compatibility |
| `Source/1 - Payment Reminder.js` | Existing reminder compatibility with Payment Status and three installments |
| `tests/apps-script-loader.js` | Loads Apps Script files into an isolated Node VM context and exposes selected functions |
| `tests/payment-status-rules.test.js` | Pure normalization, amount parsing, eligibility, and calculation tests |
| `tests/payment-status-sync.test.js` | Sheet schema, create/update, duplicate prevention, formula, and preservation tests |
| `tests/payment-status-trigger.test.js` | Edit routing, multi-row handling, and backfill summary tests |
| `tests/payment-reminder.test.js` | Regression tests for three-installment reminder totals |
| `.clasp.json` | Points clasp at the supplied new Apps Script project in the deployment phase |
| `README.md` | Operator instructions for automatic sync, backfill menu, visible button, testing, and deployment |

## Phase Reporting Contract

After every task, report:

1. **What changed** — exact files and feature behavior.
2. **What it means** — a short non-technical explanation.
3. **How it was tested** — commands and observed results.
4. **How the user can test it** — precise Google Sheets actions and expected outcome.
5. **Git checkpoint** — commit SHA, branch, and push status.

---

### Task 1: Pure Payment Rules and Dependency-Free Test Harness

**Files:**
- Create: `Source/7 - Payment Status Automation.js`
- Create: `tests/apps-script-loader.js`
- Create: `tests/payment-status-rules.test.js`

**Interfaces:**
- Produces: `PAYMENT_STATUS_PROGRAM_FEE: number`
- Produces: `paymentStatusNormalizeEmail_(value): string`
- Produces: `paymentStatusParseAmount_(value): number`
- Produces: `paymentStatusCalculateSummary_(amountPayable, installments): { amountPayable, totalPaid, amountPending, paymentType }`
- Produces: `paymentStatusValidateRecord_(record): { eligible, reason }`
- Consumes: no earlier implementation task.

- [x] **Step 1: Create the Apps Script VM loader**

Create `tests/apps-script-loader.js` with a loader that appends an export expression inside the same VM script so top-level Apps Script `const` bindings remain accessible:

```js
const fs = require('node:fs');
const vm = require('node:vm');

function loadAppsScript(filePath, exportExpression, globals = {}) {
  const source = fs.readFileSync(filePath, 'utf8');
  const context = vm.createContext({ console, ...globals });
  vm.runInContext(`${source}\n;this.__exports = (${exportExpression});`, context, {
    filename: filePath,
  });
  return { exports: context.__exports, context };
}

module.exports = { loadAppsScript };
```

- [x] **Step 2: Write failing pure-rule tests**

Create `tests/payment-status-rules.test.js` with these cases:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadAppsScript } = require('./apps-script-loader');

const sourcePath = path.join(__dirname, '..', 'Source', '7 - Payment Status Automation.js');
const { exports: rules } = loadAppsScript(sourcePath, `({
  PAYMENT_STATUS_PROGRAM_FEE,
  paymentStatusNormalizeEmail_,
  paymentStatusParseAmount_,
  paymentStatusCalculateSummary_,
  paymentStatusValidateRecord_,
})`);

test('normalizes email for duplicate matching', () => {
  assert.equal(rules.paymentStatusNormalizeEmail_(' Student@Example.COM '), 'student@example.com');
});

test('parses numeric and formatted Naira values', () => {
  assert.equal(rules.paymentStatusParseAmount_(87500), 87500);
  assert.equal(rules.paymentStatusParseAmount_('₦87,500.00'), 87500);
  assert.equal(rules.paymentStatusParseAmount_('not an amount'), 0);
});

test('classifies a partial payment', () => {
  assert.deepEqual(
    { ...rules.paymentStatusCalculateSummary_(175000, [87500, '', null]) },
    { amountPayable: 175000, totalPaid: 87500, amountPending: 87500, paymentType: 'Partial Payment' }
  );
});

test('classifies full payment and clamps overpayment balance to zero', () => {
  assert.deepEqual(
    { ...rules.paymentStatusCalculateSummary_(175000, [100000, 80000, 0]) },
    { amountPayable: 175000, totalPaid: 180000, amountPending: 0, paymentType: 'Full Payment' }
  );
});

test('requires Paid status, email, positive amount, and payment information', () => {
  assert.deepEqual(
    { ...rules.paymentStatusValidateRecord_({ email: 'a@example.com', paymentStatus: 'Paid', amountPaid: 87500, paymentInfo: '2026-07-07' }) },
    { eligible: true, reason: '' }
  );
  assert.equal(rules.paymentStatusValidateRecord_({ email: 'a@example.com', paymentStatus: 'Paid', amountPaid: '', paymentInfo: '2026-07-07' }).reason, 'missing_amount');
  assert.equal(rules.paymentStatusValidateRecord_({ email: 'a@example.com', paymentStatus: 'Paid', amountPaid: 87500, paymentInfo: '' }).reason, 'missing_payment_info');
  assert.equal(rules.paymentStatusValidateRecord_({ email: '', paymentStatus: 'Paid', amountPaid: 87500, paymentInfo: '2026-07-07' }).reason, 'missing_email');
  assert.equal(rules.paymentStatusValidateRecord_({ email: 'a@example.com', paymentStatus: 'Not Paid', amountPaid: 87500, paymentInfo: '2026-07-07' }).reason, 'not_paid');
});
```

- [x] **Step 3: Run the tests and verify the intended failure**

Run:

```powershell
node --test tests/payment-status-rules.test.js
```

Expected: FAIL because `Source/7 - Payment Status Automation.js` or the named functions do not exist yet.

- [x] **Step 4: Implement the minimal pure payment rules**

Start `Source/7 - Payment Status Automation.js` with these exact rules:

```js
const PAYMENT_STATUS_PROGRAM_FEE = 175000;

function paymentStatusNormalizeEmail_(value) {
  return String(value || '').trim().toLowerCase();
}

function paymentStatusParseAmount_(value) {
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : 0;
  const cleaned = String(value || '').replace(/[^0-9.-]/g, '');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function paymentStatusCalculateSummary_(amountPayable, installments) {
  const payable = paymentStatusParseAmount_(amountPayable) || PAYMENT_STATUS_PROGRAM_FEE;
  const totalPaid = (installments || []).reduce(
    (sum, value) => sum + paymentStatusParseAmount_(value),
    0
  );
  return {
    amountPayable: payable,
    totalPaid,
    amountPending: Math.max(payable - totalPaid, 0),
    paymentType: totalPaid >= payable ? 'Full Payment' : 'Partial Payment',
  };
}

function paymentStatusValidateRecord_(record) {
  if (String(record.paymentStatus || '').trim().toLowerCase() !== 'paid') {
    return { eligible: false, reason: 'not_paid' };
  }
  if (!paymentStatusNormalizeEmail_(record.email)) {
    return { eligible: false, reason: 'missing_email' };
  }
  if (paymentStatusParseAmount_(record.amountPaid) <= 0) {
    return { eligible: false, reason: 'missing_amount' };
  }
  if (!String(record.paymentInfo || '').trim()) {
    return { eligible: false, reason: 'missing_payment_info' };
  }
  return { eligible: true, reason: '' };
}
```

- [x] **Step 5: Run focused and syntax tests**

Run:

```powershell
node --test tests/payment-status-rules.test.js
node --check "Source/7 - Payment Status Automation.js"
```

Expected: all rule tests PASS and syntax check exits successfully.

- [x] **Step 6: Commit and push Phase 1**

```powershell
git add "Source/7 - Payment Status Automation.js" tests/apps-script-loader.js tests/payment-status-rules.test.js
git commit -m "Add tested payment status rules"
git push
```

User test after deployment: none yet; explain that this phase builds and verifies the calculation engine before connecting it to the sheet.

---

### Task 2: Payment Status Schema, Formulas, and Idempotent Upsert

**Files:**
- Modify: `Source/7 - Payment Status Automation.js`
- Create: `tests/payment-status-sync.test.js`

**Interfaces:**
- Consumes: all Task 1 rules.
- Produces: `PAYMENT_STATUS_SHEETS: { APPLICATION, PAYMENT }`
- Produces: `PAYMENT_STATUS_HEADERS: string[]`
- Produces: `paymentStatusResolveApplicationColumns_(headers): object`
- Produces: `paymentStatusEnsureSheet_(workbook): GoogleAppsScript.Spreadsheet.Sheet`
- Produces: `paymentStatusRecordFromApplicationRow_(values, displayValues, columns): object`
- Produces: `paymentStatusUpsertRecord_(sheet, record): 'created' | 'updated'`
- Produces: `paymentStatusApplyCalculationFormulas_(sheet, rowNumber): void`

- [x] **Step 1: Write failing sheet synchronization tests**

Create `tests/payment-status-sync.test.js` using small fake `Workbook`, `Sheet`, and `Range` objects backed by two-dimensional arrays. The tests must assert these exact behaviors:

```js
test('creates Payment Status with the approved headers', () => {
  const sheet = api.paymentStatusEnsureSheet_(workbook);
  assert.deepEqual(sheet.values[0], [
    'Email', 'Name', 'Phone Number', 'Amount Payable',
    '1st Payment', '2nd Payment', '3rd Payment', 'Amount Pending',
    'Payment Type', 'Payment Date/Information',
  ]);
});

test('creates one payment record with first payment details', () => {
  assert.equal(api.paymentStatusUpsertRecord_(sheet, record), 'created');
  assert.equal(sheet.values[1][0], 'student@example.com');
  assert.equal(sheet.values[1][3], 175000);
  assert.equal(sheet.values[1][4], 87500);
  assert.equal(sheet.values[1][9], 'July 7 (Paystack)');
});

test('updates by normalized email without duplicating or clearing later installments', () => {
  sheet.values = [headers, ['student@example.com', 'Old Name', '1', 175000, 50000, 50000, 25000, '', '', 'Old info']];
  assert.equal(api.paymentStatusUpsertRecord_(sheet, {
    email: ' Student@Example.com ', name: 'Correct Name', phone: '2',
    amountPaid: 60000, paymentInfo: 'Corrected info',
  }), 'updated');
  assert.equal(sheet.values.length, 2);
  assert.deepEqual(sheet.values[1].slice(4, 7), [60000, 50000, 25000]);
});

test('writes pending and payment type formulas for the payment row', () => {
  api.paymentStatusApplyCalculationFormulas_(sheet, 2);
  assert.equal(sheet.formulas['H2'], '=MAX(D2-SUM(E2:G2),0)');
  assert.equal(sheet.formulas['I2'], '=IF(SUM(E2:G2)>=D2,"Full Payment","Partial Payment")');
});
```

Also assert that `paymentStatusRecordFromApplicationRow_` works when Application columns are ordered `Email, Name, Phone Number, ...`, rather than assuming the older Name-first repository order.

- [x] **Step 2: Run the sync tests and verify failure**

Run:

```powershell
node --test tests/payment-status-sync.test.js
```

Expected: FAIL because the sheet interfaces do not exist.

- [x] **Step 3: Add schema and header resolution**

Add these constants and behavior:

```js
const PAYMENT_STATUS_SHEETS = {
  APPLICATION: 'Application sheet',
  PAYMENT: 'Payment Status',
};

const PAYMENT_STATUS_HEADERS = [
  'Email',
  'Name',
  'Phone Number',
  'Amount Payable',
  '1st Payment',
  '2nd Payment',
  '3rd Payment',
  'Amount Pending',
  'Payment Type',
  'Payment Date/Information',
];
```

`paymentStatusResolveApplicationColumns_` must normalize header text and return zero-based indexes for `email`, `name`, `phone`, `paymentStatus`, `amountPaid`, and `paymentInfo`. It must throw a message listing any missing required headers.

- [x] **Step 4: Implement non-destructive Payment Status setup**

`paymentStatusEnsureSheet_` must:

- reuse `Payment Status` if it exists;
- create it if it does not exist;
- write approved headers only into row 1;
- never clear data rows;
- freeze row 1 and apply header/currency formatting;
- place row formulas in H and I for every existing data row.

Use these row formulas:

```js
const pendingFormula = `=MAX(D${rowNumber}-SUM(E${rowNumber}:G${rowNumber}),0)`;
const typeFormula = `=IF(SUM(E${rowNumber}:G${rowNumber})>=D${rowNumber},"Full Payment","Partial Payment")`;
```

- [x] **Step 5: Implement idempotent create/update**

`paymentStatusUpsertRecord_` must normalize the record email, scan column A once, and either append or update. On update it writes only A:E and J, leaves F:G untouched, and restores H:I formulas. Wrap callers that perform writes with `LockService.getDocumentLock()` rather than placing a new lock inside every row operation.

- [x] **Step 6: Run sync, rule, and syntax tests**

```powershell
node --test tests/payment-status-rules.test.js tests/payment-status-sync.test.js
node --check "Source/7 - Payment Status Automation.js"
```

Expected: all tests PASS.

- [x] **Step 7: Commit and push Phase 2**

```powershell
git add "Source/7 - Payment Status Automation.js" tests/payment-status-sync.test.js
git commit -m "Add payment status sheet synchronization"
git push
```

User test after deployment: run one controlled sync function for a test record and confirm the Application row remains while Payment Status contains one record with ₦87,500 pending after a ₦87,500 first payment.

---

### Task 3: Automatic Edit Trigger, Backfill, and Spreadsheet Controls

**Files:**
- Modify: `Source/7 - Payment Status Automation.js`
- Modify: `Source/2 - Admissions Workbook Builder.js:16`
- Create: `tests/payment-status-trigger.test.js`

**Interfaces:**
- Consumes: Task 2 header resolution, validation, sheet setup, and upsert.
- Produces: `onEdit(e): void`
- Produces: `paymentStatusHandleEdit_(e): object | null`
- Produces: `paymentStatusSyncApplicationRows_(workbook, rowNumbers): { created, updated, skipped, invalid }`
- Produces: `syncExistingPayments(): object`

- [x] **Step 1: Write failing trigger and backfill tests**

Cover these exact cases with mocked Spreadsheet events and sheets:

```js
test('does nothing until Paid, amount, and payment information all exist', () => {
  const result = api.paymentStatusHandleEdit_(eventForApplicationRow(incompleteRow));
  assert.equal(result.skipped, 1);
  assert.equal(paymentSheet.values.length, 1);
});

test('syncs after the last required field is edited', () => {
  const result = api.paymentStatusHandleEdit_(eventForApplicationRow(completeRow));
  assert.equal(result.created, 1);
  assert.equal(paymentSheet.values.length, 2);
});

test('handles a pasted edit spanning multiple Application rows', () => {
  const result = api.paymentStatusHandleEdit_(eventForRows(2, 3));
  assert.deepEqual(result, { created: 2, updated: 0, skipped: 1, invalid: 0 });
});

test('changing Application status away from Paid does not delete payment history', () => {
  paymentSheet.values = [headers, existingPaymentRow];
  api.paymentStatusHandleEdit_(eventForApplicationRow({ ...completeRow, paymentStatus: 'Not Paid' }));
  assert.equal(paymentSheet.values.length, 2);
});

test('editing installments restores the calculation formulas', () => {
  api.paymentStatusHandleEdit_(eventForPaymentCell('F2', 87500));
  assert.equal(paymentSheet.formulas['H2'], '=MAX(D2-SUM(E2:G2),0)');
  assert.equal(paymentSheet.formulas['I2'], '=IF(SUM(E2:G2)>=D2,"Full Payment","Partial Payment")');
});

test('backfill reports created updated skipped and invalid rows', () => {
  assert.deepEqual(api.paymentStatusSyncApplicationRows_(workbook, null), {
    created: 2, updated: 1, skipped: 3, invalid: 1,
  });
});
```

Also assert edits outside the two named sheets, header-row edits, and unrelated Application columns return without writes.

- [x] **Step 2: Run trigger tests and verify failure**

```powershell
node --test tests/payment-status-trigger.test.js
```

Expected: FAIL because edit routing and backfill are not implemented.

- [x] **Step 3: Implement edit routing**

`onEdit(e)` delegates to `paymentStatusHandleEdit_(e)`. The handler must:

- validate `e`, `e.range`, and the parent spreadsheet;
- ignore row 1;
- on `Application sheet`, react only when the edited range intersects Payment Status, Amount Paid, or Date paid columns;
- evaluate every affected data row so multi-row pastes work;
- upsert rows that pass validation and count other rows as skipped or invalid;
- on `Payment Status`, restore formulas when edits intersect columns D:G;
- use one document lock per event and always release it in `finally`.

- [x] **Step 4: Implement the backfill command**

`syncExistingPayments()` obtains `SpreadsheetApp.getActiveSpreadsheet()`, scans all Application data rows through `paymentStatusSyncApplicationRows_`, and displays:

```text
Payment sync complete: X created, Y updated, Z skipped, W invalid.
```

The batch path must call the same validator and upsert used by `onEdit`, not duplicate the business rules.

- [x] **Step 5: Add the Payments menu without breaking existing menus**

In `Source/2 - Admissions Workbook Builder.js`, add:

```js
const paymentsMenu = ui.createMenu('Payments')
  .addItem('Sync Existing Payments', 'syncExistingPayments');
```

Then add `.addSubMenu(paymentsMenu)` to the existing `Automations` menu chain. Do not add a second `onOpen` function.

- [x] **Step 6: Run all payment automation tests**

```powershell
node --test tests/payment-status-rules.test.js tests/payment-status-sync.test.js tests/payment-status-trigger.test.js
node --check "Source/7 - Payment Status Automation.js"
node --check "Source/2 - Admissions Workbook Builder.js"
```

Expected: all tests PASS and both syntax checks succeed.

- [x] **Step 7: Commit and push Phase 3**

```powershell
git add "Source/7 - Payment Status Automation.js" "Source/2 - Admissions Workbook Builder.js" tests/payment-status-trigger.test.js
git commit -m "Automate payment sync and backfill"
git push
```

User test after deployment:

1. Enter `Paid` without amount/date and confirm no Payment Status row appears.
2. Add the amount and confirm nothing happens while date is blank.
3. Add date/payment information and confirm exactly one Payment Status row appears.
4. Edit the amount and confirm the same row updates without losing second/third installments.
5. Run `Automations > Payments > Sync Existing Payments` and confirm existing eligible rows are added without duplicates.

---

### Task 4: Admissions and Payment Reminder Compatibility

**Files:**
- Modify: `Source/1 - Payment Reminder.js:3,125-164`
- Modify: `Source/2 - Admissions Workbook Builder.js:3,169-298,300-394`
- Create: `tests/payment-reminder.test.js`
- Modify: `tests/payment-status-sync.test.js`

**Interfaces:**
- Consumes: approved Payment Status headers and formulas from Task 2.
- Produces: `paymentReminderBuildReminders_(workbook)` compatible with three installments.
- Produces: admissions workbook setup that recognizes `Payment Status` without clearing existing data.

- [x] **Step 1: Write failing reminder regression tests**

Create a fake `Payment Status` sheet with the approved headers and assert:

```js
test('reminder sums all three installments', () => {
  const reminders = api.paymentReminderBuildReminders_(workbookWithRows([
    ['a@example.com', 'Ada', '1', 175000, 50000, 50000, 25000, 50000, 'Partial Payment', 'July 7'],
  ]));
  assert.equal(reminders.length, 1);
  assert.equal(reminders[0].paid, 125000);
  assert.equal(reminders[0].owing, 50000);
});

test('fully paid student receives no reminder', () => {
  const reminders = api.paymentReminderBuildReminders_(workbookWithRows([
    ['b@example.com', 'Bola', '2', 175000, 87500, 87500, '', 0, 'Full Payment', 'July 8'],
  ]));
  assert.equal(reminders.length, 0);
});
```

- [x] **Step 2: Run the regression test and verify failure**

```powershell
node --test tests/payment-reminder.test.js
```

Expected: FAIL because the current reminder expects `Payment sheet`, Name before Email, and only two installments.

- [x] **Step 3: Refactor payment reminders to the approved schema**

Change `PAYMENT_REMINDER_SHEETS.PAYMENT` to `Payment Status`. Resolve `1st Payment`, `2nd Payment`, and `3rd Payment` by header. Require Name, Email, Amount Payable, and 1st Payment; treat absent optional later installments as zero. Calculate:

```js
const paid = firstPayment + secondPayment + thirdPayment;
const owing = Math.max(payable - paid, 0);
```

Preserve existing preview, test-send, live-send, confirmation, and email-body behavior.

- [x] **Step 4: Make admissions setup compatible and non-destructive**

Change `ADMISSIONS_SHEETS.PAYMENT` to `Payment Status`. When setup runs against the existing new workbook:

- resolve Application fields by header rather than relying on Name-first order;
- never clear existing Application or Payment Status data during an update;
- create the approved Payment Status schema through the Task 2 helper when available;
- continue excluding Payment Status emails from newly eligible lead imports;
- retain the existing Email-first Application layout rather than rewriting it into Name-first order.

Add regression assertions to `tests/payment-status-sync.test.js` for existing data preservation and Email-first header resolution.

- [x] **Step 5: Run the full suite and syntax checks**

```powershell
node --test tests/*.test.js
node --check "Source/1 - Payment Reminder.js"
node --check "Source/2 - Admissions Workbook Builder.js"
node --check "Source/7 - Payment Status Automation.js"
```

Expected: all tests PASS and syntax checks succeed.

- [x] **Step 6: Commit and push Phase 4**

```powershell
git add "Source/1 - Payment Reminder.js" "Source/2 - Admissions Workbook Builder.js" tests/payment-reminder.test.js tests/payment-status-sync.test.js
git commit -m "Align admissions and reminders with payment status"
git push
```

User test after deployment: preview payment reminders and confirm a student with three installments is reminded only for the correct remaining balance; confirm fully paid students are excluded.

---

### Task 5: Operator Documentation, Target Configuration, and Deployment Checkpoint

**Files:**
- Modify: `.clasp.json:2`
- Modify: `README.md`
- Modify: `artifacts/payment-status-automation.md`
- Modify: `artifacts/payment-status-automation-implementation-plan.md`

**Interfaces:**
- Consumes: all implemented and tested behavior from Tasks 1–4.
- Produces: repository/operator documentation and a clasp configuration targeting `16LMmr9kRkZFP3e2YTLLC-lYhHlkIZ7ssTyUmYkJyfcjl1nvx2lS_cVeL`.

- [x] **Step 1: Update the README with plain-language operating steps**

Document:

- the three-field automatic trigger requirement;
- first, second, and third payment behavior;
- balance and payment-type calculation;
- the existing-payment backfill menu;
- how to insert a Google Sheets drawing/image labeled `Sync Existing Payments` and assign the script name `syncExistingPayments`;
- duplicate prevention by email;
- how corrections update the first payment without clearing later installments;
- `node --test tests/*.test.js` and `clasp.cmd status` commands.

- [x] **Step 2: Point clasp at the supplied target**

Change only `.clasp.json`'s `scriptId`:

```json
"scriptId": "16LMmr9kRkZFP3e2YTLLC-lYhHlkIZ7ssTyUmYkJyfcjl1nvx2lS_cVeL"
```

Keep `rootDir`, extensions, and the remaining clasp settings unchanged.

- [x] **Step 3: Run final local verification**

```powershell
node --test tests/*.test.js
node --check "Source/1 - Payment Reminder.js"
node --check "Source/2 - Admissions Workbook Builder.js"
node --check "Source/7 - Payment Status Automation.js"
clasp.cmd status
git diff --check
```

Expected:

- every Node test passes;
- each Apps Script file passes syntax checking;
- clasp lists the manifest and all seven numbered source files against the new target configuration;
- Git reports no whitespace errors.

- [x] **Step 4: Update artifact checklists with verified evidence**

Mark only completed checklist items in the design and implementation artifacts. Record the exact test command and pass count. Leave Apps Script deployment and live spreadsheet checks unchecked until they actually occur.

- [x] **Step 5: Commit and push Phase 5**

```powershell
git add .clasp.json README.md artifacts/payment-status-automation.md artifacts/payment-status-automation-implementation-plan.md
git commit -m "Document and configure payment automation rollout"
git push
```

- [x] **Step 6: Request deployment approval**

Report the final local evidence and ask the user to approve `clasp.cmd push`. Do not run it before approval.

- [x] **Step 7: Deploy the verified files to the approved Apps Script project**

- [ ] **Step 8: Perform the controlled Google Sheets smoke test**

Run:

```powershell
clasp.cmd push
```

Then have the user reload the spreadsheet and verify:

1. `Automations > Payments > Sync Existing Payments` appears.
2. The backfill imports the currently visible paid students once.
3. A test partial payer produces the correct pending amount.
4. A second manual installment recalculates the balance.
5. Completing the balance changes the type to `Full Payment`.
6. Editing the Application amount/date updates the same record.
7. Re-running backfill creates no duplicates.

After the smoke test, commit any evidence/documentation-only updates separately and push them.

## Execution Evidence

- TDD red runs were observed before each implementation phase.
- Final automated run: 32 tests passed, 0 failed.
- All seven numbered source files passed JavaScript syntax checking.
- `clasp.cmd status` listed the seven scripts and manifest under the supplied target.
- `clasp.cmd push --force` reported `Pushed 8 files`.
- Phase commits were pushed after each successful verification checkpoint.

---

## Completion Criteria

- All approved design requirements map to passing automated tests.
- All currently eligible paid Application rows can be backfilled without duplicates.
- New eligible payment edits synchronize automatically.
- Second and third payments remain manual and recalculate the pending amount/type.
- Application records remain untouched.
- Existing reminder and admissions workflows recognize Payment Status.
- Each phase has its own pushed Git commit and plain-language handoff.
- Apps Script deployment occurs only after the user approves the verified local implementation.
