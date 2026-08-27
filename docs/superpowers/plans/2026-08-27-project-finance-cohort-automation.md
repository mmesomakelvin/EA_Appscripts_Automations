# Project Finance Cohort Automation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and deploy a separate Project Finance Apps Script that renames `Paid` to `Cohort 1` and rebuilds `Cohort 2` from eligible `Form Responses 1` applicants.

**Architecture:** Store Project Finance as an isolated clasp package under `projects/project-finance-automations`, leaving the Data School root clasp configuration untouched. Keep selection rules in pure helper functions for dependency-free Node testing, then wrap them with small Google Sheets menu, setup and refresh functions.

**Tech Stack:** Google Apps Script V8, Google Sheets Spreadsheet service, clasp, Node.js built-in test runner, Git.

**Spec:** `docs/superpowers/specs/2026-08-27-project-finance-cohort-automation-design.md`

## Global Constraints

- Apps Script project ID is `1x06LwqrZbmsqx5CIBROOq6tM4DW_lw_IkoCkFU9l7248x90-gJYGIDRr`.
- Do not modify the root `.clasp.json` or deploy Project Finance files to the Data School Apps Script project.
- `Cohort 2` copies only source columns B, C, D and E from `Form Responses 1`.
- Exclude red-family rows; include yellow, blue and uncoloured rows; never copy source background colours.
- Exclude a response when either normalized form email occurs in `Cohort 1` column B.
- Refresh must rebuild `Cohort 2` without modifying `Form Responses 1` or `Cohort 1`.
- Repeated setup and refresh operations must be safe.
- Implement inline in the current session; do not dispatch subagents.

## File Structure

- Create `projects/project-finance-automations/.clasp.json`: isolated clasp target and source root.
- Create `projects/project-finance-automations/Source/appsscript.json`: Project Finance manifest.
- Create `projects/project-finance-automations/Source/Code.js`: menu, setup, refresh and pure eligibility helpers.
- Create `tests/project-finance-cohort.test.js`: Node tests for configuration-independent business rules and spreadsheet operations.
- Modify `README.md`: multi-project layout, Project Finance deployment, use, button and test instructions.

---

### Task 1: Isolated Project Package and Eligibility Rules

**Files:**
- Create: `projects/project-finance-automations/.clasp.json`
- Create: `projects/project-finance-automations/Source/appsscript.json`
- Create: `projects/project-finance-automations/Source/Code.js`
- Create: `tests/project-finance-cohort.test.js`

**Interfaces:**
- Consumes: form value rows shaped as `[timestamp, firstEmail, fullName, secondEmail, phone]`, parallel background rows and paid emails from `Cohort 1` column B.
- Produces: `projectFinanceNormalizeEmail_(value): string`, `projectFinanceIsRedBackground_(hex): boolean`, and `projectFinanceBuildCohort2Rows_(values, backgrounds, paidEmails): { rows: string[][], counts: object }`.

- [ ] **Step 1: Write failing tests for identity, colours, payment exclusion and output columns**

Create `tests/project-finance-cohort.test.js` with Node's built-in runner and the repository loader:

```javascript
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadAppsScript } = require('./apps-script-loader');

const sourcePath = path.join(
  __dirname, '..', 'projects', 'project-finance-automations', 'Source', 'Code.js'
);
const { exports: api } = loadAppsScript(sourcePath, `({
  PROJECT_FINANCE_OUTPUT_HEADERS,
  projectFinanceNormalizeEmail_,
  projectFinanceIsRedBackground_,
  projectFinanceBuildCohort2Rows_,
  projectFinanceSetupSheets_: typeof projectFinanceSetupSheets_ === 'undefined' ? undefined : projectFinanceSetupSheets_,
  projectFinanceRefresh_: typeof projectFinanceRefresh_ === 'undefined' ? undefined : projectFinanceRefresh_
})`);

test('normalizes email case and whitespace', () => {
  assert.equal(api.projectFinanceNormalizeEmail_(' Student@Example.COM '), 'student@example.com');
});

test('recognizes red shades without treating yellow blue or white as red', () => {
  assert.equal(api.projectFinanceIsRedBackground_('#ff0000'), true);
  assert.equal(api.projectFinanceIsRedBackground_('#e06666'), true);
  assert.equal(api.projectFinanceIsRedBackground_('#ffff00'), false);
  assert.equal(api.projectFinanceIsRedBackground_('#c9daf8'), false);
  assert.equal(api.projectFinanceIsRedBackground_('#ffffff'), false);
});

test('builds four-column output and excludes red paid duplicate and missing-email rows', () => {
  const values = [
    ['t1', 'eligible@example.com', 'Eligible', 'other@example.com', '+2341'],
    ['t2', 'red@example.com', 'Red', 'red2@example.com', '+2342'],
    ['t3', 'paid-alt@example.com', 'Paid', 'paid@example.com', '+2343'],
    ['t4', ' ELIGIBLE@example.com ', 'Duplicate', '', '+2344'],
    ['t5', '', 'Missing', '', '+2345'],
  ];
  const backgrounds = [
    Array(5).fill('#ffffff'),
    Array(5).fill('#e06666'),
    Array(5).fill('#ffff00'),
    Array(5).fill('#c9daf8'),
    Array(5).fill('#ffffff'),
  ];

  const result = api.projectFinanceBuildCohort2Rows_(values, backgrounds, [' PAID@example.com ']);

  assert.deepEqual(result.rows, [
    ['eligible@example.com', 'Eligible', 'other@example.com', '+2341'],
  ]);
  assert.deepEqual({ ...result.counts }, {
    imported: 1,
    red: 1,
    paid: 1,
    duplicate: 1,
    missingEmail: 1,
  });
});
```

- [ ] **Step 2: Run the focused test and verify the expected failure**

Run:

```powershell
node --test tests/project-finance-cohort.test.js
```

Expected: FAIL because `projects/project-finance-automations/Source/Code.js` does not exist.

- [ ] **Step 3: Create the isolated clasp configuration and manifest**

Create `projects/project-finance-automations/.clasp.json`:

```json
{
  "scriptId": "1x06LwqrZbmsqx5CIBROOq6tM4DW_lw_IkoCkFU9l7248x90-gJYGIDRr",
  "rootDir": "Source",
  "scriptExtensions": [".js", ".gs"],
  "htmlExtensions": [".html"],
  "jsonExtensions": [".json"],
  "filePushOrder": [],
  "skipSubdirectories": false
}
```

Create `projects/project-finance-automations/Source/appsscript.json`:

```json
{
  "timeZone": "Africa/Lagos",
  "dependencies": {},
  "exceptionLogging": "STACKDRIVER",
  "runtimeVersion": "V8"
}
```

- [ ] **Step 4: Implement the minimal pure selection helpers**

Create `projects/project-finance-automations/Source/Code.js` with these constants and helpers:

```javascript
var PROJECT_FINANCE_FORM_SHEET = 'Form Responses 1';
var PROJECT_FINANCE_PAID_SHEET = 'Paid';
var PROJECT_FINANCE_COHORT_1_SHEET = 'Cohort 1';
var PROJECT_FINANCE_COHORT_2_SHEET = 'Cohort 2';
var PROJECT_FINANCE_OUTPUT_HEADERS = [
  'Email Address',
  'Full Name',
  'Email Address',
  'Phone Number (WhatsApp Enabled - Please include country code, e.g., +234XXXXXXXXXX)'
];

function projectFinanceNormalizeEmail_(value) {
  return String(value == null ? '' : value).trim().toLowerCase();
}

function projectFinanceIsRedBackground_(hex) {
  var match = /^#([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!match) return false;
  var number = parseInt(match[1], 16);
  var red = ((number >> 16) & 255) / 255;
  var green = ((number >> 8) & 255) / 255;
  var blue = (number & 255) / 255;
  var max = Math.max(red, green, blue);
  var min = Math.min(red, green, blue);
  var delta = max - min;
  if (max < 0.6 || delta === 0 || delta / max < 0.25) return false;
  var hue;
  if (max === red) hue = 60 * (((green - blue) / delta) % 6);
  else if (max === green) hue = 60 * (((blue - red) / delta) + 2);
  else hue = 60 * (((red - green) / delta) + 4);
  if (hue < 0) hue += 360;
  return hue <= 15 || hue >= 345;
}

function projectFinanceBuildCohort2Rows_(values, backgrounds, paidEmails) {
  var paid = new Set((paidEmails || []).map(projectFinanceNormalizeEmail_).filter(Boolean));
  var seen = new Set();
  var rows = [];
  var counts = { imported: 0, red: 0, paid: 0, duplicate: 0, missingEmail: 0 };

  (values || []).forEach(function (row, index) {
    var rowBackgrounds = backgrounds && backgrounds[index] ? backgrounds[index] : [];
    if (rowBackgrounds.some(projectFinanceIsRedBackground_)) {
      counts.red++;
      return;
    }

    var firstEmail = projectFinanceNormalizeEmail_(row[1]);
    var secondEmail = projectFinanceNormalizeEmail_(row[3]);
    var identities = [secondEmail, firstEmail].filter(Boolean);
    if (!identities.length) {
      counts.missingEmail++;
      return;
    }
    if (identities.some(function (email) { return paid.has(email); })) {
      counts.paid++;
      return;
    }
    if (identities.some(function (email) { return seen.has(email); })) {
      counts.duplicate++;
      return;
    }

    rows.push([row[1], row[2], row[3], row[4]]);
    identities.forEach(function (email) { seen.add(email); });
    counts.imported++;
  });

  return { rows: rows, counts: counts };
}
```

- [ ] **Step 5: Run the focused test and verify it passes**

Run:

```powershell
node --test tests/project-finance-cohort.test.js
```

Expected: all Project Finance tests PASS.

- [ ] **Step 6: Commit the isolated package and pure rules**

```powershell
git add projects/project-finance-automations tests/project-finance-cohort.test.js
git commit -m "Add Project Finance cohort eligibility rules"
```

---

### Task 2: Safe Sheet Setup, Refresh and Menu Controls

**Files:**
- Modify: `projects/project-finance-automations/Source/Code.js`
- Modify: `tests/project-finance-cohort.test.js`

**Interfaces:**
- Consumes: `SpreadsheetApp.getActiveSpreadsheet()`, `LockService.getDocumentLock()` and helpers from Task 1.
- Produces: public button-compatible functions `setupProjectFinanceCohorts()` and `refreshProjectFinanceCohort2()`, plus `onOpen()` and testable helpers `projectFinanceSetupSheets_(spreadsheet)` and `projectFinanceRefresh_(spreadsheet)`.

- [ ] **Step 1: Add failing tests for setup safety and refresh integration**

Extend the test file with a focused fake workbook. Its exact interface is:

```javascript
function makeWorkbook(initialSheets) {
  const workbook = {
    sheets: new Map(),
    getSheetByName(name) { return this.sheets.get(name) || null; },
    insertSheet(name) {
      const sheet = makeSheet(name, []);
      sheet.workbook = this;
      this.sheets.set(name, sheet);
      return sheet;
    },
  };
  Object.entries(initialSheets).forEach(([name, fixture]) => {
    const values = Array.isArray(fixture) ? fixture : fixture.values;
    const backgrounds = Array.isArray(fixture) ? [] : fixture.backgrounds;
    const sheet = makeSheet(name, values, backgrounds);
    sheet.workbook = workbook;
    workbook.sheets.set(name, sheet);
  });
  return workbook;
}

function makeSheet(name, values, backgrounds = []) {
  return {
    name,
    values: values.map((row) => row.slice()),
    backgrounds: backgrounds.map((row) => row.slice()),
    frozenRows: 0,
    getName() { return this.name; },
    setName(newName) {
      this.workbook.sheets.delete(this.name);
      this.name = newName;
      this.workbook.sheets.set(newName, this);
      return this;
    },
    getLastRow() { return this.values.length; },
    getLastColumn() { return Math.max(1, ...this.values.map((row) => row.length)); },
    setFrozenRows(count) { this.frozenRows = count; },
    getDataRange() { return this.getRange(1, 1, Math.max(this.values.length, 1), this.getLastColumn()); },
    getRange(row, column, numRows = 1, numColumns = 1) {
      const sheet = this;
      return {
        getDisplayValues() {
          return Array.from({ length: numRows }, (_, r) =>
            Array.from({ length: numColumns }, (_, c) =>
              String(sheet.values[row - 1 + r]?.[column - 1 + c] ?? '')
            )
          );
        },
        getBackgrounds() {
          return Array.from({ length: numRows }, (_, r) =>
            Array.from({ length: numColumns }, (_, c) =>
              sheet.backgrounds[row - 1 + r]?.[column - 1 + c] || '#ffffff'
            )
          );
        },
        clearContent() { sheet.values = []; return this; },
        setValues(newValues) {
          newValues.forEach((newRow, r) => {
            while (sheet.values.length < row + r) sheet.values.push([]);
            newRow.forEach((value, c) => { sheet.values[row - 1 + r][column - 1 + c] = value; });
          });
          return this;
        },
        setFontWeight() { return this; },
      };
    },
  };
}

function makeFinanceWorkbookFixture() {
  return makeWorkbook({
    'Form Responses 1': {
      values: [
        ['Timestamp', 'Email Address', 'Full Name', 'Email Address', 'Phone Number'],
        ['t1', 'eligible@example.com', 'Eligible', 'eligible@example.com', '+2341'],
        ['t2', 'paid@example.com', 'Paid', 'paid@example.com', '+2342'],
        ['t3', 'red@example.com', 'Red', 'red@example.com', '+2343'],
      ],
      backgrounds: [
        Array(5).fill('#ffffff'),
        Array(5).fill('#ffff00'),
        Array(5).fill('#ffffff'),
        Array(5).fill('#e06666'),
      ],
    },
    'Cohort 1': [[], ['Paid Person', 'paid@example.com', '+2342', 500000]],
    'Cohort 2': [['Old heading'], ['old@example.com']],
  });
}
```

Add assertions that:

```javascript
test('setup renames Paid and creates Cohort 2 only once', () => {
  const workbook = makeWorkbook({ Paid: [[], ['Student', 'paid@example.com', '0801', 500000]] });
  assert.deepEqual({ ...api.projectFinanceSetupSheets_(workbook) }, { renamed: true, created: true });
  assert.equal(workbook.getSheetByName('Paid'), null);
  assert.ok(workbook.getSheetByName('Cohort 1'));
  assert.ok(workbook.getSheetByName('Cohort 2'));
  assert.deepEqual({ ...api.projectFinanceSetupSheets_(workbook) }, { renamed: false, created: false });
});

test('setup rejects simultaneous Paid and Cohort 1 tabs', () => {
  const workbook = makeWorkbook({ Paid: [], 'Cohort 1': [] });
  assert.throws(() => api.projectFinanceSetupSheets_(workbook), /both Paid and Cohort 1/i);
});

test('refresh replaces Cohort 2 and preserves source tabs', () => {
  const workbook = makeFinanceWorkbookFixture();
  const result = api.projectFinanceRefresh_(workbook);
  assert.equal(result.counts.imported, 1);
  assert.deepEqual(workbook.getSheetByName('Cohort 2').values, [
    api.PROJECT_FINANCE_OUTPUT_HEADERS,
    ['eligible@example.com', 'Eligible', 'eligible@example.com', '+2341'],
  ]);
  assert.deepEqual(workbook.getSheetByName('Cohort 1').values[1][1], 'paid@example.com');
});
```

- [ ] **Step 2: Run the focused test and verify the expected failures**

Run:

```powershell
node --test tests/project-finance-cohort.test.js
```

Expected: FAIL because setup and refresh helpers are not defined.

- [ ] **Step 3: Implement setup and refresh helpers**

Implement `projectFinanceSetupSheets_(spreadsheet)`:

```javascript
function projectFinanceSetupSheets_(spreadsheet) {
  var paid = spreadsheet.getSheetByName(PROJECT_FINANCE_PAID_SHEET);
  var cohort1 = spreadsheet.getSheetByName(PROJECT_FINANCE_COHORT_1_SHEET);
  if (paid && cohort1) {
    throw new Error('Both Paid and Cohort 1 exist. Resolve the duplicate tabs before setup.');
  }
  if (!paid && !cohort1) throw new Error('Neither Paid nor Cohort 1 exists.');

  var renamed = false;
  if (paid) {
    paid.setName(PROJECT_FINANCE_COHORT_1_SHEET);
    cohort1 = paid;
    renamed = true;
  }
  var cohort2 = spreadsheet.getSheetByName(PROJECT_FINANCE_COHORT_2_SHEET);
  var created = false;
  if (!cohort2) {
    cohort2 = spreadsheet.insertSheet(PROJECT_FINANCE_COHORT_2_SHEET);
    created = true;
  }
  return { renamed: renamed, created: created };
}
```

Implement `projectFinanceRefresh_(spreadsheet)`:

```javascript
function projectFinanceRefresh_(spreadsheet) {
  var formSheet = spreadsheet.getSheetByName(PROJECT_FINANCE_FORM_SHEET);
  var cohort1 = spreadsheet.getSheetByName(PROJECT_FINANCE_COHORT_1_SHEET);
  var cohort2 = spreadsheet.getSheetByName(PROJECT_FINANCE_COHORT_2_SHEET);
  if (!formSheet) throw new Error('Form Responses 1 was not found.');
  if (!cohort1) throw new Error('Cohort 1 was not found. Run Set Up Cohort Sheets first.');
  if (!cohort2) throw new Error('Cohort 2 was not found. Run Set Up Cohort Sheets first.');

  var paidRowCount = Math.max(cohort1.getLastRow() - 1, 0);
  var paidEmails = paidRowCount
    ? cohort1.getRange(2, 2, paidRowCount, 1).getDisplayValues().map(function (row) { return row[0]; })
    : [];
  var formRowCount = Math.max(formSheet.getLastRow() - 1, 0);
  var formValues = formRowCount
    ? formSheet.getRange(2, 1, formRowCount, 5).getDisplayValues()
    : [];
  var formBackgrounds = formRowCount
    ? formSheet.getRange(2, 1, formRowCount, Math.max(formSheet.getLastColumn(), 5)).getBackgrounds()
    : [];
  var result = projectFinanceBuildCohort2Rows_(formValues, formBackgrounds, paidEmails);

  cohort2.getDataRange().clearContent();
  cohort2.getRange(1, 1, 1, PROJECT_FINANCE_OUTPUT_HEADERS.length)
    .setValues([PROJECT_FINANCE_OUTPUT_HEADERS])
    .setFontWeight('bold');
  if (result.rows.length) {
    cohort2.getRange(2, 1, result.rows.length, PROJECT_FINANCE_OUTPUT_HEADERS.length)
      .setValues(result.rows);
  }
  cohort2.setFrozenRows(1);
  return result;
}
```

- [ ] **Step 4: Add public menu/button wrappers with locking and summaries**

Implement:

```javascript
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Project Finance')
    .addItem('Set Up Cohort Sheets', 'setupProjectFinanceCohorts')
    .addItem('Refresh Cohort 2', 'refreshProjectFinanceCohort2')
    .addToUi();
}
```

`setupProjectFinanceCohorts()` will call the setup helper and show whether each action was performed or already complete. `refreshProjectFinanceCohort2()` will acquire the document lock with `tryLock(30000)`, run refresh, show imported/red/paid/duplicate/missing-email counts, and always release the lock in `finally`.

Use these wrappers:

```javascript
function setupProjectFinanceCohorts() {
  try {
    var result = projectFinanceSetupSheets_(SpreadsheetApp.getActiveSpreadsheet());
    SpreadsheetApp.getUi().alert(
      'Project Finance setup complete.\n' +
      (result.renamed ? 'Paid was renamed to Cohort 1.\n' : 'Cohort 1 was already ready.\n') +
      (result.created ? 'Cohort 2 was created.' : 'Cohort 2 already existed.')
    );
  } catch (error) {
    SpreadsheetApp.getUi().alert('Setup stopped: ' + error.message);
    throw error;
  }
}

function refreshProjectFinanceCohort2() {
  var lock = LockService.getDocumentLock();
  if (!lock.tryLock(30000)) {
    SpreadsheetApp.getUi().alert('Another Cohort 2 refresh is running. Try again shortly.');
    return;
  }
  try {
    var result = projectFinanceRefresh_(SpreadsheetApp.getActiveSpreadsheet());
    var counts = result.counts;
    SpreadsheetApp.getUi().alert(
      'Cohort 2 refreshed.\n' +
      'Imported: ' + counts.imported + '\n' +
      'Excluded — red: ' + counts.red + '\n' +
      'Excluded — paid: ' + counts.paid + '\n' +
      'Excluded — duplicates: ' + counts.duplicate + '\n' +
      'Excluded — missing email: ' + counts.missingEmail
    );
  } catch (error) {
    SpreadsheetApp.getUi().alert('Refresh stopped: ' + error.message);
    throw error;
  } finally {
    lock.releaseLock();
  }
}
```

- [ ] **Step 5: Run the focused and complete test suites**

Run:

```powershell
node --test tests/project-finance-cohort.test.js
node --test tests/*.test.js
```

Expected: Project Finance tests PASS and the complete existing suite remains green.

- [ ] **Step 6: Commit the spreadsheet controls**

```powershell
git add projects/project-finance-automations/Source/Code.js tests/project-finance-cohort.test.js
git commit -m "Add Project Finance cohort sheet controls"
```

---

### Task 3: Documentation, Deployment and Git Synchronization

**Files:**
- Modify: `README.md`

**Interfaces:**
- Consumes: public functions `setupProjectFinanceCohorts` and `refreshProjectFinanceCohort2` from Task 2.
- Produces: operator instructions and verified clasp/Git deployment evidence.

- [ ] **Step 1: Update README for the multi-project repository**

Change the title to `EA Apps Script Automations`, document both clasp packages, and add a Project Finance section containing:

- Project path and script ID.
- `clasp.cmd status` and `clasp.cmd push` commands run from `projects/project-finance-automations`.
- Reload instructions for the **Project Finance** menu.
- Setup and refresh behaviour.
- The four copied source columns and all exclusion rules.
- How to assign `setupProjectFinanceCohorts` or `refreshProjectFinanceCohort2` to a Google Sheets drawing without parentheses.
- A manual test checklist including repeated-run safety and reconciliation counts.

- [ ] **Step 2: Verify source syntax, configuration and all tests**

Run:

```powershell
node --check projects/project-finance-automations/Source/Code.js
node --test tests/*.test.js
clasp.cmd status
```

Run `clasp.cmd status` from `projects/project-finance-automations` and verify that only `Source/Code.js` and `Source/appsscript.json` target script ID `1x06LwqrZbmsqx5CIBROOq6tM4DW_lw_IkoCkFU9l7248x90-gJYGIDRr`.

- [ ] **Step 3: Commit documentation**

```powershell
git add README.md docs/superpowers/plans/2026-08-27-project-finance-cohort-automation.md
git commit -m "Document Project Finance cohort automation"
```

- [ ] **Step 4: Push to the Project Finance Apps Script project**

From `projects/project-finance-automations`, run:

```powershell
clasp.cmd push
```

Expected: clasp reports `Code.js` and `appsscript.json` pushed to the Project Finance project. If clasp reports an intentional skip, inspect `.clasp.json` again before using `clasp.cmd push --force`.

- [ ] **Step 5: Push the Git branch and update the correctly named clone**

```powershell
git push origin agent/project-finance-automation
git -C C:\Users\okoro\Documents\EA_Appscripts_Automations pull --ff-only
```

Expected: GitHub and `C:\Users\okoro\Documents\EA_Appscripts_Automations` both point to the final verified commit with a clean working tree.

- [ ] **Step 6: Perform spreadsheet smoke test**

Reload the bound spreadsheet, run **Project Finance > Set Up Cohort Sheets**, then run **Project Finance > Refresh Cohort 2**. Confirm `Paid` was renamed, red and paid people are absent, yellow/blue/uncoloured eligible people are present, only four output columns exist, counts reconcile, and rerunning both commands does not create duplicates.
