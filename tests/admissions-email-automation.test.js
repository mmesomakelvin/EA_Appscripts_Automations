const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadAppsScript } = require('./apps-script-loader');
const { FakeSheet, FakeWorkbook } = require('./fake-spreadsheet');

const sourcePath = path.join(
  __dirname,
  '..',
  'Source',
  '8 - Admissions Email Automation.js'
);

const admissionEmailExports = `({
  ADMISSION_EMAIL_CONFIG,
  admissionEmailNormalize_,
  admissionEmailLooksLikeEmail_,
  admissionEmailResolveColumns_,
  admissionEmailIsEligibleRow_,
  admissionEmailBuildContent_,
  admissionEmailEnsureStatusColumn_: typeof admissionEmailEnsureStatusColumn_ === 'undefined' ? undefined : admissionEmailEnsureStatusColumn_,
  admissionEmailMarkExistingRows_: typeof admissionEmailMarkExistingRows_ === 'undefined' ? undefined : admissionEmailMarkExistingRows_,
  admissionEmailReplaceHandlerTriggers_: typeof admissionEmailReplaceHandlerTriggers_ === 'undefined' ? undefined : admissionEmailReplaceHandlerTriggers_,
  setupAutomaticAdmissionEmails: typeof setupAutomaticAdmissionEmails === 'undefined' ? undefined : setupAutomaticAdmissionEmails,
})`;

function loadAdmissionEmailApi(globals = {}) {
  return loadAppsScript(sourcePath, admissionEmailExports, globals).exports;
}

const api = loadAdmissionEmailApi();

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

test('status column is appended once and reused', () => {
  const sheet = new FakeSheet('Application sheet', [applicationHeaders.slice(0, -1)]);

  const firstColumn = api.admissionEmailEnsureStatusColumn_(sheet);
  const secondColumn = api.admissionEmailEnsureStatusColumn_(sheet);

  assert.equal(firstColumn, 10);
  assert.equal(secondColumn, 10);
  assert.equal(sheet.readCell_(1, 10), 'Admission Email Status');
  assert.equal(sheet.getLastColumn(), 10);
});

test('setup protection marks every current Done and Admitted blank-status row without using payment status', () => {
  const sheet = new FakeSheet('Application sheet', [
    applicationHeaders,
    applicationRow(),
    applicationRow({ email: 'paid@example.com', payment: 'Paid' }),
    applicationRow({ email: 'sent@example.com', admissionEmailStatus: 'SENT on earlier date' }),
    applicationRow({ email: 'not-admitted@example.com', admission: 'Pending' }),
    applicationRow({ email: 'not-done@example.com', assessment: 'Pending' }),
  ]);

  const statusColumn = api.admissionEmailEnsureStatusColumn_(sheet);
  const protectedCount = api.admissionEmailMarkExistingRows_(
    sheet,
    statusColumn,
    '2026-08-04 10:30:00'
  );

  assert.equal(protectedCount, 2);
  assert.equal(
    sheet.readCell_(2, statusColumn),
    'PREVIOUSLY SENT (before automation) on 2026-08-04 10:30:00'
  );
  assert.equal(
    sheet.readCell_(3, statusColumn),
    'PREVIOUSLY SENT (before automation) on 2026-08-04 10:30:00'
  );
  assert.equal(sheet.readCell_(4, statusColumn), 'SENT on earlier date');
  assert.equal(sheet.readCell_(5, statusColumn), '');
  assert.equal(sheet.readCell_(6, statusColumn), '');
});

function createScriptAppFake(initialHandlerNames) {
  let triggers = initialHandlerNames.map((handlerName) => ({
    getHandlerFunction: () => handlerName,
  }));

  return {
    api: {
      getProjectTriggers: () => triggers.slice(),
      deleteTrigger: (target) => {
        triggers = triggers.filter((trigger) => trigger !== target);
      },
      newTrigger: (handlerName) => {
        let targetWorkbook = null;
        let eventType = '';
        return {
          forSpreadsheet(workbook) {
            targetWorkbook = workbook;
            return this;
          },
          onEdit() {
            eventType = 'ON_EDIT';
            return this;
          },
          create() {
            const trigger = {
              getHandlerFunction: () => handlerName,
              getTriggerSourceId: () => targetWorkbook,
              getEventType: () => eventType,
            };
            triggers.push(trigger);
            return trigger;
          },
        };
      },
    },
    handlers: () => triggers.map((trigger) => trigger.getHandlerFunction()),
  };
}

test('setup is non-sending, protects existing rows first, and leaves exactly one handler trigger', () => {
  const application = new FakeSheet('Application sheet', [
    applicationHeaders,
    applicationRow(),
    applicationRow({ email: 'paid@example.com', payment: 'Paid' }),
  ]);
  const workbook = new FakeWorkbook([application]);
  const scriptApp = createScriptAppFake([
    'admissionEmailOnEdit',
    'unrelatedHandler',
    'admissionEmailOnEdit',
  ]);
  const sentMessages = [];
  const setupApi = loadAdmissionEmailApi({
    SpreadsheetApp: {
      getActiveSpreadsheet: () => workbook,
    },
    ScriptApp: scriptApp.api,
    MailApp: {
      sendEmail: (message) => sentMessages.push(message),
    },
    Session: {
      getScriptTimeZone: () => 'Africa/Lagos',
    },
    Utilities: {
      formatDate: () => '2026-08-04 10:30:00',
    },
  });

  const first = setupApi.setupAutomaticAdmissionEmails();
  const second = setupApi.setupAutomaticAdmissionEmails();

  assert.deepEqual({ ...first }, { protected: 2, triggersInstalled: 1 });
  assert.deepEqual({ ...second }, { protected: 0, triggersInstalled: 1 });
  assert.equal(sentMessages.length, 0);
  assert.deepEqual(scriptApp.handlers().sort(), [
    'admissionEmailOnEdit',
    'unrelatedHandler',
  ]);
  assert.match(application.readCell_(2, 10), /^PREVIOUSLY SENT \(before automation\) on /);
  assert.match(application.readCell_(3, 10), /^PREVIOUSLY SENT \(before automation\) on /);
});
