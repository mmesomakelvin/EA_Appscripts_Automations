function onOpen() {
  SpreadsheetApp.getUi().createMenu('Facilitator Emails')
    .addItem('Preview New Year greeting', 'previewNewYearGreeting')
    .addItem('Send test to myself', 'sendNewYearTest')
    .addSeparator()
    .addItem('Send New Year greetings', 'sendNewYearGreetings')
    .addToUi();
}

const NEW_YEAR_SUBJECT = 'Happy New Year from EduBridge Academy!';

function newYearHtml_(name, src) {
  const safeName = name.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">' +
    '<tr><td align="center" style="padding:8px 0 16px;font:18px/26px Arial,sans-serif">' +
    'Dear ' + safeName + ',</td></tr>' +
    '<tr><td align="center"><img src="' + src + '" width="600" ' +
    'style="display:block;width:100%;max-width:600px;height:auto;border:0;margin:0 auto" ' +
    'alt="Grateful to you! Thank you for teaching our learners in 2026. Happy New Year 2027 from EduBridge Academy!">' +
    '</td></tr></table>';
}

function newYearImage_(year) {
  if (year !== '2027') throw new Error('Update the 2027 artwork before starting another year.');
  const bytes = Utilities.base64Decode(newYearArtwork_());
  return Utilities.newBlob(bytes, 'image/png', 'EduBridge-New-Year-2027.png');
}

function newYearGreeting_(name, image) {
  return {
    name: 'EduBridge Academy',
    subject: NEW_YEAR_SUBJECT,
    htmlBody: newYearHtml_(name, 'cid:greeting'),
    inlineImages: { greeting: image },
    body: [
      'Dear ' + name + ',',
      'Grateful to you!',
      'Behind every confident learner in 2026 was someone willing to explain it one more time. ' +
        'That was you. Thank you for your time, your patience, and your heart. ' +
        "You didn't just teach, you helped people believe in what they could become. " +
        "Here's to a joyful and fulfilling 2027.",
      'With appreciation, EduBridge Academy',
    ].join('\n\n'),
  };
}

function newYearPlan_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Sheet1');
  if (!sheet) throw new Error('Could not find the facilitator list on Sheet1.');
  const [headers, ...rows] = sheet.getDataRange().getDisplayValues();
  const columns = headers.map(value => value.trim().toLowerCase());
  const nameIndex = columns.indexOf('facilitators');
  const emailIndex = columns.indexOf('email');
  if (nameIndex < 0 || emailIndex < 0) {
    throw new Error('Sheet1 needs Facilitators and Email headers in row 1.');
  }

  const year = Utilities.formatDate(new Date(), 'Africa/Lagos', 'yyyy');
  const history = PropertiesService.getScriptProperties().getProperties();
  const seen = new Set();
  const ready = [];
  const invalid = [];
  const pending = [];
  let sent = 0;
  let duplicates = 0;
  rows.forEach((row, index) => {
    const name = row[nameIndex].trim().replace(/\s+/g, ' ');
    const email = row[emailIndex].trim().toLowerCase();
    if (!name && !email) return;
    const rowNumber = index + 2;
    if (!name || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)) {
      invalid.push(rowNumber);
      return;
    }
    if (seen.has(email)) {
      duplicates++;
      return;
    }
    seen.add(email);
    const key = 'new-year:' + year + ':' + email;
    if (history[key] === 'sent') sent++;
    else if (history[key]) pending.push(rowNumber);
    else ready.push({ name, email, key, rowNumber });
  });

  const summary = [
    year + ' greetings — ' + ready.length + ' ready, ' + sent + ' already sent, ' + duplicates + ' duplicates.',
    invalid.length ? 'Skipped missing names or invalid addresses on rows ' + invalid.join(', ') : '',
    pending.length ? 'Check delivery for pending rows ' + pending.join(', ') : '',
  ].filter(Boolean).join('\n');
  return { year, ready, summary };
}

function newYearSampleName_(plan) {
  return plan.ready.length ? plan.ready[0].name : 'Facilitator';
}

function previewNewYearGreeting() {
  const plan = newYearPlan_();
  const html = '<p style="white-space:pre-line">' + plan.summary + '</p>' +
    newYearHtml_(newYearSampleName_(plan), 'data:image/png;base64,' + newYearArtwork_());
  const preview = HtmlService.createHtmlOutput(html).setWidth(640).setHeight(700);
  SpreadsheetApp.getUi().showModalDialog(preview, NEW_YEAR_SUBJECT);
}

function sendNewYearTest() {
  const to = Session.getEffectiveUser().getEmail();
  if (!to) throw new Error('Could not identify your test inbox.');
  const plan = newYearPlan_();
  const message = newYearGreeting_(newYearSampleName_(plan), newYearImage_(plan.year));
  message.subject = '[TEST] ' + message.subject;
  MailApp.sendEmail({ ...message, to });
  SpreadsheetApp.getUi().alert('Test sent to ' + to);
}

function sendNewYearGreetings() {
  const ui = SpreadsheetApp.getUi();
  const plan = newYearPlan_();
  if (!plan.ready.length) return ui.alert(plan.summary);

  const confirmation = 'SEND ' + plan.ready.length;
  const response = ui.prompt('Send New Year greetings', [
    plan.summary,
    'From ' + Session.getEffectiveUser().getEmail(),
    'Type ' + confirmation + ' to email each ready facilitator now.',
  ].join('\n\n'), ui.ButtonSet.OK_CANCEL);
  if (response.getSelectedButton() !== ui.Button.OK || response.getResponseText().trim() !== confirmation) return;

  // A Sheets prompt suspends execution. Lock and recheck the list after confirmation.
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  let result;
  try {
    result = deliverNewYearGreetings_(plan);
  } finally {
    lock.releaseLock();
  }
  ui.alert(result);
}

function deliverNewYearGreetings_(confirmed) {
  const current = newYearPlan_();
  if (JSON.stringify(current) !== JSON.stringify(confirmed)) {
    return 'The list or delivery status changed. Preview again before sending.';
  }
  if (MailApp.getRemainingDailyQuota() < current.ready.length) {
    return 'Insufficient daily email quota for this list. Try again later.';
  }

  const history = PropertiesService.getScriptProperties();
  const image = newYearImage_(current.year);
  let sent = 0;
  for (const recipient of current.ready) {
    // Reserve first so a timeout after MailApp accepts the message cannot cause a duplicate.
    history.setProperty(recipient.key, 'pending');
    try {
      MailApp.sendEmail({ ...newYearGreeting_(recipient.name, image), to: recipient.email });
      history.setProperty(recipient.key, 'sent');
      sent++;
    } catch (error) {
      console.error(error);
      return 'Sent ' + sent + '. Check delivery for row ' + recipient.rowNumber +
        ' before clearing its pending entry. Run again to continue with the other rows.';
    }
  }
  return 'Sent ' + sent + ' individual New Year greetings.';
}
