const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadAppsScript } = require('./apps-script-loader');
const { FakeSheet, FakeWorkbook } = require('./fake-spreadsheet');

const sourcePath = path.join(__dirname, '..', 'Source', '7 - Payment Status Automation.js');
const { exports: api } = loadAppsScript(sourcePath, `({
  PAYMENT_STATUS_HEADERS: typeof PAYMENT_STATUS_HEADERS === 'undefined' ? undefined : PAYMENT_STATUS_HEADERS,
  paymentStatusResolveApplicationColumns_: typeof paymentStatusResolveApplicationColumns_ === 'undefined' ? undefined : paymentStatusResolveApplicationColumns_,
  paymentStatusEnsureSheet_: typeof paymentStatusEnsureSheet_ === 'undefined' ? undefined : paymentStatusEnsureSheet_,
  paymentStatusRecordFromApplicationRow_: typeof paymentStatusRecordFromApplicationRow_ === 'undefined' ? undefined : paymentStatusRecordFromApplicationRow_,
  paymentStatusUpsertRecord_: typeof paymentStatusUpsertRecord_ === 'undefined' ? undefined : paymentStatusUpsertRecord_,
  paymentStatusApplyCalculationFormulas_: typeof paymentStatusApplyCalculationFormulas_ === 'undefined' ? undefined : paymentStatusApplyCalculationFormulas_,
})`);

const expectedHeaders = [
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

test('creates Payment Status with the approved headers', () => {
  const workbook = new FakeWorkbook();
  const sheet = api.paymentStatusEnsureSheet_(workbook);

  assert.deepEqual(sheet.values[0], expectedHeaders);
  assert.equal(sheet.frozenRows, 1);
});

test('repairs headers without clearing existing payment rows', () => {
  const existingRow = ['student@example.com', 'Student', '0801', 175000, 87500];
  const sheet = new FakeSheet('Payment Status', [['Old Header'], existingRow]);
  const workbook = new FakeWorkbook([sheet]);

  api.paymentStatusEnsureSheet_(workbook);

  assert.deepEqual(sheet.values[0], expectedHeaders);
  assert.deepEqual(sheet.values[1].slice(0, 5), existingRow);
});

test('resolves an Email-first Application layout and preserves displayed phone and payment information', () => {
  const headers = [
    'Email', 'Name', 'Phone Number', 'Assessment Status', 'Admission Status',
    'Payment Status', 'Notes', 'Amount Paid', 'Date paid',
  ];
  const values = ['student@example.com', 'Student Name', 8012345678, 'Done', 'Admitted', 'Paid', '', 87500, new Date('2026-07-07T00:00:00Z')];
  const displayValues = ['student@example.com', 'Student Name', '08012345678', 'Done', 'Admitted', 'Paid', '', '87,500.00', 'July 7 (Paystack)'];
  const columns = api.paymentStatusResolveApplicationColumns_(headers);

  const record = api.paymentStatusRecordFromApplicationRow_(values, displayValues, columns);

  assert.deepEqual({ ...record }, {
    email: 'student@example.com',
    name: 'Student Name',
    phone: '08012345678',
    paymentStatus: 'Paid',
    amountPaid: 87500,
    paymentInfo: 'July 7 (Paystack)',
  });
});

test('throws a clear error when a required Application header is missing', () => {
  assert.throws(
    () => api.paymentStatusResolveApplicationColumns_(['Email', 'Name']),
    /missing required column.*Phone Number.*Payment Status.*Amount Paid.*Date paid/i
  );
});

test('creates one payment record with first payment details', () => {
  const sheet = new FakeSheet('Payment Status', [expectedHeaders]);
  const result = api.paymentStatusUpsertRecord_(sheet, {
    email: 'student@example.com',
    name: 'Student Name',
    phone: '08012345678',
    amountPaid: 87500,
    paymentInfo: 'July 7 (Paystack)',
  });

  assert.equal(result, 'created');
  assert.equal(sheet.values.length, 2);
  assert.equal(sheet.values[1][0], 'student@example.com');
  assert.equal(sheet.values[1][3], 175000);
  assert.equal(sheet.values[1][4], 87500);
  assert.equal(sheet.values[1][9], 'July 7 (Paystack)');
});

test('updates by normalized email without duplicating or clearing later installments', () => {
  const sheet = new FakeSheet('Payment Status', [
    expectedHeaders,
    ['student@example.com', 'Old Name', '1', 175000, 50000, 50000, 25000, '', '', 'Old info'],
  ]);

  const result = api.paymentStatusUpsertRecord_(sheet, {
    email: ' Student@Example.com ',
    name: 'Correct Name',
    phone: '2',
    amountPaid: 60000,
    paymentInfo: 'Corrected info',
  });

  assert.equal(result, 'updated');
  assert.equal(sheet.values.length, 2);
  assert.equal(sheet.values[1][1], 'Correct Name');
  assert.deepEqual(sheet.values[1].slice(4, 7), [60000, 50000, 25000]);
  assert.equal(sheet.values[1][9], 'Corrected info');
});

test('writes pending and payment type formulas for the payment row', () => {
  const sheet = new FakeSheet('Payment Status', [
    expectedHeaders,
    ['student@example.com', 'Student', '0801', 175000, 87500, '', '', '', '', 'July 7'],
  ]);

  api.paymentStatusApplyCalculationFormulas_(sheet, 2);

  assert.equal(sheet.formulas.H2, '=MAX(D2-SUM(E2:G2),0)');
  assert.equal(sheet.formulas.I2, '=IF(SUM(E2:G2)>=D2,"Full Payment","Partial Payment")');
});

test('migrates Name-first rows and consolidates duplicate emails without losing installments', () => {
  const sheet = new FakeSheet('Payment Status', [
    expectedHeaders,
    [
      'Student Legacy', 'student@example.com', '0801', 175000,
      87500, 50000, '', 37500, 'Partial Payment', '',
    ],
    [
      'student@example.com', 'Student Correct', '0802', 175000,
      90000, '', 25000, 60000, 'Partial Payment', 'July 7 (Paystack)',
    ],
    [
      'unique@example.com', 'Unique Student', '0803', 175000,
      175000, '', '', 0, 'Full Payment', 'July 8',
    ],
  ]);
  const workbook = new FakeWorkbook([sheet]);

  api.paymentStatusEnsureSheet_(workbook);

  assert.equal(sheet.getLastRow(), 3);
  assert.deepEqual(sheet.values[1].slice(0, 7), [
    'student@example.com', 'Student Correct', '0802', 175000,
    90000, 50000, 25000,
  ]);
  assert.equal(sheet.values[1][9], 'July 7 (Paystack)');
  assert.equal(sheet.values[2][0], 'unique@example.com');
  assert.equal(sheet.formulas.H2, '=MAX(D2-SUM(E2:G2),0)');
  assert.equal(sheet.formulas.I2, '=IF(SUM(E2:G2)>=D2,"Full Payment","Partial Payment")');
});
