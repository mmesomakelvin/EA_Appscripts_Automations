# Data School SE Automations

Repository for Data School automation scripts.

## Current Folder Structure

- `Source/certificate scripts`  
  Current default clasp root (certificate/report scripts).
- `Source/Admissions Automations`  
  Admissions workbook generator script (`createAdmissionsWorkbook`).
- `Source/appsscript.json` and `Source/Result.js`  
  Legacy/root-level scripts kept in repo.

## Current Clasp Target

The active clasp root is:

`Source\certificate scripts`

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
5. Confirm it creates a brand-new spreadsheet with:
   - `Application sheet`
   - `Payment sheet`
   - `Attendance List`
   - `Punctiality`
   - `Assessment Submission`
   - `Assessment Score`
   - `Classwork`

The current workbook remains unchanged.
