# Email and Name Auto-Swap Design

Date: 2026-08-04

Status: Implemented and deployed; pending live verification

## Objective

Automatically correct Application rows where a student's name was entered under `Email` and a valid email address was entered under `Name`. The correction must support future edits and pasted rows, repair existing reversed rows during `Sync Existing Payments`, and allow an otherwise eligible payment to synchronize immediately after correction.

## Approved Detection Rule

The automation swaps the two cells only when all of these conditions are true:

1. The row is on `Application sheet` and is below the header row.
2. The value under `Email` is not a valid email address.
3. The value under `Name` is a valid email address.

The same existing email check used by payment validation determines whether a value is email-shaped. Leading and trailing spaces are ignored when checking.

The automation does not swap when:

- `Email` already contains a valid email;
- neither cell contains a valid email;
- both cells contain valid emails; or
- either value is blank and the safe reversed pattern is incomplete.

These cases remain unchanged because the intended values are uncertain.

## Behavior

### Future edits and pasted rows

The existing spreadsheet `onEdit` router will inspect Application rows when an edit intersects the `Email` or `Name` columns. It will support one row or a pasted range containing multiple rows.

For each safe reversed pattern, it will write the valid email into `Email` and the original non-email value into `Name`. Google Apps Script writes performed by the handler do not recursively fire the simple edit trigger.

After correction, the handler evaluates the complete row for payment synchronization. If the row is also `Paid`, has a positive `Amount Paid`, and has `Date paid` information, it creates or updates the matching Payment Status record immediately. If the payment fields are incomplete, only the identity correction occurs.

### Existing-row cleanup

`Sync Existing Payments` will first scan all Application data rows and apply the identical strict correction rule. It will then run the existing payment validation and email-based upsert flow against the corrected data.

The completion toast will retain the existing created, updated, skipped, and invalid counts and add the number of corrected Email/Name pairs. Re-running the command is safe because already-correct rows no longer match the reversed pattern.

## Components

The feature remains inside `Source/7 - Payment Status Automation.js` and adds focused helpers for:

1. deciding whether a pair is safely reversed;
2. swapping one or more Application rows; and
3. passing corrected row numbers into the existing payment sync flow.

The existing email validator remains the single definition of a valid email-shaped value. Payment Status migration and installment calculations remain unchanged.

## Error Handling and Safety

- The automation never guesses when the pattern is ambiguous.
- Invalid rows that cannot be safely corrected remain unchanged and are counted as invalid by payment backfill when applicable.
- Phone numbers, assessment/admission fields, notes, amounts, dates, and other columns are never modified by this feature.
- Students remain on the Application sheet.
- Corrected emails continue to use normalized, case-insensitive matching in Payment Status, preventing duplicates.
- A corrected Application row may update the first payment details but cannot overwrite manually entered second or third payments.

## Testing

Automated tests will prove that:

- a non-email in `Email` plus a valid email in `Name` is swapped;
- a future edit in either identity column triggers the correction;
- a pasted multi-row range corrects every safe reversed row;
- an eligible Paid row synchronizes immediately after its identity is corrected;
- `Sync Existing Payments` repairs existing reversed rows before payment validation;
- already-correct rows remain unchanged;
- rows with two emails, no email, or an incomplete pair remain unchanged;
- repeated edits and repeated backfills do not create duplicates; and
- all existing payment, deletion, admissions, reminder, and calculation tests continue to pass.

## Deployment and Live Test

After local verification, the change will be committed and pushed as a small Git phase, then deployed with clasp to the linked Apps Script project.

The live check will use the visible reversed Application row:

- before: `Email = MMESOMA`, `Name = MMESOMAKELVIN@GMAIL.COM`;
- after: `Email = MMESOMAKELVIN@GMAIL.COM`, `Name = MMESOMA`.

With `Paid`, `87,500`, and `2026-07-28` present, the corrected row must create one Payment Status record showing a first payment of ₦87,500, an amount pending of ₦87,500, and `Partial Payment`.

## Implementation Evidence

- Strict correction helper commit: `632a8dc` (`Add safe Application identity correction`).
- Trigger and backfill integration commit: `a9f8705` (`Integrate identity correction with payment sync`).
- Git push: both implementation commits were pushed to `agent/repair-payment-status-migration` and are included in PR #2.
- Automated verification on 2026-08-04: 41 tests passed with 0 failures.
- Syntax verification: every JavaScript file under `Source/` passed `node --check`.
- Clasp status: 8 Apps Script files tracked against the linked project.
- Clasp deployment: `clasp.cmd push --force` reported `Pushed 8 files.`
- Remaining acceptance step: verify the visible Application correction and resulting Payment Status record in the live spreadsheet.

## Out of Scope

- Guessing corrections when both or neither identity cells contain an email.
- Reordering any columns or changing sheet headers.
- Automatically correcting unrelated columns.
- Deleting Application or Payment Status history.

## Success Criteria

The feature is complete when safe Email/Name reversals are visibly corrected during future edits and existing-payment backfills, corrected eligible payments synchronize without duplicates, ambiguous rows remain untouched, all automated tests pass, and the behavior is verified once in the live spreadsheet.
