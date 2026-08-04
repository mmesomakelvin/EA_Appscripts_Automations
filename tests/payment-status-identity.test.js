const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadAppsScript } = require('./apps-script-loader');
const { FakeSheet } = require('./fake-spreadsheet');

const sourcePath = path.join(__dirname, '..', 'Source', '7 - Payment Status Automation.js');
const { exports: api } = loadAppsScript(sourcePath, `({
  paymentStatusShouldSwapIdentity_: typeof paymentStatusShouldSwapIdentity_ === 'undefined'
    ? undefined
    : paymentStatusShouldSwapIdentity_,
  paymentStatusCorrectApplicationIdentities_:
    typeof paymentStatusCorrectApplicationIdentities_ === 'undefined'
      ? undefined
      : paymentStatusCorrectApplicationIdentities_,
})`);

test('detects only a safe reversed Email and Name pair', () => {
  assert.equal(typeof api.paymentStatusShouldSwapIdentity_, 'function');
  assert.equal(
    api.paymentStatusShouldSwapIdentity_('MMESOMA', 'MMESOMAKELVIN@GMAIL.COM'),
    true
  );
  assert.equal(api.paymentStatusShouldSwapIdentity_('student@example.com', 'Student'), false);
  assert.equal(api.paymentStatusShouldSwapIdentity_('', 'student@example.com'), false);
  assert.equal(api.paymentStatusShouldSwapIdentity_('Student', ''), false);
  assert.equal(api.paymentStatusShouldSwapIdentity_('Student', 'Another Student'), false);
  assert.equal(
    api.paymentStatusShouldSwapIdentity_('first@example.com', 'second@example.com'),
    false
  );
});

test('corrects only Email and Name on a safely reversed Application row', () => {
  assert.equal(typeof api.paymentStatusCorrectApplicationIdentities_, 'function');
  const headers = [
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
  const originalTail = [
    '09073399790',
    'Done',
    'Admitted',
    'Paid',
    'Has Paid',
    87500,
    '2026-07-28',
  ];
  const sheet = new FakeSheet('Application sheet', [
    headers,
    ['MMESOMA', 'MMESOMAKELVIN@GMAIL.COM', ...originalTail],
  ]);

  const corrected = api.paymentStatusCorrectApplicationIdentities_(
    sheet,
    { email: 0, name: 1 },
    null
  );

  assert.equal(corrected, 1);
  assert.deepEqual(sheet.values[1].slice(0, 2), [
    'MMESOMAKELVIN@GMAIL.COM',
    'MMESOMA',
  ]);
  assert.deepEqual(sheet.values[1].slice(2), originalTail);
});
