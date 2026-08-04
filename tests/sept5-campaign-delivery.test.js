const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadAppsScript } = require('./apps-script-loader');
const { FakeSheet, FakeWorkbook } = require('./fake-spreadsheet');

const sourcePath = path.join(__dirname, '..', 'Source', '9 - Sept 5 Reminder Campaign.js');

const deliveryExports = `({
  sept5CampaignFindDueItem_: typeof sept5CampaignFindDueItem_ === 'undefined' ? undefined : sept5CampaignFindDueItem_,
  sept5CampaignRunDue_: typeof sept5CampaignRunDue_ === 'undefined' ? undefined : sept5CampaignRunDue_,
  sept5CampaignSendOne_: typeof sept5CampaignSendOne_ === 'undefined' ? undefined : sept5CampaignSendOne_,
  sept5CampaignRunWithDocumentLock_: typeof sept5CampaignRunWithDocumentLock_ === 'undefined' ? undefined : sept5CampaignRunWithDocumentLock_,
  sept5CampaignHourlyTrigger: typeof sept5CampaignHourlyTrigger === 'undefined' ? undefined : sept5CampaignHourlyTrigger,
  activateLiveSept5Campaign: typeof activateLiveSept5Campaign === 'undefined' ? undefined : activateLiveSept5Campaign,
  pauseSept5Campaign: typeof pauseSept5Campaign === 'undefined' ? undefined : pauseSept5Campaign,
  runDueSept5CampaignEmails: typeof runDueSept5CampaignEmails === 'undefined' ? undefined : runDueSept5CampaignEmails,
})`;

const APPLICATION_HEADERS = [
  'Email', 'Name', 'Assessment Status', 'Admission Status', 'Payment Status',
  'Admission Email Status', 'Sept 5 Availability', 'Sept 5 Reminder Status',
];

const NOW = new Date('2026-08-11T09:30:00.000Z');
const EMAIL_3_DUE = new Date('2026-08-10T08:00:00.000Z');
const EMAIL_4_DUE = new Date('2026-08-13T11:00:00.000Z');

function applicationRow(overrides = {}) {
  const row = Object.assign({
    email: 'student@example.com',
    name: 'Student',
    assessment: 'Done',
    admission: 'Admitted',
    payment: 'Not Paid',
    admissionEmailStatus: 'SENT on 2026-08-04 09:00:00',
    availability: '',
    reminderStatus: '',
  }, overrides);
  return [
    row.email, row.name, row.assessment, row.admission, row.payment,
    row.admissionEmailStatus, row.availability, row.reminderStatus,
  ];
}

function storedSchedule() {
  return [
    { number: 1, dueIso: '2026-08-04T09:00:00.000Z', isFinal: false },
    { number: 2, dueIso: '2026-08-07T11:00:00.000Z', isFinal: false },
    { number: 3, dueIso: EMAIL_3_DUE.toISOString(), isFinal: false },
    { number: 4, dueIso: EMAIL_4_DUE.toISOString(), isFinal: false },
    { number: 9, dueIso: '2026-09-05T08:00:00.000Z', isFinal: true },
  ];
}

function activeState(overrides = {}) {
  return Object.assign({
    campaignId: 'sept-5-2026',
    workbookId: 'workbook-123',
    active: true,
    activationIso: '2026-08-04T09:00:00.000Z',
    schedule: storedSchedule(),
  }, overrides);
}

function formattedTimestamp(date) {
  const known = new Map([
    [new Date('2026-08-04T09:00:00.000Z').getTime(), '2026-08-04 10:00:00'],
    [NOW.getTime(), '2026-08-11 10:30:00'],
    [EMAIL_3_DUE.getTime(), '2026-08-10 09:00:00'],
    [EMAIL_4_DUE.getTime(), '2026-08-13 12:00:00'],
  ]);
  return known.get(date.getTime()) || date.toISOString().replace('T', ' ').slice(0, 19);
}

function createRuntime(rows, options = {}) {
  const application = new FakeSheet('Application sheet', [APPLICATION_HEADERS, ...rows]);
  const workbook = new FakeWorkbook([application]);
  workbook.getId = () => 'workbook-123';
  const mailCalls = [];
  const sendSnapshots = [];
  const lockActivity = { waits: [], releases: 0 };
  const properties = {
    SEPT5_CAMPAIGN_STATE: JSON.stringify(options.state || activeState()),
  };
  let flushes = 0;
  let openedWorkbookId = null;
  const uiAlerts = [];
  const ui = {
    Button: { YES: 'YES', NO: 'NO' },
    ButtonSet: { YES_NO: 'YES_NO' },
    alert(title, message, buttonSet) {
      if (options.activity) options.activity.push('alert');
      uiAlerts.push({ title, message, buttonSet });
      if (options.onAlert) options.onAlert({ title, message, buttonSet, uiAlerts });
      return options.confirmButton || 'YES';
    },
  };

  const globals = {
    SpreadsheetApp: {
      flush() { flushes += 1; },
      getActiveSpreadsheet: () => workbook,
      getUi: () => ui,
      openById(workbookId) {
        openedWorkbookId = workbookId;
        return workbook;
      },
    },
    MailApp: {
      getRemainingDailyQuota: () => options.quota == null ? 100 : options.quota,
      sendEmail(message) {
        const log = workbook.getSheetByName('Sept 5 Campaign Log');
        const logLastRow = log.getLastRow();
        const applicationRowNumber = application.values.findIndex(
          (row) => String(row[0] || '').trim() === message.to
        ) + 1;
        sendSnapshots.push({
          applicationStatus: application.readCell_(applicationRowNumber, 8),
          logResult: log.readCell_(logLastRow, 7),
          logKey: log.readCell_(logLastRow, 1),
        });
        if (options.beforeSend) options.beforeSend({ application, workbook, message, mailCalls });
        mailCalls.push({ ...message });
        if (options.mailError) throw options.mailError;
      },
    },
    LockService: {
      getDocumentLock: () => ({
        waitLock(milliseconds) {
          lockActivity.waits.push(milliseconds);
          if (options.activity) options.activity.push('wait');
        },
        releaseLock() {
          lockActivity.releases += 1;
          if (options.activity) options.activity.push('release');
        },
      }),
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (key) => properties[key] || null,
        setProperty: (key, value) => { properties[key] = value; },
      }),
    },
    Utilities: {
      formatDate: (date) => formattedTimestamp(date),
      parseDate: (value) => new Date(new Date(value.replace(' ', 'T') + 'Z').getTime() - 60 * 60 * 1000),
    },
  };

  if (options.Date) globals.Date = options.Date;
  const { exports: api } = loadAppsScript(sourcePath, deliveryExports, globals);
  return {
    api,
    application,
    workbook,
    mailCalls,
    sendSnapshots,
    lockActivity,
    properties,
    uiAlerts,
    getFlushes: () => flushes,
    getOpenedWorkbookId: () => openedWorkbookId,
  };
}

function inactiveState() {
  return activeState({ active: false, activationIso: '', schedule: [] });
}

function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

function failMatchingRangeWrite(sheet, shouldFail, errorMessage) {
  const originalGetRange = sheet.getRange.bind(sheet);
  sheet.getRange = (...args) => {
    const range = originalGetRange(...args);
    const originalSetValue = range.setValue.bind(range);
    const originalSetValues = range.setValues.bind(range);
    range.setValue = (value) => {
      if (shouldFail({ method: 'setValue', row: args[0], column: args[1], value })) {
        throw new Error(errorMessage);
      }
      return originalSetValue(value);
    };
    range.setValues = (values) => {
      if (shouldFail({ method: 'setValues', row: args[0], column: args[1], value: values })) {
        throw new Error(errorMessage);
      }
      return originalSetValues(values);
    };
    return range;
  };
}

test('due selection returns only the current window and stops after September 5', () => {
  const runtime = createRuntime([]);
  const schedule = storedSchedule().map((item) => ({
    number: item.number,
    dueAt: new Date(item.dueIso),
    isFinal: item.isFinal,
  }));

  assert.equal(runtime.api.sept5CampaignFindDueItem_(schedule, new Date('2026-08-04T08:59:59Z')), null);
  assert.deepEqual(
    plain(runtime.api.sept5CampaignFindDueItem_(schedule, new Date('2026-08-11T09:30:00Z'))),
    { number: 3, dueAt: '2026-08-10T08:00:00.000Z', isFinal: false }
  );
  assert.deepEqual(
    plain(runtime.api.sept5CampaignFindDueItem_(schedule, new Date('2026-09-05T08:30:00Z'))),
    { number: 9, dueAt: '2026-09-05T08:00:00.000Z', isFinal: true }
  );
  assert.equal(runtime.api.sept5CampaignFindDueItem_(
    schedule, new Date('2026-09-05T09:00:00Z')
  ), null);
  assert.equal(runtime.api.sept5CampaignFindDueItem_(schedule, new Date('2026-09-06T00:00:00Z')), null);
});

test('a newly eligible late admission receives only final Email 9 and becomes COMPLETED', () => {
  const runtime = createRuntime([
    applicationRow({ email: 'late@example.com', admissionEmailStatus: 'PREVIOUSLY SENT before automation' }),
  ], { quota: 11 });

  const summary = runtime.api.sept5CampaignRunDue_(
    runtime.workbook,
    activeState(),
    new Date('2026-09-05T08:30:00.000Z')
  );
  const log = runtime.workbook.getSheetByName('Sept 5 Campaign Log');

  assert.deepEqual(plain(summary), {
    messageNumber: 9, sent: 1, failed: 0, skipped: 0, waitingForQuota: 0,
  });
  assert.equal(runtime.mailCalls.length, 1);
  assert.equal(log.readCell_(2, 1), 'late@example.com|sept-5-2026|9');
  assert.equal(log.readCell_(2, 4), 9);
  assert.equal(runtime.application.readCell_(2, 8),
    'COMPLETED — Email 9 of 9 sent on 2026-09-05 08:30:00');
});

test('successful batches reserve ten recipients, persist SENDING first, and never duplicate', () => {
  const runtime = createRuntime([
    applicationRow({ email: 'first@example.com', name: 'First' }),
    applicationRow({ email: 'paid@example.com', payment: 'Paid' }),
    applicationRow({ email: 'second@example.com', name: 'Second' }),
    applicationRow({ email: 'partial@example.com', payment: 'Partial' }),
    applicationRow({ email: 'third@example.com', name: 'Third' }),
    applicationRow({ email: 'no@example.com', availability: 'Not Attending' }),
    applicationRow({ email: 'fourth@example.com', name: 'Fourth' }),
    applicationRow({ email: 'not-an-email' }),
    applicationRow({ email: 'fifth@example.com', name: 'Fifth' }),
    applicationRow({ email: 'missing@example.com', admissionEmailStatus: '' }),
  ], { quota: 15 });

  const first = runtime.api.sept5CampaignRunDue_(runtime.workbook, activeState(), NOW);

  assert.deepEqual(plain(first), {
    messageNumber: 3, sent: 5, failed: 0, skipped: 5, waitingForQuota: 0,
  });
  assert.deepEqual(runtime.mailCalls.map((message) => message.to), [
    'first@example.com', 'second@example.com', 'third@example.com',
    'fourth@example.com', 'fifth@example.com',
  ]);
  assert.equal(runtime.getFlushes(), 5);
  runtime.sendSnapshots.forEach((snapshot, index) => {
    assert.match(snapshot.applicationStatus, /^SENDING — Email 3 of 9 on /);
    assert.equal(snapshot.logResult, 'SENDING');
    assert.equal(snapshot.logKey, `${runtime.mailCalls[index].to}|sept-5-2026|3`);
  });

  const log = runtime.workbook.getSheetByName('Sept 5 Campaign Log');
  assert.equal(log.getLastRow(), 6);
  assert.deepEqual(log.getRange(2, 7, 5, 1).getValues().flat(), Array(5).fill('SENT'));
  assert.equal(new Set(log.getRange(2, 1, 5, 1).getValues().flat()).size, 5);
  [2, 4, 6, 8, 10].forEach((rowNumber) => {
    assert.match(runtime.application.readCell_(rowNumber, 8), /^ACTIVE — Email 3 of 9 sent on /);
  });
  assert.equal(runtime.application.readCell_(3, 8), 'STOPPED — Paid');
  assert.equal(runtime.application.readCell_(5, 8), '');
  assert.equal(runtime.application.readCell_(7, 8), 'STOPPED — Not attending');

  const second = runtime.api.sept5CampaignRunDue_(runtime.workbook, activeState(), NOW);
  assert.deepEqual(plain(second), {
    messageNumber: 3, sent: 0, failed: 0, skipped: 10, waitingForQuota: 0,
  });
  assert.equal(runtime.mailCalls.length, 5);
  assert.equal(log.getLastRow(), 6);
});

test('quota boundaries write WAITING without creating attempt keys', () => {
  const noCapacity = createRuntime([
    applicationRow({ email: 'one@example.com' }),
    applicationRow({ email: 'two@example.com' }),
  ], { quota: 10 });

  assert.deepEqual(plain(noCapacity.api.sept5CampaignRunDue_(noCapacity.workbook, activeState(), NOW)), {
    messageNumber: 3, sent: 0, failed: 0, skipped: 0, waitingForQuota: 2,
  });
  assert.equal(noCapacity.mailCalls.length, 0);
  assert.match(noCapacity.application.readCell_(2, 8), /^WAITING — Email 3 of 9 pending quota$/);
  assert.match(noCapacity.application.readCell_(3, 8), /^WAITING — Email 3 of 9 pending quota$/);
  assert.equal(noCapacity.workbook.getSheetByName('Sept 5 Campaign Log').getLastRow(), 1);

  const twoCapacity = createRuntime([
    applicationRow({ email: 'one@example.com' }),
    applicationRow({ email: 'two@example.com' }),
    applicationRow({ email: 'three@example.com' }),
    applicationRow({ email: 'four@example.com' }),
  ], { quota: 12 });
  assert.deepEqual(plain(twoCapacity.api.sept5CampaignRunDue_(twoCapacity.workbook, activeState(), NOW)), {
    messageNumber: 3, sent: 2, failed: 0, skipped: 0, waitingForQuota: 2,
  });
  assert.deepEqual(twoCapacity.mailCalls.map((message) => message.to), ['one@example.com', 'two@example.com']);
  assert.equal(twoCapacity.workbook.getSheetByName('Sept 5 Campaign Log').getLastRow(), 3);
  assert.equal(twoCapacity.application.readCell_(4, 8), 'WAITING — Email 3 of 9 pending quota');
  assert.equal(twoCapacity.application.readCell_(5, 8), 'WAITING — Email 3 of 9 pending quota');
});

test('a MailApp failure is terminal in both locations and blocks automatic retry', () => {
  const runtime = createRuntime([
    applicationRow({ email: 'failure@example.com' }),
  ], { quota: 11, mailError: new Error('Mailbox unavailable') });

  const first = runtime.api.sept5CampaignRunDue_(runtime.workbook, activeState(), NOW);
  const second = runtime.api.sept5CampaignRunDue_(runtime.workbook, activeState(), NOW);
  const log = runtime.workbook.getSheetByName('Sept 5 Campaign Log');

  assert.deepEqual(plain(first), {
    messageNumber: 3, sent: 0, failed: 1, skipped: 0, waitingForQuota: 0,
  });
  assert.deepEqual(plain(second), {
    messageNumber: 3, sent: 0, failed: 0, skipped: 1, waitingForQuota: 0,
  });
  assert.equal(runtime.mailCalls.length, 1);
  assert.equal(log.getLastRow(), 2);
  assert.equal(log.readCell_(2, 7), 'FAILED');
  assert.equal(log.readCell_(2, 8), 'Mailbox unavailable');
  assert.equal(runtime.application.readCell_(2, 8),
    'FAILED — Email 3 of 9 on 2026-08-11 10:30:00: Mailbox unavailable');
});

test('successful MailApp followed by a failed SENT log write stays SENDING and blocks retry', () => {
  const runtime = createRuntime([
    applicationRow({ email: 'log-write@example.com' }),
  ], { quota: 11 });
  const log = runtime.workbook.insertSheet('Sept 5 Campaign Log');
  failMatchingRangeWrite(
    log,
    (write) => write.method === 'setValues' && write.column === 7 && write.value[0][0] === 'SENT',
    'SENT log write failed'
  );

  assert.throws(
    () => runtime.api.sept5CampaignRunDue_(runtime.workbook, activeState(), NOW),
    /SENT log write failed/
  );
  assert.equal(runtime.mailCalls.length, 1);
  assert.equal(log.readCell_(2, 7), 'SENDING');
  assert.match(runtime.application.readCell_(2, 8), /^SENDING — Email 3 of 9 on /);

  const retry = runtime.api.sept5CampaignRunDue_(runtime.workbook, activeState(), NOW);
  assert.deepEqual(plain(retry), {
    messageNumber: 3, sent: 0, failed: 0, skipped: 1, waitingForQuota: 0,
  });
  assert.equal(runtime.mailCalls.length, 1);
  assert.equal(log.readCell_(2, 7), 'SENDING');
});

test('successful MailApp and SENT log followed by a failed Application write stays SENT and blocks retry', () => {
  const runtime = createRuntime([
    applicationRow({ email: 'application-write@example.com' }),
  ], { quota: 11 });
  failMatchingRangeWrite(
    runtime.application,
    (write) => write.method === 'setValue' && write.column === 8
      && /^ACTIVE — Email 3 of 9 sent on /.test(write.value),
    'Application success write failed'
  );

  assert.throws(
    () => runtime.api.sept5CampaignRunDue_(runtime.workbook, activeState(), NOW),
    /Application success write failed/
  );
  const log = runtime.workbook.getSheetByName('Sept 5 Campaign Log');
  assert.equal(runtime.mailCalls.length, 1);
  assert.equal(log.readCell_(2, 7), 'SENT');
  assert.match(runtime.application.readCell_(2, 8), /^SENDING — Email 3 of 9 on /);

  const retry = runtime.api.sept5CampaignRunDue_(runtime.workbook, activeState(), NOW);
  assert.deepEqual(plain(retry), {
    messageNumber: 3, sent: 0, failed: 0, skipped: 1, waitingForQuota: 0,
  });
  assert.equal(runtime.mailCalls.length, 1);
  assert.equal(log.readCell_(2, 7), 'SENT');
});

test('normalized SENDING, SENT, and FAILED keys all block delivery', () => {
  const runtime = createRuntime([
    applicationRow({ email: ' Sending@Example.COM ' }),
    applicationRow({ email: 'sent@example.com' }),
    applicationRow({ email: 'failed@example.com' }),
  ], { quota: 20 });
  const log = runtime.workbook.insertSheet('Sept 5 Campaign Log');
  log.getRange(1, 1, 4, 8).setValues([
    ['Unique Key', 'Email', 'Name', 'Campaign Email Number', 'Scheduled Date/Time', 'Actual Attempt Time', 'Result', 'Error'],
    ['SENDING@EXAMPLE.COM|SEPT-5-2026|3', 'sending@example.com', 'Student', 3, '', '', 'SENDING', ''],
    ['sent@example.com|sept-5-2026|3', 'sent@example.com', 'Student', 3, '', '', 'SENT', ''],
    ['failed@example.com|sept-5-2026|3', 'failed@example.com', 'Student', 3, '', '', 'FAILED', 'Earlier failure'],
  ]);

  const summary = runtime.api.sept5CampaignRunDue_(runtime.workbook, activeState(), NOW);

  assert.deepEqual(plain(summary), {
    messageNumber: 3, sent: 0, failed: 0, skipped: 3, waitingForQuota: 0,
  });
  assert.equal(runtime.mailCalls.length, 0);
  assert.equal(log.getLastRow(), 4);
});

test('each row is re-read immediately before its turn to send', () => {
  const runtime = createRuntime([
    applicationRow({ email: 'first@example.com' }),
    applicationRow({ email: 'changed@example.com' }),
  ], {
    quota: 12,
    beforeSend({ application, mailCalls }) {
      if (mailCalls.length === 0) application.writeCell_(3, 5, 'Paid');
    },
  });

  const summary = runtime.api.sept5CampaignRunDue_(runtime.workbook, activeState(), NOW);

  assert.deepEqual(plain(summary), {
    messageNumber: 3, sent: 1, failed: 0, skipped: 1, waitingForQuota: 0,
  });
  assert.deepEqual(runtime.mailCalls.map((message) => message.to), ['first@example.com']);
  assert.equal(runtime.application.readCell_(3, 8), 'STOPPED — Paid');
});

test('document locking waits 30 seconds and releases after success or exception', () => {
  const runtime = createRuntime([]);

  assert.equal(runtime.api.sept5CampaignRunWithDocumentLock_(() => 'ok'), 'ok');
  assert.throws(
    () => runtime.api.sept5CampaignRunWithDocumentLock_(() => { throw new Error('boom'); }),
    /boom/
  );
  assert.deepEqual(runtime.lockActivity.waits, [30000, 30000]);
  assert.equal(runtime.lockActivity.releases, 2);
});

test('hourly trigger stays non-sending while paused and opens the stored workbook when active', () => {
  const paused = createRuntime([
    applicationRow({ email: 'paused@example.com' }),
  ], { state: activeState({ active: false }), quota: 11 });

  assert.deepEqual(plain(paused.api.sept5CampaignHourlyTrigger()), {
    messageNumber: null, sent: 0, failed: 0, skipped: 0, waitingForQuota: 0,
  });
  assert.equal(paused.getOpenedWorkbookId(), null);
  assert.equal(paused.mailCalls.length, 0);

  class FixedDate extends Date {
    constructor(value) {
      super(value == null ? NOW.getTime() : value);
    }
  }
  const active = createRuntime([
    applicationRow({ email: 'active@example.com' }),
  ], { state: activeState(), quota: 11, Date: FixedDate });

  assert.deepEqual(plain(active.api.sept5CampaignHourlyTrigger()), {
    messageNumber: 3, sent: 1, failed: 0, skipped: 0, waitingForQuota: 0,
  });
  assert.equal(active.getOpenedWorkbookId(), 'workbook-123');
  assert.equal(active.mailCalls.length, 1);
  assert.deepEqual(active.lockActivity.waits, [30000]);
  assert.equal(active.lockActivity.releases, 1);
});

test('activate cancellation preserves inactive state and sends nothing', () => {
  class FixedDate extends Date {
    constructor(value) {
      super(value == null ? NOW.getTime() : value);
    }
  }
  const originalState = inactiveState();
  const runtime = createRuntime([
    applicationRow({ email: 'one@example.com' }),
    applicationRow({ email: 'two@example.com' }),
  ], { state: originalState, confirmButton: 'NO', Date: FixedDate, quota: 12 });

  const result = runtime.api.activateLiveSept5Campaign();

  assert.equal(result, null);
  assert.deepEqual(JSON.parse(runtime.properties.SEPT5_CAMPAIGN_STATE), originalState);
  assert.equal(runtime.mailCalls.length, 0);
  assert.deepEqual(runtime.lockActivity, { waits: [], releases: 0 });
  assert.equal(runtime.uiAlerts.length, 1);
  assert.match(runtime.uiAlerts[0].message, /2 current eligible rows/);
  assert.match(runtime.uiAlerts[0].message, /Are you joining us on September 5\?/);
  assert.equal(runtime.uiAlerts[0].buttonSet, 'YES_NO');
});

test('activate stores the exact global schedule, sends Email 1 once, and does not duplicate it', () => {
  const activationAt = new Date('2026-08-04T09:00:00.000Z');
  class FixedDate extends Date {
    constructor(value) {
      super(value == null ? activationAt.getTime() : value);
    }
  }
  const runtime = createRuntime([
    applicationRow({ email: 'one@example.com', name: 'One' }),
    applicationRow({ email: 'two@example.com', name: 'Two' }),
    applicationRow({ email: 'three@example.com', name: 'Three' }),
    applicationRow({ email: 'four@example.com', name: 'Four' }),
    applicationRow({ email: 'paid@example.com', payment: 'Paid' }),
  ], { state: inactiveState(), Date: FixedDate, quota: 14 });

  const first = runtime.api.activateLiveSept5Campaign();
  const storedAfterFirst = JSON.parse(runtime.properties.SEPT5_CAMPAIGN_STATE);
  const second = runtime.api.activateLiveSept5Campaign();

  assert.deepEqual(plain(first), {
    messageNumber: 1, sent: 4, failed: 0, skipped: 1, waitingForQuota: 0,
  });
  assert.deepEqual(storedAfterFirst, {
    campaignId: 'sept-5-2026',
    workbookId: 'workbook-123',
    active: true,
    activationIso: '2026-08-04T09:00:00.000Z',
    schedule: [
      { number: 1, dueIso: '2026-08-04T09:00:00.000Z', isFinal: false },
      { number: 2, dueIso: '2026-08-07T11:00:00.000Z', isFinal: false },
      { number: 3, dueIso: '2026-08-10T08:00:00.000Z', isFinal: false },
      { number: 4, dueIso: '2026-08-13T11:00:00.000Z', isFinal: false },
      { number: 5, dueIso: '2026-08-16T08:00:00.000Z', isFinal: false },
      { number: 6, dueIso: '2026-08-19T11:00:00.000Z', isFinal: false },
      { number: 7, dueIso: '2026-08-22T08:00:00.000Z', isFinal: false },
      { number: 8, dueIso: '2026-08-25T11:00:00.000Z', isFinal: false },
      { number: 9, dueIso: '2026-09-05T08:00:00.000Z', isFinal: true },
    ],
  });
  assert.deepEqual(plain(second), {
    messageNumber: 1, sent: 0, failed: 0, skipped: 5, waitingForQuota: 0,
  });
  assert.deepEqual(JSON.parse(runtime.properties.SEPT5_CAMPAIGN_STATE), storedAfterFirst);
  assert.equal(runtime.mailCalls.length, 4);
  assert.deepEqual(new Set(runtime.mailCalls.map((message) => message.subject)),
    new Set(['Are you joining us on September 5?']));
  assert.deepEqual(runtime.lockActivity, { waits: [30000, 30000], releases: 2 });
});

test('activate before 9 a.m. Lagos on September 5 confirms and sends Email 1', () => {
  const activationAt = new Date('2026-09-05T07:59:59.000Z');
  class FixedDate extends Date {
    constructor(value) {
      super(value == null ? activationAt.getTime() : value);
    }
  }
  const runtime = createRuntime([
    applicationRow({ email: 'before-nine@example.com' }),
  ], { state: inactiveState(), Date: FixedDate, quota: 11 });

  const result = runtime.api.activateLiveSept5Campaign();

  assert.deepEqual(plain(result), {
    messageNumber: 1, sent: 1, failed: 0, skipped: 0, waitingForQuota: 0,
  });
  assert.match(runtime.uiAlerts[0].message,
    /Email 1 subject: Are you joining us on September 5\?/);
  assert.deepEqual(runtime.mailCalls.map((message) => message.subject), [
    'Are you joining us on September 5?',
  ]);
});

test('activate from 9 until before 10 a.m. Lagos confirms with Email 9 subject and sends only Email 9', () => {
  const activationAt = new Date('2026-09-05T08:30:00.000Z');
  class FixedDate extends Date {
    constructor(value) {
      super(value == null ? activationAt.getTime() : value);
    }
  }
  const runtime = createRuntime([
    applicationRow({ email: 'final-window@example.com' }),
  ], { state: inactiveState(), Date: FixedDate, quota: 11 });

  const result = runtime.api.activateLiveSept5Campaign();
  const stored = JSON.parse(runtime.properties.SEPT5_CAMPAIGN_STATE);

  assert.deepEqual(plain(result), {
    messageNumber: 9, sent: 1, failed: 0, skipped: 0, waitingForQuota: 0,
  });
  assert.match(runtime.uiAlerts[0].message,
    /Email 9 subject: We start today—and you can still join us/);
  assert.deepEqual(runtime.mailCalls.map((message) => message.subject), [
    'We start today—and you can still join us',
  ]);
  assert.equal(stored.activationIso, '2026-09-05T08:30:00.000Z');
  assert.deepEqual(stored.schedule, [
    { number: 9, dueIso: '2026-09-05T08:00:00.000Z', isFinal: true },
  ]);
});

test('activate at 10 a.m. Lagos rejects with the closed message and makes no changes', () => {
  const programStart = new Date('2026-09-05T09:00:00.000Z');
  class FixedDate extends Date {
    constructor(value) {
      super(value == null ? programStart.getTime() : value);
    }
  }
  const originalState = inactiveState();
  const runtime = createRuntime([
    applicationRow({ email: 'closed@example.com' }),
  ], { state: originalState, Date: FixedDate, quota: 11 });

  const result = runtime.api.activateLiveSept5Campaign();

  assert.equal(result, null);
  assert.deepEqual(JSON.parse(runtime.properties.SEPT5_CAMPAIGN_STATE), originalState);
  assert.equal(runtime.mailCalls.length, 0);
  assert.equal(runtime.uiAlerts.at(-1).message, 'Campaign closed because the program has started.');
});

test('activate confirmation crossing the 10 a.m. program start changes no state and sends nothing', () => {
  let currentNow = new Date('2026-09-05T08:59:59.000Z');
  const activity = [];
  class MutableDate extends Date {
    constructor(value) {
      super(value == null ? currentNow.getTime() : value);
    }
  }
  const originalState = inactiveState();
  const runtime = createRuntime([
    applicationRow({ email: 'deadline@example.com' }),
  ], {
    state: originalState,
    Date: MutableDate,
    quota: 11,
    activity,
    onAlert({ uiAlerts }) {
      if (uiAlerts.length === 1) currentNow = new Date('2026-09-05T09:00:00.000Z');
    },
  });

  const result = runtime.api.activateLiveSept5Campaign();

  assert.equal(result, null);
  assert.deepEqual(JSON.parse(runtime.properties.SEPT5_CAMPAIGN_STATE), originalState);
  assert.equal(runtime.mailCalls.length, 0);
  assert.equal(runtime.uiAlerts.at(-1).message, 'Campaign closed because the program has started.');
  assert.deepEqual(activity, ['alert', 'wait', 'release', 'alert']);
});

test('activate confirmation crossing the 9 a.m. due boundary aborts before sending a different email', () => {
  let currentNow = new Date('2026-09-05T07:59:59.000Z');
  const activity = [];
  class MutableDate extends Date {
    constructor(value) {
      super(value == null ? currentNow.getTime() : value);
    }
  }
  const originalState = inactiveState();
  const runtime = createRuntime([
    applicationRow({ email: 'due-changed@example.com' }),
  ], {
    state: originalState,
    Date: MutableDate,
    quota: 11,
    activity,
    onAlert({ uiAlerts }) {
      if (uiAlerts.length === 1) currentNow = new Date('2026-09-05T08:00:00.000Z');
    },
  });

  const result = runtime.api.activateLiveSept5Campaign();

  assert.equal(result, null);
  assert.match(runtime.uiAlerts[0].message,
    /Email 1 subject: Are you joining us on September 5\?/);
  assert.match(runtime.uiAlerts[1].message,
    /due email changed to Email 9.*Run Activate LIVE Sept 5 Campaign again/i);
  assert.deepEqual(JSON.parse(runtime.properties.SEPT5_CAMPAIGN_STATE), originalState);
  assert.equal(runtime.mailCalls.length, 0);
  assert.equal(runtime.workbook.getSheetByName('Sept 5 Campaign Log'), null);
  assert.deepEqual(activity, ['alert', 'wait', 'release', 'alert']);
});

test('activate delivery batch crossing 10 a.m. stops before the next MailApp call', () => {
  let currentNow = new Date('2026-09-05T08:59:50.000Z');
  class MutableDate extends Date {
    constructor(value) {
      super(value == null ? currentNow.getTime() : value);
    }
  }
  const runtime = createRuntime([
    applicationRow({ email: 'first-window@example.com' }),
    applicationRow({ email: 'blocked-at-start@example.com' }),
    applicationRow({ email: 'never-reserved@example.com' }),
  ], {
    state: activeState(),
    Date: MutableDate,
    quota: 13,
    beforeSend({ mailCalls }) {
      if (mailCalls.length === 0) currentNow = new Date('2026-09-05T09:00:00.000Z');
    },
  });

  const summary = runtime.api.sept5CampaignRunDue_(
    runtime.workbook,
    activeState(),
    new Date('2026-09-05T08:59:50.000Z')
  );
  const log = runtime.workbook.getSheetByName('Sept 5 Campaign Log');

  assert.deepEqual(plain(summary), {
    messageNumber: 9, sent: 1, failed: 0, skipped: 1, waitingForQuota: 0,
  });
  assert.deepEqual(runtime.mailCalls.map((message) => message.to), ['first-window@example.com']);
  assert.equal(log.getLastRow(), 3);
  assert.equal(log.readCell_(2, 7), 'SENT');
  assert.equal(log.readCell_(3, 7), 'SENDING');
  assert.match(runtime.application.readCell_(3, 8), /^SENDING — Email 9 of 9 on /);
  assert.equal(runtime.application.readCell_(4, 8), '');
});

test('pause blocks hourly and manual sends while preserving history, then activate resumes only the current due email', () => {
  let currentNow = new Date('2026-08-04T09:00:00.000Z');
  class MutableDate extends Date {
    constructor(value) {
      super(value == null ? currentNow.getTime() : value);
    }
  }
  const runtime = createRuntime([
    applicationRow({ email: 'resume@example.com' }),
  ], { state: inactiveState(), Date: MutableDate, quota: 11 });

  assert.equal(runtime.api.activateLiveSept5Campaign().messageNumber, 1);
  const originalSchedule = JSON.parse(runtime.properties.SEPT5_CAMPAIGN_STATE).schedule;
  const logAfterEmailOne = runtime.workbook.getSheetByName('Sept 5 Campaign Log').values.map((row) => [...row]);

  const paused = runtime.api.pauseSept5Campaign();
  const pausedState = JSON.parse(runtime.properties.SEPT5_CAMPAIGN_STATE);
  const pausedManual = runtime.api.runDueSept5CampaignEmails();
  const pausedHourly = runtime.api.sept5CampaignHourlyTrigger();

  assert.deepEqual(plain(paused), { active: false });
  assert.equal(pausedState.active, false);
  assert.equal(pausedState.activationIso, '2026-08-04T09:00:00.000Z');
  assert.deepEqual(pausedState.schedule, originalSchedule);
  assert.equal(runtime.application.readCell_(2, 8), 'STOPPED — Campaign paused');
  assert.deepEqual(plain(pausedManual), {
    messageNumber: null, sent: 0, failed: 0, skipped: 0, waitingForQuota: 0,
  });
  assert.deepEqual(plain(pausedHourly), plain(pausedManual));
  assert.equal(runtime.mailCalls.length, 1);
  assert.deepEqual(runtime.workbook.getSheetByName('Sept 5 Campaign Log').values, logAfterEmailOne);

  currentNow = new Date('2026-08-11T09:30:00.000Z');
  const resumed = runtime.api.activateLiveSept5Campaign();
  const duplicateManual = runtime.api.runDueSept5CampaignEmails();
  const duplicateHourly = runtime.api.sept5CampaignHourlyTrigger();
  const resumedState = JSON.parse(runtime.properties.SEPT5_CAMPAIGN_STATE);

  assert.deepEqual(plain(resumed), {
    messageNumber: 3, sent: 1, failed: 0, skipped: 0, waitingForQuota: 0,
  });
  assert.equal(resumedState.activationIso, '2026-08-04T09:00:00.000Z');
  assert.deepEqual(resumedState.schedule, originalSchedule);
  assert.deepEqual(runtime.mailCalls.map((message) => message.subject), [
    'Are you joining us on September 5?',
    'Turn Excel into a powerful career skill',
  ]);
  assert.deepEqual(plain(duplicateManual), {
    messageNumber: 3, sent: 0, failed: 0, skipped: 1, waitingForQuota: 0,
  });
  assert.deepEqual(plain(duplicateHourly), plain(duplicateManual));
  assert.equal(runtime.mailCalls.length, 2);
  assert.equal(runtime.workbook.getSheetByName('Sept 5 Campaign Log').getLastRow(), 3);
  assert.match(runtime.uiAlerts[1].message, /1 current eligible rows/);
  assert.match(runtime.uiAlerts[1].message, /Email 3 subject: Turn Excel into a powerful career skill/);
  assert.doesNotMatch(runtime.uiAlerts[1].message, /receive LIVE Email 1 immediately/);
});
