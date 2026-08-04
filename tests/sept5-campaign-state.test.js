const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadAppsScript } = require('./apps-script-loader');
const { FakeSheet, FakeWorkbook } = require('./fake-spreadsheet');

const sourcePath = path.join(__dirname, '..', 'Source', '9 - Sept 5 Reminder Campaign.js');

function dataValidation(values) {
  return {
    requireValueInList(list) {
      values.push([...list]);
      return this;
    },
    setAllowInvalid() { return this; },
    build() { return { values: values.at(-1) }; },
  };
}

const validationValues = [];
const { exports: api } = loadAppsScript(sourcePath, `({
  SEPT5_CAMPAIGN_CONFIG,
  sept5CampaignResolveColumns_,
  sept5CampaignClassifyRow_,
  sept5CampaignBuildUniqueKey_,
  sept5CampaignEnsureApplicationControls_,
  sept5CampaignEnsureLogSheet_,
  sept5CampaignReadLogIndex_,
})`, {
  SpreadsheetApp: {
    newDataValidation() { return dataValidation(validationValues); },
  },
});

const APPLICATION_HEADERS = [
  'Email', 'Name', 'Assessment Status', 'Admission Status', 'Payment Status',
  'Admission Email Status', 'Sept 5 Availability', 'Sept 5 Reminder Status',
];

function validApplicationRow(overrides = {}) {
  return Object.assign({
    email: 'ada@example.com',
    name: 'Ada Lovelace',
    assessment: 'Done',
    admission: 'Admitted',
    payment: 'Not Paid',
    admissionEmailStatus: 'SENT on 2026-08-04 09:00:00',
    availability: '',
    reminder: '',
  }, overrides);
}

function toApplicationValues(row) {
  return [
    row.email, row.name, row.assessment, row.admission, row.payment,
    row.admissionEmailStatus, row.availability, row.reminder,
  ];
}

test('classifies only unpaid admitted students with an admission email as eligible', () => {
  const columns = api.sept5CampaignResolveColumns_(APPLICATION_HEADERS);
  const classify = (row) => api.sept5CampaignClassifyRow_(toApplicationValues(row), columns);

  assert.deepEqual({ ...classify(validApplicationRow()) }, { eligible: true, reason: 'eligible' });
  assert.equal(classify(validApplicationRow({ assessment: 'Pending' })).reason, 'assessment');
  assert.equal(classify(validApplicationRow({ admission: 'Pending' })).reason, 'admission');
  assert.equal(classify(validApplicationRow({ payment: 'Paid' })).reason, 'paid');
  assert.equal(classify(validApplicationRow({ payment: 'Partial' })).reason, 'partial');
  assert.equal(classify(validApplicationRow({ payment: '' })).reason, 'payment-status');
  assert.equal(classify(validApplicationRow({ admissionEmailStatus: '' })).reason, 'admission-email');
  assert.deepEqual(
    { ...classify(validApplicationRow({ admissionEmailStatus: 'PREVIOUSLY SENT before automation' })) },
    { eligible: true, reason: 'eligible' }
  );
  assert.equal(classify(validApplicationRow({ admissionEmailStatus: 'FAILED on 2026-08-04' })).reason, 'admission-email');
  assert.equal(classify(validApplicationRow({ admissionEmailStatus: 'NOT SENT' })).reason, 'admission-email');
  assert.equal(classify(validApplicationRow({ admissionEmailStatus: 'SENTINEL' })).reason, 'admission-email');
  assert.equal(classify(validApplicationRow({ admissionEmailStatus: 'Manual note' })).reason, 'admission-email');
  assert.equal(classify(validApplicationRow({ availability: 'Not Attending' })).reason, 'not-attending');
  assert.equal(classify(validApplicationRow({ email: 'Student Name' })).reason, 'invalid-email');
});

test('normalizes header and status comparisons while keeping confirmed and blank availability eligible', () => {
  const columns = api.sept5CampaignResolveColumns_([
    ' email ', ' NAME ', ' assessment status ', ' admission status ', ' payment status ',
    ' admission email status ', ' sept 5 availability ', ' sept 5 reminder status ',
  ]);
  const classify = (row) => api.sept5CampaignClassifyRow_(toApplicationValues(row), columns);

  assert.deepEqual({ ...classify(validApplicationRow({
    assessment: ' done ', admission: ' ADMITTED ', payment: ' not paid ',
    admissionEmailStatus: ' sent on 2026-08-04 ', availability: ' CONFIRMED ',
  })) }, { eligible: true, reason: 'eligible' });
  assert.deepEqual({ ...classify(validApplicationRow({ availability: '' })) }, { eligible: true, reason: 'eligible' });
  assert.equal(classify(validApplicationRow({ availability: ' not attending ' })).reason, 'not-attending');
  assert.throws(
    () => api.sept5CampaignResolveColumns_(['Email', 'Name']),
    /Missing required Application columns:.*Assessment Status.*Sept 5 Reminder Status/
  );
});

test('adds Application campaign controls once without altering existing cells', () => {
  const sheet = new FakeSheet('Application sheet', [
    ['Email', 'Name', 'Assessment Status', 'Admission Status', 'Payment Status', 'Admission Email Status'],
    ['ada@example.com', 'Ada', 'Done', 'Admitted', 'Not Paid', 'Sent'],
  ]);
  const originalRows = sheet.values.map((row) => [...row]);

  const columns = api.sept5CampaignEnsureApplicationControls_(sheet);

  assert.deepEqual(sheet.values[0], [...APPLICATION_HEADERS]);
  assert.deepEqual(sheet.getRange(2, 1, 1, APPLICATION_HEADERS.length).getValues()[0], [...originalRows[1], '', '']);
  assert.deepEqual({ ...columns }, {
    email: 0, name: 1, assessment: 2, admission: 3, payment: 4,
    admissionEmailStatus: 5, availability: 6, reminderStatus: 7,
  });
  assert.deepEqual(validationValues, [['Pending Response', 'Confirmed', 'Not Attending']]);
  assert.deepEqual(sheet.validationRules.G2, { values: ['Pending Response', 'Confirmed', 'Not Attending'] });

  api.sept5CampaignEnsureApplicationControls_(sheet);
  assert.equal(sheet.values[0].filter((header) => header === 'Sept 5 Availability').length, 1);
  assert.equal(sheet.values[0].filter((header) => header === 'Sept 5 Reminder Status').length, 1);
});

test('creates the exact campaign log schema and indexes its most recent duplicate result', () => {
  const workbook = new FakeWorkbook();
  const logSheet = api.sept5CampaignEnsureLogSheet_(workbook);
  const headers = [
    'Unique Key', 'Email', 'Name', 'Campaign Email Number',
    'Scheduled Date/Time', 'Actual Attempt Time', 'Result', 'Error',
  ];

  assert.equal(logSheet.getName(), 'Sept 5 Campaign Log');
  assert.deepEqual(logSheet.values[0], headers);
  assert.equal(logSheet.frozenRows, 1);
  assert.equal(logSheet.getRange(1, 1, 1, headers.length).getValues()[0].length, headers.length);

  logSheet.getRange(2, 1, 2, headers.length).setValues([
    ['ada@example.com|sept-5-2026|3', 'ada@example.com', 'Ada', 3, '', '', 'SENT', ''],
    ['ada@example.com|sept-5-2026|3', 'ada@example.com', 'Ada', 3, '', '', 'FAILED', 'Mailbox unavailable'],
  ]);
  const index = api.sept5CampaignReadLogIndex_(logSheet);

  assert.equal(api.sept5CampaignBuildUniqueKey_(' Student@Example.COM ', 3), 'student@example.com|sept-5-2026|3');
  assert.equal(index.size, 1);
  assert.deepEqual({ ...index.get('ada@example.com|sept-5-2026|3') }, {
    row: 3,
    result: 'FAILED',
  });
});
