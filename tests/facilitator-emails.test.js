const test = require('node:test');
const assert = require('node:assert/strict');
const { loadAppsScript } = require('./apps-script-loader');

function setup(rows) {
  const mail = [];
  const history = {};
  const alerts = [];
  const ui = {
    alert: text => alerts.push(text),
    showModalDialog: html => alerts.push(html),
    Button: { OK: 'OK' },
    ButtonSet: { OK_CANCEL: 'OK_CANCEL' },
    prompt: () => ({ getSelectedButton: () => 'OK', getResponseText: () => 'SEND 2' }),
  };
  const mailApp = {
    getRemainingDailyQuota: () => 50,
    sendEmail: message => mail.push(message),
  };
  const lock = {
    waitLock() { this.held = true; },
    releaseLock() { this.held = false; },
  };
  const sheet = { getDataRange: () => ({ getDisplayValues: () => rows }) };
  const { exports: api } = loadAppsScript(
    'projects/facilitator-emails/Source/Code.js',
    '({previewNewYearGreeting, sendNewYearTest, sendNewYearGreetings})',
    {
      SpreadsheetApp: {
        getActiveSpreadsheet: () => ({ getSheetByName: name => name === 'Sheet1' && sheet }),
        getUi: () => ui,
      },
      Session: { getEffectiveUser: () => ({ getEmail: () => 'operator@example.org' }) },
      MailApp: mailApp,
      PropertiesService: { getScriptProperties: () => ({
        getProperties: () => ({ ...history }),
        setProperty: (key, value) => { history[key] = value; },
      }) },
      HtmlService: { createHtmlOutput: html => ({
        setWidth() { return this; },
        setHeight() { return html; },
      }) },
      newYearArtwork_: () => 'aW1hZ2U=',
      Utilities: {
        formatDate: () => '2027',
        base64Decode: value => Buffer.from(value, 'base64'),
        newBlob: (bytes, type, name) => ({ bytes, type, name }),
      },
      LockService: { getScriptLock: () => lock },
      console: { error() {} },
    }
  );
  return { api, mail, history, alerts, ui, mailApp, lock };
}

function list() {
  return [
    ['Facilitators', 'Email'],
    ['Ada', ' Ada@example.org '],
    ['Ada', 'ADA@example.org'],
    ['Kay', 'kay@example.org'],
    ['Invalid', 'first@example.org,second@example.org'],
    ['', 'missing@example.org'],
    ['', ''],
  ];
}

test('preview and test leave the campaign untouched and only send to the operator', () => {
  const { api, alerts, mail, history } = setup(list());
  api.previewNewYearGreeting();
  assert.match(alerts[0], /2 ready.*1 duplicates/);
  assert.match(alerts[0], /rows 5, 6/);
  assert.match(alerts[0], /Dear Ada,[\s\S]*<img/);
  assert.match(alerts[0], /src="data:image\/png;base64,aW1hZ2U="/);
  assert.equal(mail.length, 0);
  api.sendNewYearTest();
  assert.deepEqual(mail.map(m => m.to), ['operator@example.org']);
  assert.match(mail[0].subject, /^\[TEST\]/);
  assertArtwork(mail[0], 'Ada');
  assert.deepEqual(history, {});
});

function assertArtwork(message, name) {
  assert.match(message.htmlBody, /align="center"/);
  assert.match(message.htmlBody, /src="cid:greeting"/);
  assert.match(message.htmlBody, /width:100%;max-width:600px;height:auto/);
  assert.equal(message.htmlBody.split('<img')[0].replace(/<[^>]+>/g, ''), 'Dear ' + name + ',');
  assert.ok(message.body.startsWith('Dear ' + name + ',\n\n'));
  assert.equal(message.inlineImages.greeting.type, 'image/png');
  assert.equal(message.inlineImages.greeting.bytes.toString(), 'image');
  assert.match(message.body, /Grateful to you![\s\S]*2027/);
}

test('confirmed delivery embeds the artwork once per distinct email and skips reruns', () => {
  const { api, mail, history, lock } = setup(list());
  api.sendNewYearGreetings();
  api.sendNewYearGreetings();
  assert.deepEqual(mail.map(m => m.to), ['ada@example.org', 'kay@example.org']);
  assertArtwork(mail[0], 'Ada');
  assertArtwork(mail[1], 'Kay');
  assert.equal(history['new-year:2027:kay@example.org'], 'sent');
  assert.equal(lock.held, false);
});

test('the greeting keeps full names and treats sheet names as text', () => {
  const rows = list();
  rows[1][0] = '  Dr. Ada  O\'Neil & <Team> ';
  const { api, mail, alerts } = setup(rows);
  api.previewNewYearGreeting();
  api.sendNewYearGreetings();
  for (const html of [alerts[0], mail[0].htmlBody]) {
    assert.match(html, /Dear Dr\. Ada O'Neil &amp; &lt;Team&gt;,/);
  }
  assert.ok(mail[0].body.startsWith("Dear Dr. Ada O'Neil & <Team>,"));
});

test('preview and self-test use a generic greeting when no facilitator is ready', () => {
  const { api, mail, alerts } = setup([['Facilitators', 'Email']]);
  api.previewNewYearGreeting();
  api.sendNewYearTest();
  assert.match(alerts[0], /Dear Facilitator,/);
  assertArtwork(mail[0], 'Facilitator');
});

test('a wrong count, changed list or low quota prevents sending', () => {
  const rows = list();
  const { api, mail, ui, mailApp, history } = setup(rows);
  const prompt = ui.prompt;
  ui.prompt = () => ({ getSelectedButton: () => 'OK', getResponseText: () => 'SEND 3' });
  api.sendNewYearGreetings();
  ui.prompt = () => {
    rows[3][1] = 'changed@example.org';
    return prompt();
  };
  api.sendNewYearGreetings();
  ui.prompt = prompt;
  mailApp.getRemainingDailyQuota = () => 1;
  api.sendNewYearGreetings();
  assert.equal(mail.length, 0);
  assert.deepEqual(history, {});
});

test('an interrupted delivery holds the uncertain row for review and releases the lock', () => {
  const { api, mailApp, alerts, history, lock } = setup(list());
  mailApp.sendEmail = () => { throw new Error('Interrupted'); };
  api.sendNewYearGreetings();
  assert.match(alerts[0], /row 2/);
  assert.equal(history['new-year:2027:ada@example.org'], 'pending');
  assert.equal(lock.held, false);
  api.previewNewYearGreeting();
  assert.match(alerts[1], /1 ready/);
  assert.match(alerts[1], /pending rows 2/);
});

test('missing facilitator headers block delivery', () => {
  const { api, mail } = setup([['Other', 'Email']]);
  assert.throws(api.sendNewYearGreetings, /headers/);
  assert.equal(mail.length, 0);
});
