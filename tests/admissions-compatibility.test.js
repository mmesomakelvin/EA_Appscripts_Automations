const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadAppsScript, loadAppsScripts } = require('./apps-script-loader');
const { FakeSheet, FakeWorkbook } = require('./fake-spreadsheet');

const sourcePath = path.join(__dirname, '..', 'Source', '2 - Admissions Workbook Builder.js');
const { exports: api } = loadAppsScript(sourcePath, `({
  ADMISSIONS_SHEETS,
  ADMISSIONS_APPLICATION_HEADERS: typeof ADMISSIONS_APPLICATION_HEADERS === 'undefined' ? undefined : ADMISSIONS_APPLICATION_HEADERS,
  admissionsResolveTemplateHeaders_: typeof admissionsResolveTemplateHeaders_ === 'undefined' ? undefined : admissionsResolveTemplateHeaders_,
  admissionsSyncEligibleLeads_,
})`);

test('Application template defaults to Email-first order', () => {
  const headers = [...api.admissionsResolveTemplateHeaders_([], true)];

  assert.deepEqual(headers.slice(0, 3), ['Email', 'Name', 'Phone Number']);
  assert.deepEqual(headers.slice(-2), ['Sept 5 Availability', 'Sept 5 Reminder Status']);
  assert.equal(headers.filter((header) => header === 'Admission Email Status').length, 1);
});

test('Application template preserves existing Email-first columns and extras', () => {
  const existing = [
    'Email', 'Name', 'Phone Number', 'Assessment Status', 'Admission Status',
    'Payment Status', 'Notes', 'Amount Paid', 'Date paid', 'Cohort Welcome Email Status',
  ];

  assert.deepEqual(
    [...api.admissionsResolveTemplateHeaders_(existing, false)],
    [...existing, 'Admission Email Status', 'Sept 5 Availability', 'Sept 5 Reminder Status']
  );
});

test('Application template appends the Sept 5 campaign control headers exactly once', () => {
  const headers = [...api.admissionsResolveTemplateHeaders_([], true)];

  assert.deepEqual(headers.slice(-2), ['Sept 5 Availability', 'Sept 5 Reminder Status']);
  assert.equal(headers.filter((header) => header === 'Sept 5 Availability').length, 1);
  assert.equal(headers.filter((header) => header === 'Sept 5 Reminder Status').length, 1);
});

test('admissions sync respects Email-first layout and excludes Payment Status emails', () => {
  const sourceApplication = new FakeSheet('Application sheet', [
    ['Email', 'Name', 'Phone Number', 'Notes'],
    ['paid@example.com', 'Already Paid', '0801', ''],
    ['new@example.com', 'New Student', '0802', ''],
  ]);
  const sourcePayments = new FakeSheet('Payment Status', [
    ['Email', 'Name'],
    ['paid@example.com', 'Already Paid'],
  ]);
  const sourceWorkbook = new FakeWorkbook([sourceApplication, sourcePayments]);

  const targetApplication = new FakeSheet('Application sheet', [[
    'Email', 'Name', 'Phone Number', 'Assessment Status', 'Admission Status',
    'Payment Status', 'Notes', 'Amount Paid', 'Date paid',
  ]]);
  const targetWorkbook = new FakeWorkbook([targetApplication]);

  const result = api.admissionsSyncEligibleLeads_(sourceWorkbook, targetWorkbook, {
    replaceTargetData: false,
  });

  assert.deepEqual({ ...result }, { scanned: 2, imported: 1, skipped: 1 });
  assert.deepEqual(targetApplication.values[1].slice(0, 3), [
    'new@example.com', 'New Student', '0802',
  ]);
  assert.equal(api.ADMISSIONS_SHEETS.PAYMENT, 'Payment Status');
});

test('admissions workbook setup initializes Payment Status with approved headers', () => {
  const paymentAutomationPath = path.join(
    __dirname,
    '..',
    'Source',
    '7 - Payment Status Automation.js'
  );
  const { exports: combined } = loadAppsScripts(
    [paymentAutomationPath, sourcePath],
    `({ admissionsCreateOtherSheets_ })`
  );
  const workbook = new FakeWorkbook();

  combined.admissionsCreateOtherSheets_(workbook);

  assert.deepEqual(workbook.getSheetByName('Payment Status').values[0], [
    'Email', 'Name', 'Phone Number', 'Amount Payable', '1st Payment',
    '2nd Payment', '3rd Payment', 'Amount Pending', 'Payment Type',
    'Payment Date/Information',
  ]);
});
