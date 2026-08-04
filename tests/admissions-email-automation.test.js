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
  admissionEmailRangeIntersectsColumns_: typeof admissionEmailRangeIntersectsColumns_ === 'undefined' ? undefined : admissionEmailRangeIntersectsColumns_,
  admissionEmailProcessRow_: typeof admissionEmailProcessRow_ === 'undefined' ? undefined : admissionEmailProcessRow_,
  admissionEmailHandleEdit_: typeof admissionEmailHandleEdit_ === 'undefined' ? undefined : admissionEmailHandleEdit_,
  admissionEmailOnEdit: typeof admissionEmailOnEdit === 'undefined' ? undefined : admissionEmailOnEdit,
  sendTestAdmissionEmail: typeof sendTestAdmissionEmail === 'undefined' ? undefined : sendTestAdmissionEmail,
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

function editEvent(workbook, sheet, row, column, numRows = 1, numColumns = 1) {
  return {
    source: workbook,
    range: sheet.getRange(row, column, numRows, numColumns),
  };
}

function createAdmissionRuntime(workbook, options = {}) {
  const sentMessages = [];
  const statusAtSend = [];
  const lockActivity = {
    waitArguments: [],
    releases: 0,
  };
  let flushes = 0;

  const runtimeApi = loadAdmissionEmailApi({
    SpreadsheetApp: {
      getActiveSpreadsheet: () => workbook,
      flush: () => { flushes++; },
    },
    MailApp: {
      sendEmail: (message) => {
        if (options.statusCell) statusAtSend.push(options.statusCell());
        if (options.mailError) throw options.mailError;
        sentMessages.push({ ...message });
      },
    },
    LockService: {
      getDocumentLock: () => ({
        waitLock: (milliseconds) => lockActivity.waitArguments.push(milliseconds),
        releaseLock: () => { lockActivity.releases++; },
      }),
    },
    Session: {
      getScriptTimeZone: () => 'Africa/Lagos',
    },
    Utilities: {
      formatDate: () => '2026-08-04 11:00:00',
    },
    Logger: {
      log() {},
    },
  });

  return {
    api: runtimeApi,
    sentMessages,
    statusAtSend,
    lockActivity,
    getFlushes: () => flushes,
  };
}

test('either eligibility dropdown edit evaluates the complete row and unrelated edits do nothing', () => {
  const application = new FakeSheet('Application sheet', [
    applicationHeaders,
    applicationRow({ email: 'assessment@example.com' }),
    applicationRow({ email: 'admission@example.com' }),
  ]);
  const unrelated = new FakeSheet('Attendance List', [['Email'], ['student@example.com']]);
  const workbook = new FakeWorkbook([application, unrelated]);
  const runtime = createAdmissionRuntime(workbook);

  const assessmentResult = runtime.api.admissionEmailHandleEdit_(
    editEvent(workbook, application, 2, 4)
  );
  const admissionResult = runtime.api.admissionEmailHandleEdit_(
    editEvent(workbook, application, 3, 5)
  );

  assert.deepEqual({ ...assessmentResult }, { sent: 1, failed: 0, skipped: 0 });
  assert.deepEqual({ ...admissionResult }, { sent: 1, failed: 0, skipped: 0 });
  assert.equal(runtime.sentMessages.length, 2);
  assert.equal(runtime.api.admissionEmailHandleEdit_(editEvent(workbook, application, 2, 1)), null);
  assert.equal(runtime.api.admissionEmailHandleEdit_(editEvent(workbook, application, 2, 6)), null);
  assert.equal(runtime.api.admissionEmailHandleEdit_(editEvent(workbook, application, 2, 7)), null);
  assert.equal(runtime.api.admissionEmailHandleEdit_(editEvent(workbook, application, 1, 4)), null);
  assert.equal(runtime.api.admissionEmailHandleEdit_(editEvent(workbook, unrelated, 2, 1)), null);
  assert.equal(runtime.sentMessages.length, 2);
});

test('a multi-row status paste sends only the eligible row', () => {
  const application = new FakeSheet('Application sheet', [
    applicationHeaders,
    applicationRow({ email: 'eligible@example.com' }),
    applicationRow({ email: 'paid@example.com', payment: 'Paid' }),
    applicationRow({ email: 'Not An Email' }),
    applicationRow({ email: 'sent@example.com', admissionEmailStatus: 'SENT on earlier date' }),
  ]);
  const workbook = new FakeWorkbook([application]);
  const runtime = createAdmissionRuntime(workbook);

  const result = runtime.api.admissionEmailHandleEdit_(
    editEvent(workbook, application, 2, 4, 4, 2)
  );

  assert.deepEqual({ ...result }, { sent: 1, failed: 0, skipped: 3 });
  assert.equal(runtime.sentMessages.length, 1);
  assert.equal(runtime.sentMessages[0].to, 'eligible@example.com');
  assert.equal(application.readCell_(3, 10), '');
  assert.equal(application.readCell_(4, 10), '');
  assert.equal(application.readCell_(5, 10), 'SENT on earlier date');
});

test('SENDING is persisted before MailApp and success becomes SENT without a duplicate', () => {
  const application = new FakeSheet('Application sheet', [
    applicationHeaders,
    applicationRow(),
  ]);
  const workbook = new FakeWorkbook([application]);
  const runtime = createAdmissionRuntime(workbook, {
    statusCell: () => application.readCell_(2, 10),
  });
  const event = editEvent(workbook, application, 2, 5);

  const first = runtime.api.admissionEmailHandleEdit_(event);
  const second = runtime.api.admissionEmailHandleEdit_(event);

  assert.deepEqual({ ...first }, { sent: 1, failed: 0, skipped: 0 });
  assert.deepEqual({ ...second }, { sent: 0, failed: 0, skipped: 1 });
  assert.deepEqual(runtime.statusAtSend, ['SENDING on 2026-08-04 11:00:00']);
  assert.equal(runtime.getFlushes(), 1);
  assert.match(application.readCell_(2, 10), /^SENT on 2026-08-04 11:00:00$/);
  assert.equal(runtime.sentMessages.length, 1);
  assert.equal(runtime.sentMessages[0].to, 'student@example.com');
  assert.equal(
    runtime.sentMessages[0].subject,
    'Admission to EduBridge Academy Data School'
  );
  assert.match(runtime.sentMessages[0].body, /^Dear Aspiring Data Professional,/);
  assert.match(runtime.sentMessages[0].htmlBody, /<h3>3\. Payment details<\/h3>/);
});

test('MailApp failure records FAILED, releases the lock, and blocks automatic retry', () => {
  const application = new FakeSheet('Application sheet', [
    applicationHeaders,
    applicationRow(),
  ]);
  const workbook = new FakeWorkbook([application]);
  const runtime = createAdmissionRuntime(workbook, {
    mailError: new Error('Daily email quota exceeded'),
  });
  const event = editEvent(workbook, application, 2, 4);

  const first = runtime.api.admissionEmailHandleEdit_(event);
  const second = runtime.api.admissionEmailHandleEdit_(event);

  assert.deepEqual({ ...first }, { sent: 0, failed: 1, skipped: 0 });
  assert.deepEqual({ ...second }, { sent: 0, failed: 0, skipped: 1 });
  assert.match(
    application.readCell_(2, 10),
    /^FAILED on 2026-08-04 11:00:00: Daily email quota exceeded$/
  );
  assert.deepEqual(runtime.lockActivity.waitArguments, [30000, 30000]);
  assert.equal(runtime.lockActivity.releases, 2);
});

function createPromptUi(responseText, selectedButton = 'OK') {
  const alerts = [];
  return {
    Button: { OK: 'OK', CANCEL: 'CANCEL' },
    ButtonSet: { OK_CANCEL: 'OK_CANCEL' },
    prompt: () => ({
      getSelectedButton: () => selectedButton,
      getResponseText: () => responseText,
    }),
    alert: (message) => alerts.push(String(message)),
    alerts,
  };
}

test('TEST Admission email goes only to the entered address and never opens Application data', () => {
  const ui = createPromptUi('  operator@example.com  ');
  const sentMessages = [];
  const testApi = loadAdmissionEmailApi({
    SpreadsheetApp: {
      getUi: () => ui,
      getActiveSpreadsheet: () => {
        throw new Error('TEST mode must not open the active workbook');
      },
    },
    MailApp: {
      sendEmail: (message) => sentMessages.push({ ...message }),
    },
  });

  const result = testApi.sendTestAdmissionEmail();

  assert.equal(result, 1);
  assert.equal(sentMessages.length, 1);
  assert.equal(sentMessages[0].to, 'operator@example.com');
  assert.equal(
    sentMessages[0].subject,
    '[TEST] Admission to EduBridge Academy Data School'
  );
  assert.match(sentMessages[0].body, /^TEST MODE ONLY/);
  assert.match(sentMessages[0].htmlBody, /<strong>TEST MODE ONLY<\/strong>/);
});

test('cancelled or invalid TEST Admission addresses send nothing', () => {
  const sentMessages = [];
  const cancelledUi = createPromptUi('operator@example.com', 'CANCEL');
  const invalidUi = createPromptUi('not an email');

  const cancelledApi = loadAdmissionEmailApi({
    SpreadsheetApp: { getUi: () => cancelledUi },
    MailApp: { sendEmail: (message) => sentMessages.push(message) },
  });
  const invalidApi = loadAdmissionEmailApi({
    SpreadsheetApp: { getUi: () => invalidUi },
    MailApp: { sendEmail: (message) => sentMessages.push(message) },
  });

  assert.equal(cancelledApi.sendTestAdmissionEmail(), 0);
  assert.equal(invalidApi.sendTestAdmissionEmail(), 0);
  assert.equal(sentMessages.length, 0);
  assert.match(invalidUi.alerts[0], /valid email address/i);
});
