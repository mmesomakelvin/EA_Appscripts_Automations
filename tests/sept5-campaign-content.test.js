const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadAppsScript } = require('./apps-script-loader');
const { FakeSheet, FakeWorkbook } = require('./fake-spreadsheet');

const sourcePath = path.join(__dirname, '..', 'Source', '9 - Sept 5 Reminder Campaign.js');

function lagosDateParts(date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Lagos',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date).reduce((result, part) => {
    result[part.type] = part.value;
    return result;
  }, {});
  return parts;
}

const { exports: api } = loadAppsScript(sourcePath, `({
  SEPT5_CAMPAIGN_CONFIG,
  sept5CampaignBuildTemplates_,
  sept5CampaignRenderTemplate_,
  sept5CampaignBuildSchedule_,
  sept5CampaignDeserializeSchedule_,
  sept5CampaignNormalize_,
  sept5CampaignEscapeHtml_,
  sept5CampaignParseLocalDate_,
  sept5CampaignFormatTimestamp_,
})`, {
  Utilities: {
    formatDate(date, timeZone, pattern) {
      assert.equal(timeZone, 'Africa/Lagos');
      assert.equal(pattern, 'yyyy-MM-dd HH:mm:ss');
      const parts = lagosDateParts(date);
      return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}:${parts.second}`;
    },
    parseDate(value, timeZone, pattern) {
      assert.equal(timeZone, 'Africa/Lagos');
      assert.equal(pattern, 'yyyy-MM-dd HH:mm:ss');
      const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(value);
      if (!match) throw new Error(`Invalid local date: ${value}`);
      return new Date(Date.UTC(
        Number(match[1]),
        Number(match[2]) - 1,
        Number(match[3]),
        Number(match[4]) - 1,
        Number(match[5]),
        Number(match[6])
      ));
    },
  },
});

test('approved campaign templates render all nine personalized messages', () => {
  const templates = api.sept5CampaignBuildTemplates_();
  assert.deepEqual(Array.from(templates, (item) => item.subject), [
    'Are you joining us on September 5?',
    'Your data career can begin this September',
    'Turn Excel into a powerful career skill',
    'Learn the language behind business data',
    'Build dashboards that decision-makers understand',
    'Technical skills are only half the story',
    'The September 5 class is filling up',
    'Don\u2019t postpone the opportunity you applied for',
    'We start today\u2014and you can still join us',
  ]);

  const receiptSentence =
    'Make payment using the account details below to secure your spot, and send us a copy of the receipt once payment is made.';

  templates.forEach((template) => {
    const rendered = api.sept5CampaignRenderTemplate_(template.number, 'Ada');
    assert.match(rendered.body, /^Hi Ada,/);
    assert.doesNotMatch(rendered.body, /\{\{First Name\}\}/);
    assert.match(rendered.body, /September 5/);
    assert.match(rendered.body, /₦87,500/);
    assert.match(rendered.body, /₦175,000/);
    assert.match(rendered.body, /Zenith Bank/);
    assert.match(rendered.body, /1310251311/);
    assert.match(rendered.body, /EduBridge Academy International Limited/);
    assert.match(rendered.body, /YES/);
    assert.match(rendered.body, /NO/);
    assert.match(rendered.body, /09034569802/);
    assert.ok(rendered.body.includes(receiptSentence));
    assert.ok(rendered.htmlBody.includes(receiptSentence));
  });

  assert.match(api.sept5CampaignRenderTemplate_(3, 'Ada').body, /Excel/);
  assert.match(api.sept5CampaignRenderTemplate_(4, 'Ada').body, /SQL/);
  assert.match(api.sept5CampaignRenderTemplate_(5, 'Ada').body, /Power BI/);
  assert.match(api.sept5CampaignRenderTemplate_(6, 'Ada').body, /business communication/);
  assert.match(api.sept5CampaignRenderTemplate_(7, 'Ada').body, /class is filling up/);
  const finalEmail = api.sept5CampaignRenderTemplate_(9, 'Ada').body;
  assert.match(finalEmail, /starts today/);
  assert.match(finalEmail, /10:00 a\.m\./);
  assert.match(finalEmail, /University of Lagos Staff School, Yaba/);
  templates.forEach((template) => {
    const body = api.sept5CampaignRenderTemplate_(template.number, 'Ada').body;
    assert.doesNotMatch(body, /salary|job guarantee|testimonial|\b\d+ remaining seats?\b/i);
  });
});

test('template rendering defaults, escapes HTML, and rejects unknown email numbers', () => {
  const fallback = api.sept5CampaignRenderTemplate_(1, '  ');
  assert.match(fallback.body, /^Hi Aspiring Data Professional,/);

  const rendered = api.sept5CampaignRenderTemplate_(1, '<Ada & Co>');
  assert.match(rendered.htmlBody, /Hi &lt;Ada &amp; Co&gt;,/);
  assert.throws(
    () => api.sept5CampaignRenderTemplate_(10, 'Ada'),
    /Unknown Sept 5 campaign email number: 10/
  );
});

test('global cohort schedule uses Lagos calendar dates and preserves only the final September 5 email', () => {
  const schedule = api.sept5CampaignBuildSchedule_(new Date('2026-08-04T08:15:00.000Z'));
  assert.deepEqual(Array.from(schedule, (item) => [item.number, item.dueAt.toISOString()]), [
    [1, '2026-08-04T08:15:00.000Z'],
    [2, '2026-08-07T11:00:00.000Z'],
    [3, '2026-08-10T08:00:00.000Z'],
    [4, '2026-08-13T11:00:00.000Z'],
    [5, '2026-08-16T08:00:00.000Z'],
    [6, '2026-08-19T11:00:00.000Z'],
    [7, '2026-08-22T08:00:00.000Z'],
    [8, '2026-08-25T11:00:00.000Z'],
    [9, '2026-09-05T08:00:00.000Z'],
  ]);

  const lateSchedule = api.sept5CampaignBuildSchedule_(new Date('2026-08-25T08:15:00.000Z'));
  assert.deepEqual(Array.from(lateSchedule, (item) => item.number), [1, 2, 3, 4, 9]);
  assert.equal(lateSchedule.filter((item) => item.number === 9).length, 1);
  assert.equal(lateSchedule.at(-1).dueAt.toISOString(), '2026-09-05T08:00:00.000Z');
});

test('global cohort schedule omits Email 1 when activation is at or after the final send', () => {
  const finalSendActivation = api.sept5CampaignBuildSchedule_(new Date('2026-09-05T08:00:00.000Z'));
  assert.deepEqual(Array.from(finalSendActivation, (item) => [item.number, item.dueAt.toISOString()]), [
    [9, '2026-09-05T08:00:00.000Z'],
  ]);

  const afterFinalActivation = api.sept5CampaignBuildSchedule_(new Date('2026-09-05T08:00:01.000Z'));
  assert.deepEqual(Array.from(afterFinalActivation, (item) => [item.number, item.dueAt.toISOString()]), [
    [9, '2026-09-05T08:00:00.000Z'],
  ]);
});

test('stored schedules deserialize to valid dates and retain their final flags', () => {
  const schedule = api.sept5CampaignBuildSchedule_(new Date('2026-08-04T08:15:00.000Z'));
  const stored = schedule.map((item) => ({
    number: item.number,
    dueIso: item.dueAt.toISOString(),
    isFinal: item.isFinal,
  }));
  const restored = api.sept5CampaignDeserializeSchedule_(stored);
  assert.deepEqual(
    Array.from(restored, (item) => [item.number, item.dueAt.toISOString(), item.isFinal]),
    Array.from(schedule, (item) => [item.number, item.dueAt.toISOString(), item.isFinal])
  );
  assert.throws(
    () => api.sept5CampaignDeserializeSchedule_([{ number: 1, dueIso: 'not-a-date', isFinal: false }]),
    /Invalid Sept 5 campaign schedule date/
  );
});

test('supporting helpers normalize, escape, parse, and format predictable values', () => {
  assert.equal(api.sept5CampaignNormalize_('  Ada@Example.com '), 'ada@example.com');
  assert.equal(api.sept5CampaignEscapeHtml_('<Ada & "Co">'), '&lt;Ada &amp; &quot;Co&quot;&gt;');
  assert.equal(
    api.sept5CampaignParseLocalDate_('2026-09-05 09:00:00').toISOString(),
    '2026-09-05T08:00:00.000Z'
  );
  assert.equal(
    api.sept5CampaignFormatTimestamp_(new Date('2026-09-05T08:00:00.000Z')),
    '2026-09-05 09:00:00'
  );
});

function createCampaignOperatorRuntime(options = {}) {
  const application = new FakeSheet('Application sheet', [
    [
      'Email', 'Name', 'Assessment Status', 'Admission Status', 'Payment Status',
      'Admission Email Status', 'Sept 5 Availability', 'Sept 5 Reminder Status',
    ],
    ['ada@example.com', 'Ada', 'Done', 'Admitted', 'Not Paid', 'SENT on 2026-08-04', '', ''],
  ]);
  const liveLog = new FakeSheet('Sept 5 Campaign Log', [
    ['Unique Key', 'Email', 'Name', 'Campaign Email Number', 'Scheduled Date/Time', 'Actual Attempt Time', 'Result', 'Error'],
    ['ada@example.com|sept-5-2026|1', 'ada@example.com', 'Ada', 1, '', '', 'SENT', ''],
  ]);
  const workbook = new FakeWorkbook([application, liveLog]);
  workbook.getId = () => 'workbook-123';
  const properties = { SEPT5_CAMPAIGN_STATE: JSON.stringify({ active: true, schedule: [{ number: 1 }] }) };
  const mailCalls = [];
  const prompts = [];
  const alerts = [];
  const ui = {
    Button: { OK: 'OK', CANCEL: 'CANCEL' },
    ButtonSet: { OK_CANCEL: 'OK_CANCEL' },
    prompt(title, message) {
      prompts.push({ title, message });
      return {
        getSelectedButton: () => options.cancel ? 'CANCEL' : 'OK',
        getResponseText: () => options.address == null ? 'tester@example.com' : options.address,
      };
    },
    alert(message) { alerts.push(message); },
  };
  return {
    workbook,
    application,
    liveLog,
    properties,
    mailCalls,
    prompts,
    alerts,
    globals: {
      SpreadsheetApp: {
        getActiveSpreadsheet: () => workbook,
        getUi: () => ui,
        newDataValidation() {
          return {
            requireValueInList() { return this; },
            setAllowInvalid() { return this; },
            build() { return {}; },
          };
        },
      },
      MailApp: {
        getRemainingDailyQuota: () => options.quota == null ? 100 : options.quota,
        sendEmail(message) { mailCalls.push(message); },
      },
      PropertiesService: {
        getScriptProperties: () => ({
          getProperty: (key) => properties[key] || null,
          setProperty: (key, value) => { properties[key] = value; },
        }),
      },
    },
  };
}

function loadCampaignOperators(runtime) {
  return loadAppsScript(sourcePath, `({
    previewSept5CampaignEmails: typeof previewSept5CampaignEmails === 'undefined' ? undefined : previewSept5CampaignEmails,
    sendTestSept5CampaignEmails: typeof sendTestSept5CampaignEmails === 'undefined' ? undefined : sendTestSept5CampaignEmails,
  })`, runtime.globals).exports;
}

test('preview writes exactly nine unsent assembled campaign messages without mail or Application changes', () => {
  const runtime = createCampaignOperatorRuntime();
  const beforeApplication = JSON.stringify(runtime.application.values);
  const beforeLog = JSON.stringify(runtime.liveLog.values);
  const beforeState = runtime.properties.SEPT5_CAMPAIGN_STATE;
  const operators = loadCampaignOperators(runtime);

  const result = operators.previewSept5CampaignEmails();

  const preview = runtime.workbook.getSheetByName('Sept 5 Campaign Preview');
  assert.equal(result.previewed, 9);
  assert.equal(preview.getLastRow(), 10);
  assert.deepEqual(preview.values[0], [
    'Message Number', 'Intended Timing', 'Subject', 'Plain-Text Body', 'HTML Body', 'Status',
  ]);
  preview.values.slice(1).forEach((row, index) => {
    assert.equal(row[0], index + 1);
    assert.ok(String(row[1]).trim());
    assert.match(row[2], /./);
    assert.match(row[3], /^Hi Aspiring Data Professional,/);
    assert.match(row[4], /<p>Hi Aspiring Data Professional,/);
    assert.equal(row[5], 'NOT SENT');
  });
  assert.equal(runtime.mailCalls.length, 0);
  assert.equal(JSON.stringify(runtime.application.values), beforeApplication);
  assert.equal(JSON.stringify(runtime.liveLog.values), beforeLog);
  assert.equal(runtime.properties.SEPT5_CAMPAIGN_STATE, beforeState);
});

test('TEST sends all nine campaign messages only to one entered address without LIVE mutations', () => {
  const runtime = createCampaignOperatorRuntime({ address: 'test.recipient@example.com' });
  const beforeApplication = JSON.stringify(runtime.application.values);
  const beforeLog = JSON.stringify(runtime.liveLog.values);
  const beforeState = runtime.properties.SEPT5_CAMPAIGN_STATE;
  const operators = loadCampaignOperators(runtime);

  const result = operators.sendTestSept5CampaignEmails();

  assert.deepEqual({ ...result }, { sent: 9, recipient: 'test.recipient@example.com' });
  assert.equal(runtime.prompts.length, 1);
  assert.equal(runtime.mailCalls.length, 9);
  runtime.mailCalls.forEach((message, index) => {
    assert.equal(message.to, 'test.recipient@example.com');
    assert.match(message.subject, new RegExp(`^\\[TEST Email ${index + 1} of 9\\] `));
    assert.match(message.body, new RegExp(`original campaign email number: ${index + 1}`, 'i'));
    assert.match(message.htmlBody, /<p>/);
  });
  assert.equal(JSON.stringify(runtime.application.values), beforeApplication);
  assert.equal(JSON.stringify(runtime.liveLog.values), beforeLog);
  assert.equal(runtime.properties.SEPT5_CAMPAIGN_STATE, beforeState);
});

test('TEST refuses cancelled, invalid, and quota-insufficient requests without sending', () => {
  [
    createCampaignOperatorRuntime({ cancel: true }),
    createCampaignOperatorRuntime({ address: 'not-an-email' }),
    createCampaignOperatorRuntime({ quota: 18 }),
  ].forEach((runtime) => {
    const beforeApplication = JSON.stringify(runtime.application.values);
    const beforeLog = JSON.stringify(runtime.liveLog.values);
    const beforeState = runtime.properties.SEPT5_CAMPAIGN_STATE;
    const operators = loadCampaignOperators(runtime);

    const result = operators.sendTestSept5CampaignEmails();

    assert.equal(result.sent, 0);
    assert.equal(runtime.mailCalls.length, 0);
    assert.equal(JSON.stringify(runtime.application.values), beforeApplication);
    assert.equal(JSON.stringify(runtime.liveLog.values), beforeLog);
    assert.equal(runtime.properties.SEPT5_CAMPAIGN_STATE, beforeState);
  });
  const quotaRuntime = createCampaignOperatorRuntime({ quota: 18 });
  const quotaOperators = loadCampaignOperators(quotaRuntime);
  quotaOperators.sendTestSept5CampaignEmails();
  assert.match(quotaRuntime.alerts.join('\n'), /required.*19.*available.*18/i);
});
