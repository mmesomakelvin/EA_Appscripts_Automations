# Payment Status Automation Design

Date: 2026-08-03

Status: Approved for planning

Repository: `mmesomakelvin/Data-School-SE-Automations`

Target Apps Script ID: `16LMmr9kRkZFP3e2YTLLC-lYhHlkIZ7ssTyUmYkJyfcjl1nvx2lS_cVeL`

## Objective

Automate payment tracking between the `Application sheet` and `Payment Status` sheet while keeping the Application record intact. A completed payment entry should create or update one Payment Status record, classify the payment as full or partial, and calculate the outstanding balance against the fixed program fee of ₦175,000.

## Confirmed Requirements

1. Students remain on the `Application sheet`; payment processing never removes their Application row.
2. A row becomes eligible for automatic synchronization only when all three fields are present:
   - `Payment Status` is `Paid`.
   - `Amount Paid` contains a valid positive amount.
   - `Date paid` is not blank.
3. The initial `Amount Paid` becomes the student's `1st Payment` in `Payment Status`.
4. The program fee and `Amount Payable` are ₦175,000.
5. The second and third payments are entered manually in the `Payment Status` sheet.
6. The outstanding balance recalculates whenever any installment changes.
7. The payment classification recalculates whenever any installment changes:
   - `Full Payment` when the installment total is at least ₦175,000.
   - `Partial Payment` when the installment total is below ₦175,000.
8. Existing paid Application rows must be importable through a `Sync Existing Payments` action.
9. Re-running synchronization must not create duplicate students.
10. Later corrections to the Application row's first payment amount or payment date update the matching Payment Status record without overwriting the manually entered second or third payments.

## Sheet Schemas

### Application sheet

The automation resolves columns by normalized header names rather than fixed positions. The required source fields are:

| Field | Purpose |
| --- | --- |
| `Email` | Stable matching key and required student detail |
| `Name` | Student name copied to Payment Status |
| `Phone Number` | Student contact copied to Payment Status |
| `Payment Status` | Must equal `Paid` before synchronization |
| `Amount Paid` | Initial/first payment amount |
| `Date paid` | First payment date or payment information |

`Date paid` may contain a real spreadsheet date or descriptive text such as `July 7 (Paystack)`. Synchronization requires a non-empty value and preserves its displayed information.

### Payment Status

The Payment Status sheet will use this column order:

| Column | Header | Source or rule |
| --- | --- | --- |
| A | `Email` | Application sheet |
| B | `Name` | Application sheet |
| C | `Phone Number` | Application sheet |
| D | `Amount Payable` | Fixed at ₦175,000 |
| E | `1st Payment` | Application `Amount Paid` |
| F | `2nd Payment` | Entered manually |
| G | `3rd Payment` | Entered manually |
| H | `Amount Pending` | `MAX(Amount Payable - SUM(1st:3rd Payment), 0)` |
| I | `Payment Type` | Full or partial based on total installments |
| J | `Payment Date/Information` | Application `Date paid` |

Currency columns use a Naira-friendly numeric format. Overpayments do not create a negative pending balance; `Amount Pending` stops at ₦0.

## Recommended Architecture

Add a focused source file named `Source/7 - Payment Status Automation.js`. It owns payment synchronization only and does not absorb unrelated admissions, reminder, certificate, or progress-report responsibilities.

The module contains four distinct units:

1. **Edit router**
   - Extends the project's spreadsheet edit handling without disrupting other future edit handlers.
   - Ignores edits outside the `Application sheet` and `Payment Status` sheet.
   - On Application edits, evaluates the complete row only when a relevant payment field changes.
   - On Payment Status installment edits, ensures the calculated balance and classification remain valid.

2. **Eligibility and normalization**
   - Locates required columns by header.
   - Normalizes email to lowercase and trims surrounding spaces.
   - Parses formatted amounts such as `87,500`, `₦87,500`, and numeric spreadsheet values.
   - Requires a valid email, positive first payment, `Paid` status, and non-empty payment date/information.

3. **Idempotent upsert**
   - Uses normalized email as the unique key.
   - Creates a Payment Status row when the email does not exist.
   - Updates Email, Name, Phone Number, Amount Payable, 1st Payment, and Payment Date/Information when the email already exists.
   - Preserves the existing 2nd and 3rd payments during an update.
   - Reinstates the calculation cells if they are missing or damaged.

4. **Backfill controller**
   - Exposes a public `syncExistingPayments` function.
   - Scans all Application rows and applies the same eligibility and upsert rules as the automatic flow.
   - Returns a summary of created, updated, skipped, and invalid rows.
   - Appears under `Automations > Payments > Sync Existing Payments`.
   - Can be assigned to a visible Google Sheets drawing/image button with the label `Sync Existing Payments`.

## Data Flow

### Automatic synchronization

1. A user edits `Payment Status`, `Amount Paid`, or `Date paid` on the Application sheet.
2. The edit router reads the row after the edit.
3. If any required field is missing, it exits without creating a payment record.
4. If all requirements are satisfied, it finds the Payment Status row by normalized email.
5. It creates or updates the record while preserving later installments.
6. The Payment Status formulas calculate the pending amount and payment type.

Because eligibility is evaluated after every relevant edit, the user may fill the three required fields in any order. Synchronization occurs after the last required field becomes valid.

### Existing-payment backfill

1. The user runs `Sync Existing Payments` from the menu or visible button.
2. The controller scans all Application rows currently marked `Paid`.
3. Eligible rows are created or updated in Payment Status.
4. Duplicate emails update the existing Payment Status record rather than creating another row.
5. A completion message reports the result.

### Later installments

1. The user enters the second or third payment directly in Payment Status.
2. The installment total changes.
3. `Amount Pending` and `Payment Type` recalculate automatically.
4. No Application row is deleted or moved.

## Spreadsheet Controls

The `onOpen` menu will include:

`Automations > Payments > Sync Existing Payments`

The implementation also exposes the public function name needed for a visible sheet button. Creating or assigning a Google Sheets drawing may require a one-time editor action; the repository will document the exact assignment steps so the button calls `syncExistingPayments`.

The automatic trigger remains the normal path for new payments. The button is primarily for existing rows, recovery, and deliberate re-synchronization.

## Error Handling and Safety

- Missing required sheet or headers produces a clear error instead of writing to the wrong columns.
- Rows without an email are skipped and included in the backfill summary because email is the duplicate-prevention key.
- Blank, zero, negative, or unparseable first-payment amounts do not synchronize.
- An Application status change away from `Paid` does not automatically delete an existing Payment Status record. Payment history must not disappear because of one dropdown edit.
- Repeated edits and repeated backfill runs are safe because synchronization is an upsert.
- Manual values in `2nd Payment` and `3rd Payment` are never cleared by Application synchronization.
- Overpayment produces a ₦0 pending amount and `Full Payment`.
- The automation uses a document lock during writes to reduce duplicate creation from near-simultaneous edits.
- User-facing backfill results appear as a toast or alert; technical details are logged for troubleshooting.

## Repository and Apps Script Integration

1. Preserve the single-project structure under `Source/`.
2. Add the new module as the seventh numbered Apps Script file.
3. Extend the existing `onOpen` menu instead of creating a competing menu implementation.
4. Update `.clasp.json` from the current Apps Script project to the supplied new target script ID only during the implementation/deployment phase.
5. Run `clasp status` before pushing Apps Script code.
6. Push to the new Apps Script project only after local validation and user approval of the implementation.

### Required compatibility refactors

The new spreadsheet uses `Payment Status`, while the current repository expects `Payment sheet`. The implementation must update related modules together so the new automation does not leave older workflows pointing at the wrong sheet.

| Existing area | Required change |
| --- | --- |
| Admissions sheet constants | Use `Payment Status` as the payment-sheet name. |
| Admissions workbook setup | Create/configure the approved Payment Status schema without clearing existing payment data. |
| Application template setup | Resolve the target sheet by headers and avoid destructively reordering or clearing the existing Email-first layout. |
| Eligible-lead filtering | Continue recognizing emails already present in Payment Status. |
| Payment reminders | Read all three installment columns or the calculated pending amount from Payment Status. |
| Payment reminder totals | Treat paid-so-far as the sum of first, second, and third payments. |
| Existing menus | Keep admissions, email, marketing, and certificate menu items functional while adding the Payments submenu. |

Unrelated modules should not be rewritten merely for consistency. Any refactor must be limited to assumptions affected by the new sheet name, column schema, or payment totals.

## Validation Plan

### Eligibility tests

- `Paid` with amount and date creates a Payment Status row.
- `Paid` without amount does nothing.
- `Paid` without date/information does nothing.
- Amount and date without `Paid` do nothing.
- The three fields can be entered in any order.

### Calculation tests

- First payment of ₦175,000 produces ₦0 pending and `Full Payment`.
- First payment of ₦87,500 produces ₦87,500 pending and `Partial Payment`.
- A later second payment of ₦87,500 changes the same record to ₦0 pending and `Full Payment`.
- Three installments sum correctly.
- Overpayment never produces a negative pending value.

### Idempotency and update tests

- Re-editing an eligible Application row does not create a duplicate.
- Running the backfill repeatedly does not create duplicates.
- Correcting the Application amount updates only the first payment and recalculations.
- Correcting the Application payment date/information updates its Payment Status field.
- Updating the Application record preserves manually entered second and third payments.
- Email matching ignores letter case and surrounding spaces.

### Safety and integration tests

- Application rows remain in place after synchronization.
- Existing menus still load.
- Existing payment-reminder behavior remains functional or is intentionally adapted to the new `Payment Status` schema during implementation.
- Missing sheets, missing headers, and invalid amounts return understandable errors.
- The backfill summary accurately reports created, updated, skipped, and invalid rows.
- `clasp status` lists all expected source files against the new Apps Script project.

## Implementation Checklist

- [ ] Confirm the new bound spreadsheet contains `Application sheet` and `Payment Status` with the expected headers.
- [x] Point `.clasp.json` to the supplied target Apps Script ID.
- [x] Add `Source/7 - Payment Status Automation.js`.
- [x] Add header resolution, normalization, validation, and amount parsing helpers.
- [x] Implement automatic Application-row eligibility handling.
- [x] Implement email-based Payment Status upsert behavior.
- [x] Preserve second and third installments on updates.
- [x] Add balance and payment-type calculations.
- [x] Implement `syncExistingPayments` backfill.
- [x] Add the Payments submenu to the existing `onOpen` menu.
- [x] Add instructions for assigning `syncExistingPayments` to a visible sheet button.
- [x] Change payment-sheet references from `Payment sheet` to `Payment Status` where required.
- [x] Make admissions setup safe for the existing Email-first Application layout and existing records.
- [x] Update payment reminders to include all three installments and the new Payment Status schema.
- [x] Confirm eligible-lead filtering still recognizes students already in Payment Status.
- [x] Add or run local syntax and behavior tests with Apps Script service mocks where practical.
- [ ] Run the backfill against the existing paid rows in a controlled verification pass.
- [ ] Verify automatic synchronization with one test student before wider use.
- [x] Run `clasp status`, then push the approved implementation to the new Apps Script project.
- [x] Commit and push the implementation to GitHub.

## Implementation Evidence

- Automated verification: 32 tests passed with 0 failures on 2026-08-03.
- Syntax verification: all seven numbered Apps Script JavaScript files passed `node --check`.
- Clasp target: `16LMmr9kRkZFP3e2YTLLC-lYhHlkIZ7ssTyUmYkJyfcjl1nvx2lS_cVeL`.
- Clasp deployment: forced push completed successfully with 8 tracked files.
- Git phase commits:
  - `100da3f` — tested payment rules.
  - `3e811f7` — Payment Status schema and upsert.
  - `66f9ef8` — automatic trigger, backfill, and menu.
  - `312d45f` — admissions and reminder compatibility.
  - `9b2af5d` — clasp target and operator documentation.
- Remaining live checks: run the existing-payment backfill and verify one automatic Application-to-Payment-Status update in Google Sheets.

## Out of Scope for This Increment

- Removing students from the Application sheet.
- Automatically sending payment receipts or balance reminders.
- Supporting more than three installment columns.
- Changing the ₦175,000 fee per student.
- Automatically deleting payment history when an Application status changes.
- Migrating unrelated certificate or student-progress workflows.

## Success Criteria

The feature is complete when newly completed payment entries synchronize automatically, existing paid rows can be backfilled safely, later installments update the balance and classification without duplicates, Application records remain intact, existing repository workflows still operate, and the implementation is validated in the new Apps Script project.
