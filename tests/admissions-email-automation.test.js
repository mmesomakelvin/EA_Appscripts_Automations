const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadAppsScript } = require('./apps-script-loader');

const sourcePath = path.join(
  __dirname,
  '..',
  'Source',
  '8 - Admissions Email Automation.js'
);

const { exports: api } = loadAppsScript(sourcePath, `({
  ADMISSION_EMAIL_CONFIG,
  admissionEmailNormalize_,
  admissionEmailLooksLikeEmail_,
  admissionEmailResolveColumns_,
  admissionEmailIsEligibleRow_,
  admissionEmailBuildContent_,
})`);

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
  'Admission Email Status',
];

function applicationRow({
  email = 'student@example.com',
  assessment = 'Done',
  admission = 'Admitted',
  payment = 'Not Paid',
  admissionEmailStatus = '',
} = {}) {
  return [
    email,
    'Student',
    '08012345678',
    assessment,
    admission,
    payment,
    '',
    '',
    '',
    admissionEmailStatus,
  ];
}

test('only a future Done, Admitted, not-Paid row with a valid email and blank status is eligible', () => {
  const columns = api.admissionEmailResolveColumns_(applicationHeaders, true);

  assert.equal(api.admissionEmailIsEligibleRow_(applicationRow(), columns), true);
  assert.equal(
    api.admissionEmailIsEligibleRow_(applicationRow({ assessment: 'Pending' }), columns),
    false
  );
  assert.equal(
    api.admissionEmailIsEligibleRow_(applicationRow({ admission: 'Not Admitted' }), columns),
    false
  );
  assert.equal(
    api.admissionEmailIsEligibleRow_(applicationRow({ payment: 'Paid' }), columns),
    false
  );
  assert.equal(
    api.admissionEmailIsEligibleRow_(applicationRow({ email: 'Student Name' }), columns),
    false
  );
  assert.equal(
    api.admissionEmailIsEligibleRow_(
      applicationRow({ admissionEmailStatus: 'SENT on 2026-08-04' }),
      columns
    ),
    false
  );
  assert.equal(
    api.admissionEmailIsEligibleRow_(
      applicationRow({
        email: ' STUDENT@EXAMPLE.COM ',
        assessment: ' done ',
        admission: ' admitted ',
        payment: ' not paid ',
      }),
      columns
    ),
    true
  );
});

test('required Application headers are resolved by normalized exact name', () => {
  const columns = api.admissionEmailResolveColumns_(
    applicationHeaders.map((header) => `  ${header.toUpperCase()}  `),
    true
  );

  assert.deepEqual({ ...columns }, {
    email: 0,
    assessmentStatus: 3,
    admissionStatus: 4,
    paymentStatus: 5,
    admissionEmailStatus: 9,
  });
});

test('missing required Application headers are all named in the error', () => {
  assert.throws(
    () => api.admissionEmailResolveColumns_(['Name'], true),
    (error) => {
      assert.match(error.message, /Email/);
      assert.match(error.message, /Assessment Status/);
      assert.match(error.message, /Admission Status/);
      assert.match(error.message, /Payment Status/);
      assert.match(error.message, /Admission Email Status/);
      return true;
    }
  );
});

test('approved email content contains the correct program and payment details', () => {
  const content = api.admissionEmailBuildContent_();

  assert.equal(content.subject, 'Admission to EduBridge Academy Data School');
  assert.match(content.body, /Dear Aspiring Data Professional,/);
  assert.match(content.body, /Saturday, September 5, 2026/);
  assert.match(content.body, /₦175,000/);
  assert.match(content.body, /initial payment of ₦87,500/);
  assert.match(content.body, /remaining ₦87,500/);
  assert.match(content.body, /Zenith Bank/);
  assert.match(content.body, /1310251311/);
  assert.match(content.body, /University of Lagos Staff School, Yaba/);
  assert.match(content.body, /09034569802/);
  assert.match(content.htmlBody, /<h3>1\. About EduBridge Academy Data School<\/h3>/);
  assert.match(content.htmlBody, /<strong>₦175,000<\/strong>/);
  assert.doesNotMatch(content.body, /50% initial payment of ₦175,000/i);
  assert.doesNotMatch(content.htmlBody, /50% initial payment of ₦175,000/i);
});
