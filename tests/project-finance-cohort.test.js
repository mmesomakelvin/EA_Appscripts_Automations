const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadAppsScript } = require('./apps-script-loader');

const sourcePath = path.join(
  __dirname,
  '..',
  'projects',
  'project-finance-automations',
  'Source',
  'Code.js'
);

const { exports: api } = loadAppsScript(sourcePath, `({
  PROJECT_FINANCE_OUTPUT_HEADERS:
    typeof PROJECT_FINANCE_OUTPUT_HEADERS === 'undefined' ? undefined : PROJECT_FINANCE_OUTPUT_HEADERS,
  projectFinanceNormalizeEmail_:
    typeof projectFinanceNormalizeEmail_ === 'undefined' ? undefined : projectFinanceNormalizeEmail_,
  projectFinanceIsRedBackground_:
    typeof projectFinanceIsRedBackground_ === 'undefined' ? undefined : projectFinanceIsRedBackground_,
  projectFinanceBuildCohort2Rows_:
    typeof projectFinanceBuildCohort2Rows_ === 'undefined' ? undefined : projectFinanceBuildCohort2Rows_,
  projectFinanceSetupSheets_:
    typeof projectFinanceSetupSheets_ === 'undefined' ? undefined : projectFinanceSetupSheets_,
  projectFinanceRefresh_:
    typeof projectFinanceRefresh_ === 'undefined' ? undefined : projectFinanceRefresh_,
  onOpen: typeof onOpen === 'undefined' ? undefined : onOpen,
  setupProjectFinanceCohorts:
    typeof setupProjectFinanceCohorts === 'undefined' ? undefined : setupProjectFinanceCohorts,
  refreshProjectFinanceCohort2:
    typeof refreshProjectFinanceCohort2 === 'undefined' ? undefined : refreshProjectFinanceCohort2
})`);

const expectedHeaders = [
  'Email Address',
  'Full Name',
  'Email Address',
  'Phone Number (WhatsApp Enabled - Please include country code, e.g., +234XXXXXXXXXX)',
];

function makeWorkbook(initialSheets) {
  const workbook = {
    sheets: new Map(),
    getSheetByName(name) {
      return this.sheets.get(name) || null;
    },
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
    workbook: null,
    getName() {
      return this.name;
    },
    setName(newName) {
      this.workbook.sheets.delete(this.name);
      this.name = newName;
      this.workbook.sheets.set(newName, this);
      return this;
    },
    getLastRow() {
      return this.values.length;
    },
    getLastColumn() {
      return Math.max(1, ...this.values.map((row) => row.length));
    },
    setFrozenRows(count) {
      this.frozenRows = count;
      return this;
    },
    getDataRange() {
      return this.getRange(
        1,
        1,
        Math.max(this.values.length, 1),
        this.getLastColumn()
      );
    },
    getRange(row, column, numRows = 1, numColumns = 1) {
      const sheet = this;
      return {
        getDisplayValues() {
          return Array.from({ length: numRows }, (_, rowOffset) =>
            Array.from({ length: numColumns }, (_, columnOffset) =>
              String(
                sheet.values[row - 1 + rowOffset]?.[column - 1 + columnOffset] ?? ''
              )
            )
          );
        },
        getBackgrounds() {
          return Array.from({ length: numRows }, (_, rowOffset) =>
            Array.from({ length: numColumns }, (_, columnOffset) =>
              sheet.backgrounds[row - 1 + rowOffset]?.[column - 1 + columnOffset] ||
              '#ffffff'
            )
          );
        },
        clearContent() {
          sheet.values = [];
          return this;
        },
        setValues(newValues) {
          newValues.forEach((newRow, rowOffset) => {
            while (sheet.values.length < row + rowOffset) sheet.values.push([]);
            newRow.forEach((value, columnOffset) => {
              sheet.values[row - 1 + rowOffset][column - 1 + columnOffset] = value;
            });
          });
          return this;
        },
        setFontWeight() {
          return this;
        },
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

function loadPublicApi(workbook) {
  const ui = {
    alerts: [],
    menus: [],
    alert(message) {
      this.alerts.push(message);
    },
    createMenu(name) {
      const menu = {
        name,
        items: [],
        addItem(label, handler) {
          this.items.push({ label, handler });
          return this;
        },
        addToUi() {
          ui.menus.push(this);
          return this;
        },
      };
      return menu;
    },
  };
  const lock = {
    waitMilliseconds: null,
    released: false,
    tryLock(milliseconds) {
      this.waitMilliseconds = milliseconds;
      return true;
    },
    releaseLock() {
      this.released = true;
    },
  };
  const loaded = loadAppsScript(sourcePath, `({
    onOpen,
    setupProjectFinanceCohorts:
      typeof setupProjectFinanceCohorts === 'undefined' ? undefined : setupProjectFinanceCohorts,
    refreshProjectFinanceCohort2
  })`, {
    SpreadsheetApp: {
      getUi: () => ui,
      getActiveSpreadsheet: () => workbook,
    },
    LockService: {
      getDocumentLock: () => lock,
    },
  });
  return { api: loaded.exports, ui, lock };
}

test('normalizes email case and whitespace for reliable identity matching', () => {
  assert.equal(
    api.projectFinanceNormalizeEmail_(' Student@Example.COM '),
    'student@example.com'
  );
});

test('recognizes red shades without treating yellow blue or white as red', () => {
  assert.equal(api.projectFinanceIsRedBackground_('#ff0000'), true);
  assert.equal(api.projectFinanceIsRedBackground_('#e06666'), true);
  assert.equal(api.projectFinanceIsRedBackground_('#ffff00'), false);
  assert.equal(api.projectFinanceIsRedBackground_('#c9daf8'), false);
  assert.equal(api.projectFinanceIsRedBackground_('#ffffff'), false);
});

test('copies four approved columns while excluding red paid duplicate and missing-email rows', () => {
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

  const result = api.projectFinanceBuildCohort2Rows_(
    values,
    backgrounds,
    [' PAID@example.com ']
  );

  assert.deepEqual(
    Array.from(result.rows, (row) => Array.from(row)),
    [['eligible@example.com', 'Eligible', 'other@example.com', '+2341']]
  );
  assert.deepEqual({ ...result.counts }, {
    imported: 1,
    red: 1,
    paid: 1,
    duplicate: 1,
    missingEmail: 1,
  });
});

test('setup renames Paid and creates Cohort 2 only once', () => {
  const workbook = makeWorkbook({
    Paid: [[], ['Student', 'paid@example.com', '0801', 500000]],
  });

  assert.deepEqual(
    { ...api.projectFinanceSetupSheets_(workbook) },
    { renamed: true, created: true }
  );
  assert.equal(workbook.getSheetByName('Paid'), null);
  assert.ok(workbook.getSheetByName('Cohort 1'));
  assert.ok(workbook.getSheetByName('Cohort 2'));
  assert.deepEqual(
    { ...api.projectFinanceSetupSheets_(workbook) },
    { renamed: false, created: false }
  );
});

test('setup rejects conflicting or missing payment tabs without overwriting sheets', () => {
  const conflict = makeWorkbook({ Paid: [], 'Cohort 1': [] });
  assert.throws(
    () => api.projectFinanceSetupSheets_(conflict),
    /both Paid and Cohort 1/i
  );
  assert.ok(conflict.getSheetByName('Paid'));
  assert.ok(conflict.getSheetByName('Cohort 1'));

  const missing = makeWorkbook({ 'Form Responses 1': [] });
  assert.throws(
    () => api.projectFinanceSetupSheets_(missing),
    /neither Paid nor Cohort 1/i
  );
});

test('refresh replaces Cohort 2 and preserves both source tabs', () => {
  const workbook = makeFinanceWorkbookFixture();
  const formBefore = JSON.stringify(workbook.getSheetByName('Form Responses 1').values);
  const cohort1Before = JSON.stringify(workbook.getSheetByName('Cohort 1').values);

  const result = api.projectFinanceRefresh_(workbook);

  assert.deepEqual({ ...result.counts }, {
    imported: 1,
    red: 1,
    paid: 1,
    duplicate: 0,
    missingEmail: 0,
  });
  assert.deepEqual(workbook.getSheetByName('Cohort 2').values, [
    expectedHeaders,
    ['eligible@example.com', 'Eligible', 'eligible@example.com', '+2341'],
  ]);
  assert.equal(workbook.getSheetByName('Cohort 2').frozenRows, 1);
  assert.equal(
    JSON.stringify(workbook.getSheetByName('Form Responses 1').values),
    formBefore
  );
  assert.equal(
    JSON.stringify(workbook.getSheetByName('Cohort 1').values),
    cohort1Before
  );
});

test('menu exposes setup and refresh controls with button-compatible handlers', () => {
  const workbook = makeFinanceWorkbookFixture();
  const publicApi = loadPublicApi(workbook);

  publicApi.api.onOpen();

  assert.equal(publicApi.ui.menus.length, 1);
  assert.equal(publicApi.ui.menus[0].name, 'Project Finance');
  assert.deepEqual(publicApi.ui.menus[0].items, [
    { label: 'Set Up Cohort Sheets', handler: 'setupProjectFinanceCohorts' },
    { label: 'Refresh Cohort 2', handler: 'refreshProjectFinanceCohort2' },
  ]);
});

test('public setup renames Paid, creates Cohort 2 and reports both actions', () => {
  const workbook = makeWorkbook({
    Paid: [[], ['Student', 'paid@example.com', '0801', 500000]],
  });
  const publicApi = loadPublicApi(workbook);

  publicApi.api.setupProjectFinanceCohorts();

  assert.equal(workbook.getSheetByName('Paid'), null);
  assert.ok(workbook.getSheetByName('Cohort 1'));
  assert.ok(workbook.getSheetByName('Cohort 2'));
  assert.match(publicApi.ui.alerts[0], /Paid was renamed to Cohort 1/i);
  assert.match(publicApi.ui.alerts[0], /Cohort 2 was created/i);
});

test('public refresh waits for a document lock, reports counts and releases the lock', () => {
  const workbook = makeFinanceWorkbookFixture();
  const publicApi = loadPublicApi(workbook);

  publicApi.api.refreshProjectFinanceCohort2();

  assert.equal(publicApi.lock.waitMilliseconds, 30000);
  assert.equal(publicApi.lock.released, true);
  assert.match(publicApi.ui.alerts[0], /Imported: 1/);
  assert.match(publicApi.ui.alerts[0], /red: 1/i);
  assert.match(publicApi.ui.alerts[0], /paid: 1/i);
});
