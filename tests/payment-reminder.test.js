const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadAppsScript } = require('./apps-script-loader');
const { FakeSheet, FakeWorkbook } = require('./fake-spreadsheet');

const sourcePath = path.join(__dirname, '..', 'Source', '1 - Payment Reminder.js');
const { exports: api } = loadAppsScript(sourcePath, `({
  paymentReminderBuildReminders_,
})`);

const headers = [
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

function buildReminders(workbook) {
  let reminders;
  assert.doesNotThrow(() => {
    reminders = api.paymentReminderBuildReminders_(workbook);
  });
  return reminders;
}

test('payment reminder sums all three installments', () => {
  const payment = new FakeSheet('Payment Status', [
    headers,
    ['a@example.com', 'Ada', '1', 175000, 50000, 50000, 25000, 50000, 'Partial Payment', 'July 7'],
  ]);
  const workbook = new FakeWorkbook([payment]);

  const reminders = buildReminders(workbook);

  assert.equal(reminders.length, 1);
  assert.equal(reminders[0].paid, 125000);
  assert.equal(reminders[0].owing, 50000);
});

test('fully paid student receives no reminder', () => {
  const payment = new FakeSheet('Payment Status', [
    headers,
    ['b@example.com', 'Bola', '2', 175000, 87500, 50000, 37500, 0, 'Full Payment', 'July 8'],
  ]);
  const workbook = new FakeWorkbook([payment]);

  const reminders = buildReminders(workbook);

  assert.equal(reminders.length, 0);
});

test('blank second and third installments count as zero', () => {
  const payment = new FakeSheet('Payment Status', [
    headers,
    ['c@example.com', 'Chidi', '3', 175000, 90000, '', '', 85000, 'Partial Payment', 'July 9'],
  ]);
  const workbook = new FakeWorkbook([payment]);

  const reminders = buildReminders(workbook);

  assert.equal(reminders[0].paid, 90000);
  assert.equal(reminders[0].owing, 85000);
});
