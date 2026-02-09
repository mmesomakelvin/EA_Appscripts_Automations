# Data School SE Automations

Repository for Data School automation scripts.

## Current Folder Structure

- `Source/Admissions Automations`  
  Current default clasp root (admissions workbook generator and updater scripts).
- `Source/certificate scripts`  
  Certificate/report scripts.
- `Source/appsscript.json` and `Source/Result.js`  
  Legacy/root-level scripts kept in repo.

## Current Clasp Target

The active clasp root is:

`Source\Admissions Automations`

Configured in `.clasp.json`.

## How To Test Changes

### 1) Test the repository restructuring

Run:

```powershell
git status
```

Expected:
- `Source/Admissions Automations/...` exists.
- `Source/certificate scripts/...` exists.
- No `Source/Aug_25_Cert_and_portfolio_report` folder.

### 2) Test the Admissions workbook generator

When you are ready to test admissions automation in Apps Script:

1. Update `.clasp.json` to point to the admissions script project ID.
2. Set:
   - `scriptId` = your Admissions Apps Script project ID
   - `rootDir` = `Source\\Admissions Automations`
3. Push:

```powershell
clasp push --force
```

4. Open the Apps Script editor, run `createAdmissionsWorkbook`.
5. Confirm it prompts for a workbook name and creates a brand-new spreadsheet with:
   - `Application sheet`
   - `Payment sheet`
   - `Attendance List`
   - `Punctiality`
   - `Assessment Submission`
   - `Assessment Score`
   - `Classwork`

The current workbook remains unchanged.

### 3) Test separate create/email buttons

Assign separate drawing buttons in Google Sheets:

- Create button -> `buttonCreateAdmissionsWorkbook`
- Update button -> `buttonUpdateDefaultAdmissionsWorkbook`
- Email button -> `buttonSendAdmissionsEmails`
