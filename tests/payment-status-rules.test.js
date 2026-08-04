const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadAppsScript } = require('./apps-script-loader');

const sourcePath = path.join(__dirname, '..', 'Source', '7 - Payment Status Automation.js');
const { exports: rules } = loadAppsScript(sourcePath, `({
  PAYMENT_STATUS_PROGRAM_FEE: typeof PAYMENT_STATUS_PROGRAM_FEE === 'undefined' ? undefined : PAYMENT_STATUS_PROGRAM_FEE,
  paymentStatusNormalizeEmail_: typeof paymentStatusNormalizeEmail_ === 'undefined' ? undefined : paymentStatusNormalizeEmail_,
  paymentStatusParseAmount_: typeof paymentStatusParseAmount_ === 'undefined' ? undefined : paymentStatusParseAmount_,
  paymentStatusCalculateSummary_: typeof paymentStatusCalculateSummary_ === 'undefined' ? undefined : paymentStatusCalculateSummary_,
  paymentStatusValidateRecord_: typeof paymentStatusValidateRecord_ === 'undefined' ? undefined : paymentStatusValidateRecord_,
})`);

test('normalizes email for duplicate matching', () => {
  assert.equal(rules.paymentStatusNormalizeEmail_(' Student@Example.COM '), 'student@example.com');
});

test('parses numeric and formatted Naira values', () => {
  assert.equal(rules.paymentStatusParseAmount_(87500), 87500);
  assert.equal(rules.paymentStatusParseAmount_('₦87,500.00'), 87500);
  assert.equal(rules.paymentStatusParseAmount_('not an amount'), 0);
});

test('classifies a partial payment', () => {
  assert.deepEqual(
    { ...rules.paymentStatusCalculateSummary_(175000, [87500, '', null]) },
    {
      amountPayable: 175000,
      totalPaid: 87500,
      amountPending: 87500,
      paymentType: 'Partial Payment',
    }
  );
});

test('classifies full payment and clamps overpayment balance to zero', () => {
  assert.deepEqual(
    { ...rules.paymentStatusCalculateSummary_(175000, [100000, 80000, 0]) },
    {
      amountPayable: 175000,
      totalPaid: 180000,
      amountPending: 0,
      paymentType: 'Full Payment',
    }
  );
});

test('accepts a complete paid Application record', () => {
  assert.deepEqual(
    {
      ...rules.paymentStatusValidateRecord_({
        email: 'a@example.com',
        paymentStatus: 'Paid',
        amountPaid: 87500,
        paymentInfo: '2026-07-07',
      }),
    },
    { eligible: true, reason: '' }
  );
});

test('rejects an Application record with no payment amount', () => {
  const result = rules.paymentStatusValidateRecord_({
    email: 'a@example.com',
    paymentStatus: 'Paid',
    amountPaid: '',
    paymentInfo: '2026-07-07',
  });
  assert.equal(result.reason, 'missing_amount');
});

test('rejects an Application record with no payment information', () => {
  const result = rules.paymentStatusValidateRecord_({
    email: 'a@example.com',
    paymentStatus: 'Paid',
    amountPaid: 87500,
    paymentInfo: '',
  });
  assert.equal(result.reason, 'missing_payment_info');
});

test('rejects an Application record with no email', () => {
  const result = rules.paymentStatusValidateRecord_({
    email: '',
    paymentStatus: 'Paid',
    amountPaid: 87500,
    paymentInfo: '2026-07-07',
  });
  assert.equal(result.reason, 'missing_email');
});

test('rejects an Application record whose Email field is not an email address', () => {
  const result = rules.paymentStatusValidateRecord_({
    email: 'Student Name',
    paymentStatus: 'Paid',
    amountPaid: 95000,
    paymentInfo: '2026-07-28',
  });
  assert.equal(result.reason, 'invalid_email');
});

test('rejects an Application record that is not marked Paid', () => {
  const result = rules.paymentStatusValidateRecord_({
    email: 'a@example.com',
    paymentStatus: 'Not Paid',
    amountPaid: 87500,
    paymentInfo: '2026-07-07',
  });
  assert.equal(result.reason, 'not_paid');
});
