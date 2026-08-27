# Project Finance Cohort Automation Design

## Purpose

Create a separate Google Apps Script automation for the **Project Finance Automations** spreadsheet. The automation will convert the existing `Paid` tab into `Cohort 1` and build a refreshable `Cohort 2` list from eligible applicants in `Form Responses 1`.

This project must remain isolated from the existing Data School Apps Script deployment even though both projects are stored in the same Git repository.

## Apps Script project

- Project name: `Project Finance Automations`
- Script ID: `1x06LwqrZbmsqx5CIBROOq6tM4DW_lw_IkoCkFU9l7248x90-gJYGIDRr`
- The project will have its own source directory and `.clasp.json` configuration.
- Deploying this project must not push files to the existing Data School Apps Script project.

## Spreadsheet tabs

### Source tabs

- `Form Responses 1`: source of submitted applications.
- `Paid`: the current payment register before initial setup.
- `Cohort 1`: the new name for `Paid` after setup.

### Generated tab

- `Cohort 2`: a rebuildable list of eligible applicants.

## User controls

The spreadsheet will receive a **Project Finance** custom menu when it opens.

The menu will contain:

1. **Set Up Cohort Sheets**
   - Rename `Paid` to `Cohort 1` when `Cohort 1` does not already exist.
   - Create `Cohort 2` when it does not already exist.
   - Preserve existing tabs and data when the command is run repeatedly.

2. **Refresh Cohort 2**
   - Rebuild `Cohort 2` from the latest eligible form responses.
   - Display a result summary after completion.

The README will also explain how to insert a visible Google Sheets drawing/button and assign either menu function to it.

## Cohort 2 output

`Cohort 2` will contain only the following columns, copied from `Form Responses 1`:

| Output column | Source column | Source heading |
| --- | ---: | --- |
| A | B | Email Address |
| B | C | Full Name |
| C | D | Email Address |
| D | E | Phone Number (WhatsApp Enabled - Please include country code, e.g., +234XXXXXXXXXX) |

The source background colours will not be copied.

## Eligibility rules

An applicant is included only when all of the following are true:

1. Their `Form Responses 1` row is not shaded red.
2. Neither of their two form email addresses appears in column B of `Cohort 1`.
3. They have not already been included in the rebuilt `Cohort 2` list.
4. At least one of the two form email fields is present.

Yellow, blue and uncoloured form-response rows remain eligible.

### Red-row detection

The script will inspect the row backgrounds in `Form Responses 1`. A row is excluded when it contains a red-family background, including both the light-red and bright-red shades currently used in the sheet. Red is used only as an exclusion signal; formatting is not transferred to `Cohort 2`.

### Email matching

- Email comparison is case-insensitive.
- Leading and trailing whitespace is ignored.
- The second form email field (source column D) is the preferred identity.
- The first form email field (source column B) is used as an additional identity and fallback.
- A match on either email excludes a paid applicant.
- Duplicate detection also considers both email fields so that a person cannot appear twice under alternate submitted addresses.

## Refresh behaviour

Each refresh completely rebuilds the contents of `Cohort 2`:

1. Read the payment emails from `Cohort 1` column B, beginning at row 2.
2. Read values and backgrounds from `Form Responses 1`, beginning at row 2.
3. Apply the red-row, paid-person, missing-email and duplicate rules.
4. Clear the existing contents of `Cohort 2`.
5. Write the four approved headings and the eligible applicants.
6. Show counts for imported, paid, red, duplicate and missing-email rows.

Refreshing never edits `Form Responses 1` or `Cohort 1`.

## Safety and errors

- Stop with a clear message if `Form Responses 1` is missing.
- Stop setup without renaming or overwriting anything when both `Paid` and `Cohort 1` exist.
- Stop setup with a clear message when neither `Paid` nor `Cohort 1` exists.
- Keep an existing `Cohort 2` tab instead of creating duplicates.
- Only clear `Cohort 2` after the source tabs have been validated and the replacement output has been prepared.
- Use a document lock to prevent two refreshes from changing the output simultaneously.

## Testing

Automated tests will cover:

- Safe initial rename and repeated setup.
- Missing-tab and conflicting-tab errors.
- Paid matching through either form email.
- Case and whitespace normalization.
- Light-red and bright-red exclusion.
- Inclusion of yellow, blue and uncoloured rows.
- Duplicate removal across either email field.
- Missing-email exclusion.
- Correct four-column output.
- Refresh summary counts.

Manual verification will cover:

1. Pushing the isolated project with clasp.
2. Reloading the spreadsheet and confirming the **Project Finance** menu appears.
3. Running setup and confirming `Paid` becomes `Cohort 1` and `Cohort 2` is created.
4. Running refresh and reconciling imported and excluded rows against the spreadsheet.
5. Running both commands again to confirm they are safe to repeat.

## Documentation and delivery

- Add project-specific setup, deployment, menu, button and testing instructions to the repository README.
- Commit the design and implementation in small Git phases.
- Push the implementation branch to GitHub.
- Push only the Project Finance source directory to the supplied Apps Script project ID.
