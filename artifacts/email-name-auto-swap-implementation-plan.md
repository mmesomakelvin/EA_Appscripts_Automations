# Email and Name Auto-Swap Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Safely swap reversed Email and Name values on the Application sheet during future edits and existing-payment backfills, then continue payment synchronization without duplicates.

**Architecture:** Extend the focused payment automation module with one pure reversed-pair decision helper and one sheet correction helper. The existing edit router and backfill controller will call the correction helper before reading Application records, while the current email validation, payment upsert, installment preservation, and calculation logic remain unchanged.

**Tech Stack:** Google Apps Script V8 JavaScript, Google Sheets services, Node.js built-in test runner (`node:test`), Node `vm` Apps Script loader, clasp CLI, Git/GitHub.

## Global Constraints

- Work only on `Application sheet` data rows; never alter the header row.
- Swap only when the Email cell is nonblank and is not a valid email, while the Name cell is a valid email.
- Do not swap if Email is already valid, either cell is blank, neither cell is an email, or both cells are emails.
- Preserve the student's name capitalization and use normalized case-insensitive email matching only for Payment Status identity matching.
- Support single-cell edits, whole-row pastes, multi-row pastes, and `Sync Existing Payments`.
- After a safe correction, synchronize the payment immediately when the row is `Paid`, has a positive `Amount Paid`, and has nonblank `Date paid` information.
- Never modify phone, admission, assessment, notes, amount, date, or unrelated columns.
- Never overwrite `2nd Payment` or `3rd Payment` in Payment Status.
- Add a `corrected` count while retaining created, updated, skipped, and invalid counts.
- No new npm dependency.
- Every implementation task ends with focused tests, a commit, and a push to the current PR branch.
- Run clasp deployment only after the complete test and syntax suites pass.

---

## File Map

| File | Responsibility |
| --- | --- |
| `Source/7 - Payment Status Automation.js` | Reversed-pair detection, Application correction, edit routing, backfill integration, summary, and toast |
| `tests/payment-status-identity.test.js` | Pure decision rules and direct sheet-correction behavior |
| `tests/payment-status-trigger.test.js` | Future edit, multi-row paste, immediate payment sync, backfill, and repeat-run integration behavior |
| `README.md` | Operator explanation and live verification steps |
| `artifacts/email-name-auto-swap-design.md` | Approved behavior and safety specification |
| `artifacts/email-name-auto-swap-implementation-plan.md` | Test-first execution checklist |

## Phase Reporting Contract

After every task, report:

1. what changed;
2. what it means in plain language;
3. the test command and observed result;
4. how to test the behavior in Google Sheets; and
5. the Git commit SHA and push status.

---

### Task 1: Strict Reversed-Pair Rule and Application Correction Helper

**Files:**
- Modify: `Source/7 - Payment Status Automation.js`
- Create: `tests/payment-status-identity.test.js`

**Interfaces:**
- Consumes: `paymentStatusLooksLikeEmail_(value): boolean`
- Produces: `paymentStatusShouldSwapIdentity_(emailValue, nameValue): boolean`
- Produces: `paymentStatusCorrectApplicationIdentities_(sheet, columns, rowNumbers): number`

- [ ] **Step 1: Write failing strict-rule tests**

Create `tests/payment-status-identity.test.js`. Load `Source/7 - Payment Status Automation.js` and export the two new helper names. Add literal assertions covering the complete decision table:

```js
test('detects only a safe reversed Email and Name pair', () => {
  assert.equal(api.paymentStatusShouldSwapIdentity_('MMESOMA', 'MMESOMAKELVIN@GMAIL.COM'), true);
  assert.equal(api.paymentStatusShouldSwapIdentity_('student@example.com', 'Student'), false);
  assert.equal(api.paymentStatusShouldSwapIdentity_('', 'student@example.com'), false);
  assert.equal(api.paymentStatusShouldSwapIdentity_('Student', ''), false);
  assert.equal(api.paymentStatusShouldSwapIdentity_('Student', 'Another Student'), false);
  assert.equal(api.paymentStatusShouldSwapIdentity_('first@example.com', 'second@example.com'), false);
});
```

Add a FakeSheet test with Email and Name resolved by header index. Assert that one reversed row changes from `['MMESOMA', 'MMESOMAKELVIN@GMAIL.COM']` to `['MMESOMAKELVIN@GMAIL.COM', 'MMESOMA']`, returns `1`, and leaves phone and all later columns byte-for-byte unchanged.

- [ ] **Step 2: Run the new test and verify the RED state**

Run:

```powershell
node --test tests/payment-status-identity.test.js
```

Expected: FAIL because `paymentStatusShouldSwapIdentity_` and `paymentStatusCorrectApplicationIdentities_` do not exist.

- [ ] **Step 3: Implement the minimal strict decision helper**

Add next to `paymentStatusLooksLikeEmail_`:

```js
function paymentStatusShouldSwapIdentity_(emailValue, nameValue) {
  const emailText = String(emailValue || '').trim();
  const nameText = String(nameValue || '').trim();
  if (!emailText || !nameText) return false;
  return !paymentStatusLooksLikeEmail_(emailText) && paymentStatusLooksLikeEmail_(nameText);
}
```

- [ ] **Step 4: Implement the focused sheet correction helper**

Add a helper that:

1. uses the supplied resolved zero-based `columns.email` and `columns.name` indexes;
2. examines either the supplied one-based `rowNumbers` or every data row when `rowNumbers` is null;
3. skips row 1 and rows beyond `sheet.getLastRow()`;
4. reads only the Email and Name cells for each candidate row;
5. applies the strict decision helper;
6. writes the trimmed former Name value to Email and the trimmed former Email value to Name; and
7. returns the exact number of corrected rows.

Use this signature:

```js
function paymentStatusCorrectApplicationIdentities_(sheet, columns, rowNumbers) {
  // Returns an integer correction count.
}
```

Write only those two identity cells. Do not rewrite an entire Application row.

- [ ] **Step 5: Run focused tests and verify GREEN**

Run:

```powershell
node --test tests/payment-status-identity.test.js
node --check "Source/7 - Payment Status Automation.js"
```

Expected: all identity tests pass and syntax exits 0.

- [ ] **Step 6: Commit and push Task 1**

```powershell
git add "Source/7 - Payment Status Automation.js" tests/payment-status-identity.test.js
git commit -m "Add safe Application identity correction"
git push
```

User test after final deployment: enter a name under Email and an email under Name on an unpaid test row; after the second identity value is entered, the cells swap but no Payment Status record is created.

---

### Task 2: Edit Trigger, Backfill, and Payment Sync Integration

**Files:**
- Modify: `Source/7 - Payment Status Automation.js`
- Modify: `tests/payment-status-trigger.test.js`

**Interfaces:**
- Consumes: `paymentStatusCorrectApplicationIdentities_(sheet, columns, rowNumbers): number`
- Consumes: `paymentStatusSyncApplicationRows_(workbook, rowNumbers): PaymentSyncSummary`
- Produces: `PaymentSyncSummary = { created: number, updated: number, skipped: number, invalid: number, corrected: number }`

- [ ] **Step 1: Write failing future-edit integration tests**

Add a test where an Application row contains:

```js
applicationRow('MMESOMA', 'Paid', 87500, '2026-07-28', 'MMESOMAKELVIN@GMAIL.COM')
```

Send an edit event intersecting the Name column. Assert:

```js
assert.equal(application.values[1][0], 'MMESOMAKELVIN@GMAIL.COM');
assert.equal(application.values[1][1], 'MMESOMA');
assert.deepEqual({ ...result }, {
  created: 1,
  updated: 0,
  skipped: 0,
  invalid: 0,
  corrected: 1,
});
assert.equal(payment.values[1][0], 'mmesomakelvin@gmail.com');
assert.equal(payment.values[1][4], 87500);
```

This test catches failure to route identity edits, failure to correct before record parsing, and failure to continue payment synchronization.

- [ ] **Step 2: Write failing pasted-range and ambiguity tests**

Add a multi-row edit containing:

- one safe reversed pair;
- one already-correct pair;
- one pair containing two emails; and
- one pair containing no email.

Assert that only the safe reversed pair changes and `corrected` equals `1`. Assert that all non-identity cells remain unchanged.

- [ ] **Step 3: Write failing existing-payment backfill test**

Run `paymentStatusSyncApplicationRows_(workbook, null)` with one reversed eligible row. Assert that the Application cells are visibly corrected before validation, one payment row is created, and the summary reports `corrected: 1` and `invalid: 0`.

Run the same sync a second time. Assert `corrected: 0`, `created: 0`, `updated: 1`, and that Payment Status still contains exactly one record for the normalized email.

- [ ] **Step 4: Run the integration tests and verify the RED state**

Run:

```powershell
node --test --test-name-pattern="identity|reversed|pasted|backfill" tests/payment-status-trigger.test.js
```

Expected: FAIL because Email/Name edits are currently ignored, correction is not run before row parsing, and summaries do not contain `corrected`.

- [ ] **Step 5: Integrate correction before Application row reads**

In `paymentStatusSyncApplicationRows_`:

1. initialize the summary with `corrected: 0`;
2. resolve Application columns;
3. call `paymentStatusCorrectApplicationIdentities_(applicationSheet, columns, rowNumbers)`;
4. store the returned count in `summary.corrected`; and
5. only then call `getValues()` and `getDisplayValues()` for payment validation and upsert.

This ordering is required so payment parsing sees the corrected email and name.

- [ ] **Step 6: Route identity edits through the existing handler**

In the Application branch of `paymentStatusHandleEdit_`, add these resolved one-based columns to `relevantColumns`:

```js
columns.email + 1,
columns.name + 1,
```

Retain Payment Status, Amount Paid, and Date paid in the same list. Continue building one row number per edited data row, so multi-row pastes use the same correction and sync function.

- [ ] **Step 7: Add corrected count to the operator toast**

Update `syncExistingPayments` to include the fifth count without removing the original four:

```js
const message =
  `Payment sync complete: ${summary.created} created, ${summary.updated} updated, ` +
  `${summary.skipped} skipped, ${summary.invalid} invalid, ` +
  `${summary.corrected} Email/Name pair(s) corrected.`;
```

- [ ] **Step 8: Update existing summary assertions**

Every test that deep-compares a PaymentSyncSummary must explicitly include `corrected: 0` unless its fixture contains a safe reversed pair. Retain every existing expected created, updated, skipped, and invalid value.

The existing test named `sync repairs a swapped duplicate and does not recreate it from an invalid Application email` must now expect the Application row to be corrected and the correct Payment Status row to be updated, because the source row is no longer invalid.

- [ ] **Step 9: Run focused integration tests and verify GREEN**

Run:

```powershell
node --test tests/payment-status-identity.test.js tests/payment-status-trigger.test.js tests/payment-status-sync.test.js
```

Expected: all focused tests pass with 0 failures.

- [ ] **Step 10: Commit and push Task 2**

```powershell
git add "Source/7 - Payment Status Automation.js" tests/payment-status-trigger.test.js
git commit -m "Integrate identity correction with payment sync"
git push
```

User test after final deployment: paste two reversed eligible rows at once and confirm both Application rows swap and each email appears once in Payment Status.

---

### Task 3: Documentation, Full Verification, and Deployment

**Files:**
- Modify: `README.md`
- Modify: `artifacts/email-name-auto-swap-design.md`

**Interfaces:**
- Consumes: deployed automatic and backfill behavior from Tasks 1 and 2
- Produces: operator instructions and final implementation evidence

- [ ] **Step 1: Document the automatic correction rule**

Add a short README subsection under Payment Status Automation stating:

- the strict `Email = non-email` plus `Name = valid email` rule;
- the ambiguous cases that remain untouched;
- that Email or Name edits can trigger correction;
- that `Sync Existing Payments` repairs existing safe reversals; and
- that an eligible corrected row continues directly into payment synchronization.

Include the visible Mmesoma example and the expected corrected values.

- [ ] **Step 2: Update the design artifact with implementation evidence**

Change the design status to `Implemented; pending live verification` and add:

- the Task 1 and Task 2 commit SHAs;
- the final test count;
- syntax-check result;
- Git push result; and
- clasp push result after deployment.

Do not mark live verification complete until the user supplies the successful spreadsheet result.

- [ ] **Step 3: Run fresh complete verification**

Run:

```powershell
node --test tests/*.test.js
Get-ChildItem Source -Filter *.js | ForEach-Object { node --check $_.FullName; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } }
git diff --check
```

Expected: all tests pass, every source file exits syntax checking with code 0, and `git diff --check` prints no errors.

- [ ] **Step 4: Commit and push documentation**

```powershell
git add README.md artifacts/email-name-auto-swap-design.md
git commit -m "Document Application identity auto-swap"
git push
```

- [ ] **Step 5: Verify the clasp target and deploy**

Run:

```powershell
clasp.cmd status
clasp.cmd push --force
```

Expected: clasp lists the eight tracked Apps Script files and reports `Pushed 8 files.`

- [ ] **Step 6: Perform the live spreadsheet check**

1. Refresh the Google Sheet.
2. Confirm the test row contains `MMESOMA` under Email and `MMESOMAKELVIN@GMAIL.COM` under Name.
3. Edit either identity cell, or run `Automations > Payments > Sync Existing Payments`.
4. Confirm the Application cells visibly swap.
5. Confirm Payment Status contains exactly one normalized `mmesomakelvin@gmail.com` record.
6. Confirm First Payment is ₦87,500, Amount Pending is ₦87,500, and Payment Type is `Partial Payment`.
7. Run the backfill again and confirm there is still exactly one matching record.

- [ ] **Step 7: Close the repair phase after live evidence**

After the screenshot confirms the live behavior, update the artifact status to `Complete`, record the live verification date, commit/push that evidence, mark PR #2 ready for review, and merge it only with the user's approval.

---

## Final Acceptance Checklist

- [ ] Future single-row identity edits correct safe reversals.
- [ ] Pasted multi-row edits correct every safe reversed row.
- [ ] Existing-payment backfill visibly repairs existing reversed rows.
- [ ] Ambiguous or incomplete identity pairs remain unchanged.
- [ ] Corrected eligible payments synchronize immediately.
- [ ] Repeated edits and backfills create no duplicate Payment Status records.
- [ ] Manual second and third installments remain unchanged.
- [ ] Deleted Payment Status rows remain empty.
- [ ] All Node tests and Apps Script syntax checks pass.
- [ ] GitHub and clasp receive the verified implementation.
- [ ] The user completes one live spreadsheet verification.
