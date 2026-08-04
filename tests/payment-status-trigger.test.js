const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadAppsScript, loadAppsScripts } = require('./apps-script-loader');
const { FakeSheet, FakeWorkbook } = require('./fake-spreadsheet');

class FakeMenu {
  constructor(title) {
    this.title = title;
    this.items = [];
    this.subMenus = [];
  }

  addItem(label, functionName) {
    this.items.push({ label, functionName });
    return this;
  }

  addSubMenu(menu) {
    this.subMenus.push(menu);
    return this;
  }

  addToUi() { return this; }
}

class FakeUi {
  constructor() { this.menus = []; }

  createMenu(title) {
    const menu = new FakeMenu(title);
    this.menus.push(menu);
    return menu;
  }
}

const applicationHeaders = [
  'Email',
  'Name',
  'Phone Number',
  'Assessment Status',
  'Admission Status',
  'Payment Status',
  'Notes',
  'Amount Paid',
  'Date paid',
];

const paymentHeaders = [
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

function applicationRow(email, status, amount, paymentInfo, name = 'Student') {
  return [email, name, '08012345678', 'Done', 'Admitted', status, '', amount, paymentInfo];
}

function editEvent(workbook, sheet, row, column, numRows = 1, numColumns = 1) {
  return {
    source: workbook,
    range: sheet.getRange(row, column, numRows, numColumns),
  };
}

let activeWorkbook = null;
const sourcePath = path.join(__dirname, '..', 'Source', '7 - Payment Status Automation.js');
const { exports: api } = loadAppsScript(sourcePath, `({
  paymentStatusHandleEdit_: typeof paymentStatusHandleEdit_ === 'undefined' ? undefined : paymentStatusHandleEdit_,
  paymentStatusSyncApplicationRows_: typeof paymentStatusSyncApplicationRows_ === 'undefined' ? undefined : paymentStatusSyncApplicationRows_,
  syncExistingPayments: typeof syncExistingPayments === 'undefined' ? undefined : syncExistingPayments,
})`, {
  SpreadsheetApp: {
    getActiveSpreadsheet: () => activeWorkbook,
  },
  LockService: {
    getDocumentLock: () => ({
      waitLock() {},
      releaseLock() {},
    }),
  },
});

test('does nothing until Paid, amount, and payment information all exist', () => {
  const application = new FakeSheet('Application sheet', [
    applicationHeaders,
    applicationRow('student@example.com', 'Paid', '', ''),
  ]);
  const workbook = new FakeWorkbook([application]);

  const result = api.paymentStatusHandleEdit_(editEvent(workbook, application, 2, 6));

  assert.deepEqual(
    { ...result },
    { created: 0, updated: 0, skipped: 1, invalid: 0, corrected: 0 }
  );
  assert.equal(workbook.getSheetByName('Payment Status').values.length, 1);
});

test('syncs automatically after the last required field is edited', () => {
  const application = new FakeSheet('Application sheet', [
    applicationHeaders,
    applicationRow('student@example.com', 'Paid', 87500, 'July 7 (Paystack)'),
  ]);
  const workbook = new FakeWorkbook([application]);

  const result = api.paymentStatusHandleEdit_(editEvent(workbook, application, 2, 9));

  assert.deepEqual(
    { ...result },
    { created: 1, updated: 0, skipped: 0, invalid: 0, corrected: 0 }
  );
  const payment = workbook.getSheetByName('Payment Status');
  assert.equal(payment.values.length, 2);
  assert.equal(payment.values[1][0], 'student@example.com');
  assert.equal(payment.values[1][4], 87500);
});

test('identity edit corrects a reversed eligible row and synchronizes its payment', () => {
  const application = new FakeSheet('Application sheet', [
    applicationHeaders,
    applicationRow('MMESOMA', 'Paid', 87500, '2026-07-28', 'MMESOMAKELVIN@GMAIL.COM'),
  ]);
  const workbook = new FakeWorkbook([application]);

  const result = api.paymentStatusHandleEdit_(editEvent(workbook, application, 2, 2));

  assert.deepEqual(application.values[1].slice(0, 2), [
    'MMESOMAKELVIN@GMAIL.COM',
    'MMESOMA',
  ]);
  assert.deepEqual({ ...result }, {
    created: 1,
    updated: 0,
    skipped: 0,
    invalid: 0,
    corrected: 1,
  });
  const payment = workbook.getSheetByName('Payment Status');
  assert.equal(payment.values[1][0], 'mmesomakelvin@gmail.com');
  assert.equal(payment.values[1][1], 'MMESOMA');
  assert.equal(payment.values[1][4], 87500);
});

test('pasted identity range corrects only safely reversed Application rows', () => {
  const rows = [
    applicationRow('Name One', 'Paid', 50000, 'July 1', 'one@example.com'),
    applicationRow('two@example.com', 'Not Paid', '', '', 'Two'),
    applicationRow('first@example.com', 'Not Paid', '', '', 'second@example.com'),
    applicationRow('Name Four', 'Not Paid', '', '', 'Four'),
  ];
  const originalTails = rows.map((row) => row.slice(2));
  const application = new FakeSheet('Application sheet', [applicationHeaders, ...rows]);
  const workbook = new FakeWorkbook([application]);

  const result = api.paymentStatusHandleEdit_(
    editEvent(workbook, application, 2, 1, rows.length, 2)
  );

  assert.deepEqual(application.values[1].slice(0, 2), ['one@example.com', 'Name One']);
  assert.deepEqual(application.values[2].slice(0, 2), ['two@example.com', 'Two']);
  assert.deepEqual(application.values[3].slice(0, 2), [
    'first@example.com',
    'second@example.com',
  ]);
  assert.deepEqual(application.values[4].slice(0, 2), ['Name Four', 'Four']);
  application.values.slice(1).forEach((row, index) => {
    assert.deepEqual(row.slice(2), originalTails[index]);
  });
  assert.deepEqual({ ...result }, {
    created: 1,
    updated: 0,
    skipped: 3,
    invalid: 0,
    corrected: 1,
  });
});

test('backfill corrects a reversed identity once and reuses its Payment Status row', () => {
  const application = new FakeSheet('Application sheet', [
    applicationHeaders,
    applicationRow('MMESOMA', 'Paid', 87500, '2026-07-28', 'MMESOMAKELVIN@GMAIL.COM'),
  ]);
  const workbook = new FakeWorkbook([application]);

  const first = api.paymentStatusSyncApplicationRows_(workbook, null);
  const second = api.paymentStatusSyncApplicationRows_(workbook, null);

  assert.deepEqual(application.values[1].slice(0, 2), [
    'MMESOMAKELVIN@GMAIL.COM',
    'MMESOMA',
  ]);
  assert.deepEqual({ ...first }, {
    created: 1,
    updated: 0,
    skipped: 0,
    invalid: 0,
    corrected: 1,
  });
  assert.deepEqual({ ...second }, {
    created: 0,
    updated: 1,
    skipped: 0,
    invalid: 0,
    corrected: 0,
  });
  const payment = workbook.getSheetByName('Payment Status');
  assert.equal(payment.getLastRow(), 2);
  assert.equal(payment.values[1][0], 'mmesomakelvin@gmail.com');
});

test('handles an edit spanning multiple Application rows', () => {
  const application = new FakeSheet('Application sheet', [
    applicationHeaders,
    applicationRow('a@example.com', 'Paid', 50000, 'July 1', 'A'),
    applicationRow('b@example.com', 'Paid', 75000, 'July 2', 'B'),
    applicationRow('c@example.com', 'Not Paid', '', '', 'C'),
  ]);
  const workbook = new FakeWorkbook([application]);

  const result = api.paymentStatusHandleEdit_(editEvent(workbook, application, 2, 6, 3, 3));

  assert.deepEqual(
    { ...result },
    { created: 2, updated: 0, skipped: 1, invalid: 0, corrected: 0 }
  );
  assert.equal(workbook.getSheetByName('Payment Status').values.length, 3);
});

test('backfill reports created updated skipped and invalid rows', () => {
  const application = new FakeSheet('Application sheet', [
    applicationHeaders,
    applicationRow('existing@example.com', 'Paid', 60000, 'Corrected', 'Existing'),
    applicationRow('new1@example.com', 'Paid', 87500, 'July 2', 'New 1'),
    applicationRow('new2@example.com', 'Paid', 175000, 'July 3', 'New 2'),
    applicationRow('skip1@example.com', 'Not Paid', '', '', 'Skip 1'),
    applicationRow('skip2@example.com', 'Paid', '', 'July 5', 'Skip 2'),
    applicationRow('skip3@example.com', 'Paid', 50000, '', 'Skip 3'),
    applicationRow('', 'Paid', 50000, 'July 7', 'Invalid'),
  ]);
  const payment = new FakeSheet('Payment Status', [
    paymentHeaders,
    ['existing@example.com', 'Old', '1', 175000, 50000, 25000, '', '', '', 'Old'],
  ]);
  const workbook = new FakeWorkbook([application, payment]);

  const result = api.paymentStatusSyncApplicationRows_(workbook, null);

  assert.deepEqual(
    { ...result },
    { created: 2, updated: 1, skipped: 3, invalid: 1, corrected: 0 }
  );
  assert.equal(payment.values.length, 4);
  assert.equal(payment.values[1][5], 25000);
});

test('changing Application status away from Paid does not delete payment history', () => {
  const application = new FakeSheet('Application sheet', [
    applicationHeaders,
    applicationRow('student@example.com', 'Not Paid', 87500, 'July 7'),
  ]);
  const payment = new FakeSheet('Payment Status', [
    paymentHeaders,
    ['student@example.com', 'Student', '1', 175000, 87500, '', '', '', '', 'July 7'],
  ]);
  const workbook = new FakeWorkbook([application, payment]);

  const result = api.paymentStatusHandleEdit_(editEvent(workbook, application, 2, 6));

  assert.deepEqual(
    { ...result },
    { created: 0, updated: 0, skipped: 1, invalid: 0, corrected: 0 }
  );
  assert.equal(payment.values.length, 2);
});

test('editing an installment restores the calculation formulas', () => {
  const payment = new FakeSheet('Payment Status', [
    paymentHeaders,
    ['student@example.com', 'Student', '1', 175000, 87500, 87500, '', '', '', 'July 7'],
  ]);
  const workbook = new FakeWorkbook([payment]);

  const result = api.paymentStatusHandleEdit_(editEvent(workbook, payment, 2, 6));

  assert.equal(result, null);
  assert.equal(payment.formulas.H2, '=MAX(D2-SUM(E2:G2),0)');
  assert.equal(payment.formulas.I2, '=IF(SUM(E2:G2)>=D2,"Full Payment","Partial Payment")');
});

test('clearing a Payment Status record does not restore formulas on the empty row', () => {
  const payment = new FakeSheet('Payment Status', [
    paymentHeaders,
    ['student@example.com', 'Student', '1', 175000, 87500, '', '', '', '', 'July 7'],
  ]);
  const workbook = new FakeWorkbook([payment]);
  payment.getRange(2, 1, 1, paymentHeaders.length).clearContent();

  const result = api.paymentStatusHandleEdit_(
    editEvent(workbook, payment, 2, 1, 1, paymentHeaders.length)
  );

  assert.equal(result, null);
  assert.equal(payment.readCell_(2, 8), '');
  assert.equal(payment.readCell_(2, 9), '');
  assert.equal(payment.formulas.H2, undefined);
  assert.equal(payment.formulas.I2, undefined);
});

test('ignores unrelated sheets, header edits, and unrelated Application columns', () => {
  const application = new FakeSheet('Application sheet', [
    applicationHeaders,
    applicationRow('student@example.com', 'Paid', 87500, 'July 7'),
  ]);
  const other = new FakeSheet('Attendance List', [['Name'], ['Student']]);
  const workbook = new FakeWorkbook([application, other]);

  assert.equal(api.paymentStatusHandleEdit_(editEvent(workbook, other, 2, 1)), null);
  assert.equal(api.paymentStatusHandleEdit_(editEvent(workbook, application, 1, 6)), null);
  assert.equal(api.paymentStatusHandleEdit_(editEvent(workbook, application, 2, 3)), null);
  assert.equal(workbook.getSheetByName('Payment Status'), null);
});

test('public backfill command returns a summary and displays it to the operator', () => {
  const application = new FakeSheet('Application sheet', [
    applicationHeaders,
    applicationRow('student@example.com', 'Paid', 175000, 'July 7'),
  ]);
  activeWorkbook = new FakeWorkbook([application]);

  const result = api.syncExistingPayments();

  assert.deepEqual(
    { ...result },
    { created: 1, updated: 0, skipped: 0, invalid: 0, corrected: 0 }
  );
  assert.equal(activeWorkbook.toasts.length, 1);
  assert.match(activeWorkbook.toasts[0].message, /1 created, 0 updated, 0 skipped, 0 invalid/);
});

test('sync repairs a swapped duplicate and does not recreate it from an invalid Application email', () => {
  const application = new FakeSheet('Application sheet', [
    applicationHeaders,
    applicationRow('mmesoma', 'Paid', 95000, '2026-07-28', 'mmesomakelvin@gmail.com'),
  ]);
  const payment = new FakeSheet('Payment Status', [
    paymentHeaders,
    ['mmesomakelvin@gmail.com', 'mmesoma', '903333', 175000, 95000, '', '', 80000, 'Partial Payment', '2026-07-28'],
    ['mmesoma', 'mmesomakelvin@gmail.com', '903333', 175000, 95000, '', '', 80000, 'Partial Payment', '2026-07-28'],
  ]);
  const workbook = new FakeWorkbook([application, payment]);

  const result = api.paymentStatusSyncApplicationRows_(workbook, null);

  assert.deepEqual(
    { ...result },
    { created: 0, updated: 1, skipped: 0, invalid: 0, corrected: 1 }
  );
  assert.deepEqual(application.values[1].slice(0, 2), [
    'mmesomakelvin@gmail.com',
    'mmesoma',
  ]);
  assert.equal(payment.getLastRow(), 2);
  assert.equal(payment.values[1][0], 'mmesomakelvin@gmail.com');
  assert.equal(payment.values[1][1], 'mmesoma');
});

test('Automations menu exposes the existing-payment sync control', () => {
  const ui = new FakeUi();
  const admissionsPath = path.join(__dirname, '..', 'Source', '2 - Admissions Workbook Builder.js');
  const { exports: admissions } = loadAppsScript(admissionsPath, `({ onOpen })`, {
    SpreadsheetApp: { getUi: () => ui },
  });

  admissions.onOpen();

  const automations = ui.menus.find((menu) => menu.title === 'Automations');
  const payments = automations.subMenus.find((menu) => menu.title === 'Payments');
  assert.deepEqual(payments.items, [
    { label: 'Sync Existing Payments', functionName: 'syncExistingPayments' },
  ]);
  const admissionsEmail = automations.subMenus.find(
    (menu) => menu.title === 'Admissions Email'
  );
  assert.deepEqual(admissionsEmail.items, [
    { label: 'Send TEST Admission Email', functionName: 'sendTestAdmissionEmail' },
    {
      label: 'Set Up Automatic Admission Emails',
      functionName: 'setupAutomaticAdmissionEmails',
    },
  ]);
});

test('Automations menu exposes the separate Sept 5 Reminder Campaign controls in order', () => {
  const ui = new FakeUi();
  const admissionsPath = path.join(__dirname, '..', 'Source', '2 - Admissions Workbook Builder.js');
  const { exports: admissions } = loadAppsScript(admissionsPath, `({ onOpen })`, {
    SpreadsheetApp: { getUi: () => ui },
  });

  admissions.onOpen();

  const automations = ui.menus.find((menu) => menu.title === 'Automations');
  const campaign = automations.subMenus.find(
    (menu) => menu.title === 'Sept 5 Reminder Campaign'
  );
  const expectedSetupLabel = 'Set Up Sept 5 Campaign \u2014 No Emails';
  assert.equal(campaign.items[2].label, expectedSetupLabel);
  assert.deepEqual(campaign.items.map((item) => [item.label, item.functionName]), [
    ['Preview All 9 Campaign Emails', 'previewSept5CampaignEmails'],
    ['Send TEST 9-Email Campaign', 'sendTestSept5CampaignEmails'],
    [expectedSetupLabel, 'setupSept5Campaign'],
    ['Activate LIVE Sept 5 Campaign', 'activateLiveSept5Campaign'],
    ['Pause Sept 5 Campaign', 'pauseSept5Campaign'],
    ['Run Due Reminders Now', 'runDueSept5CampaignEmails'],
  ]);
});

test('payment and admissions automations keep separate edit entry points', () => {
  const admissionEmailPath = path.join(
    __dirname,
    '..',
    'Source',
    '8 - Admissions Email Automation.js'
  );
  const { exports: combined } = loadAppsScripts(
    [sourcePath, admissionEmailPath],
    `({
      onEdit: typeof onEdit === 'undefined' ? undefined : onEdit,
      admissionEmailOnEdit: typeof admissionEmailOnEdit === 'undefined' ? undefined : admissionEmailOnEdit,
    })`
  );

  assert.equal(typeof combined.onEdit, 'function');
  assert.equal(typeof combined.admissionEmailOnEdit, 'function');
  assert.notEqual(combined.onEdit, combined.admissionEmailOnEdit);
});
