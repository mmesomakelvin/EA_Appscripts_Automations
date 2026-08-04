const SEPT5_CAMPAIGN_CONFIG = Object.freeze({
  id: 'sept-5-2026',
  applicationSheet: 'Application sheet',
  logSheet: 'Sept 5 Campaign Log',
  previewSheet: 'Sept 5 Campaign Preview',
  availabilityHeader: 'Sept 5 Availability',
  statusHeader: 'Sept 5 Reminder Status',
  timeZone: 'Africa/Lagos',
  finalSendIso: '2026-09-05T08:00:00.000Z',
  programStartIso: '2026-09-05T09:00:00.000Z',
  finalCutoffIso: '2026-09-05T23:00:00.000Z',
  quotaReserve: 10,
  initialInstallment: '₦87,500',
  fullFee: '₦175,000',
  bankName: 'Zenith Bank',
  accountNumber: '1310251311',
  accountName: 'EduBridge Academy International Limited',
  contactPhone: '09034569802',
});

const SEPT5_SHARED_AVAILABILITY_AND_PAYMENT_BLOCK = `Please reply to this email with one of these responses:

YES — I am available for the September 5 cohort.
NO — I will not be attending this cohort.

You can pay the {{initialInstallment}} initial installment or the full program fee of {{fullFee}}.

Make payment using the account details below to secure your spot, and send us a copy of the receipt once payment is made.

Bank: {{bankName}}
Account Number: {{accountNumber}}
Account Name: {{accountName}}

If you need clarification, call {{contactPhone}}.

Kind regards,
EduBridge Academy Admissions Team`;

const SEPT5_CAMPAIGN_TEMPLATES = Object.freeze([
  Object.freeze({
    number: 1,
    subject: 'Are you joining us on September 5?',
    body: `Hi {{First Name}},

Congratulations again on your admission to the EduBridge Academy Data School.

The next cohort begins on Saturday, September 5, 2026, and we are now confirming the students who will be joining us. You have already taken the important first step by applying and earning admission. The next step is to confirm your availability and secure your place.

This is a practical, weekends-only hybrid program designed to help you build job-relevant data analysis skills while keeping your weekday commitments.

Please do not leave your decision until the last minute. Let us know whether to expect you in the September 5 cohort.

${SEPT5_SHARED_AVAILABILITY_AND_PAYMENT_BLOCK}`,
  }),
  Object.freeze({
    number: 2,
    subject: 'Your data career can begin this September',
    body: `Hi {{First Name}},

Many people want a career change, but progress begins when learning becomes structured, practical, and accountable.

The EduBridge Academy Data School is designed to move you beyond watching disconnected tutorials. Over 10 weekends, you will learn through guided instruction, hands-on exercises, assignments, and practical business scenarios.

You will develop the ability to work with data, find useful patterns, build reports, and communicate insights that support better decisions. These are skills used across finance, operations, sales, marketing, healthcare, technology, and many other industries.

September 5 can become the date you stopped postponing your data journey and started building it properly.

${SEPT5_SHARED_AVAILABILITY_AND_PAYMENT_BLOCK}`,
  }),
  Object.freeze({
    number: 3,
    subject: 'Turn Excel into a powerful career skill',
    body: `Hi {{First Name}},

Excel is used in countless workplaces, but there is a major difference between entering data and using Excel to solve real business problems.

In the Data School, you will strengthen your ability to organize information, clean messy data, apply formulas, summarize performance, identify trends, and present findings clearly. You will learn to approach spreadsheets with the mindset of an analyst—not simply as tables of numbers.

Strong Excel skills can help you work faster, answer business questions with evidence, and become more valuable in almost any professional role.

The September 5 cohort is an opportunity to develop these skills through structured practice instead of trial and error.

${SEPT5_SHARED_AVAILABILITY_AND_PAYMENT_BLOCK}`,
  }),
  Object.freeze({
    number: 4,
    subject: 'Learn the language behind business data',
    body: `Hi {{First Name}},

Businesses store enormous amounts of information in databases. SQL is the skill that allows analysts to ask those databases the right questions and retrieve useful answers.

During the program, you will learn how to work with SQL Server Management Studio, write queries, filter and combine data, calculate business measures, and explore the information behind reports and decisions.

SQL is more than another tool to list on your CV. It helps you become someone who can independently find the data needed to investigate a problem.

If building practical, employer-relevant skills matters to you, confirm your September 5 availability and secure your place.

${SEPT5_SHARED_AVAILABILITY_AND_PAYMENT_BLOCK}`,
  }),
  Object.freeze({
    number: 5,
    subject: 'Build dashboards that decision-makers understand',
    body: `Hi {{First Name}},

Good analysis is valuable, but its impact depends on whether other people can understand and act on it.

Power BI helps analysts transform data into interactive dashboards, performance summaries, and visual stories. In the EduBridge Academy Data School, you will learn how to prepare data, build meaningful visualizations, track important measures, and communicate what the numbers are saying.

The goal is not to create colourful charts for their own sake. It is to help decision-makers see what is happening, understand why it matters, and know what action to take.

This combination of technical analysis and clear storytelling is a major part of becoming an effective data professional.

${SEPT5_SHARED_AVAILABILITY_AND_PAYMENT_BLOCK}`,
  }),
  Object.freeze({
    number: 6,
    subject: 'Technical skills are only half the story',
    body: `Hi {{First Name}},

Knowing how to calculate an answer is important. Knowing how to explain that answer clearly is what makes people trust and use your work.

That is why the Data School includes business communication alongside Excel, SQL, and Power BI. You will practise presenting findings, structuring recommendations, and translating technical work into language that colleagues and decision-makers can understand.

The weekends-only hybrid format gives you structure, direct guidance, classroom interaction, and continued learning support without requiring you to abandon your weekday responsibilities.

If you are serious about becoming a well-rounded data professional—not only a software user—the September 5 cohort was designed with that goal in mind.

${SEPT5_SHARED_AVAILABILITY_AND_PAYMENT_BLOCK}`,
  }),
  Object.freeze({
    number: 7,
    subject: 'The September 5 class is filling up',
    body: `Hi {{First Name}},

Enrollment for the September 5 Data School cohort is progressing, and the class is filling up.

You have already earned admission, but admission alone does not complete enrollment. Your place is secured when you confirm your availability and make your payment.

Waiting until every doubt disappears often means missing the right opportunity. You do not need to know everything before you begin—the purpose of the program is to give you the structure, practical tools, and expert guidance needed to grow.

If this cohort fits your goals, act while enrollment is still open. Confirm that you are attending and secure your place with the initial installment or full payment.

${SEPT5_SHARED_AVAILABILITY_AND_PAYMENT_BLOCK}`,
  }),
  Object.freeze({
    number: 8,
    subject: 'Don’t postpone the opportunity you applied for',
    body: `Hi {{First Name}},

You applied to the EduBridge Academy Data School because something about a future in data appealed to you. You completed the assessment and earned admission. The remaining decision is whether you will take the next step.

The September 5 cohort will give you a structured path through Excel, SQL, Power BI, analytical thinking, and business communication. It will also give you deadlines, practice, feedback, and a community—things that are difficult to reproduce when learning alone.

There will always be reasons to wait. Progress usually begins when you choose a date, make a commitment, and start.

If you intend to join this cohort, confirm now and complete the payment needed to secure your place.

${SEPT5_SHARED_AVAILABILITY_AND_PAYMENT_BLOCK}`,
  }),
  Object.freeze({
    number: 9,
    subject: 'We start today—and you can still join us',
    body: `Hi {{First Name}},

The EduBridge Academy Data School September cohort starts today.

If you have been interested but have not completed your enrollment, you can still contact us immediately about joining the program. Today’s physical class begins at 10:00 a.m. at the University of Lagos Staff School, Yaba.

The program runs for 10 weekends and covers practical Excel, SQL, Power BI, analytical thinking, and business communication. This is your final campaign reminder for the September 5 cohort.

Reply YES now if you want to join, or call {{contactPhone}} immediately so the admissions team can guide you.

You can pay the {{initialInstallment}} initial installment or the full program fee of {{fullFee}}.

Make payment using the account details below to secure your spot, and send us a copy of the receipt once payment is made.

Bank: {{bankName}}
Account Number: {{accountNumber}}
Account Name: {{accountName}}

If you will not attend this cohort, reply NO and we will stop further campaign messages.

Kind regards,
EduBridge Academy Admissions Team`,
  }),
]);

function sept5CampaignNormalize_(value) {
  return String(value == null ? '' : value).trim().toLowerCase();
}

function sept5CampaignEscapeHtml_(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sept5CampaignTemplateValues_(firstName) {
  const safeFirstName = String(firstName == null ? '' : firstName).trim() || 'Aspiring Data Professional';
  return Object.assign({ 'First Name': safeFirstName }, SEPT5_CAMPAIGN_CONFIG);
}

function sept5CampaignInterpolate_(template, values) {
  return template.replace(/\{\{([^}]+)\}\}/g, (match, key) => {
    return Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match;
  });
}

function sept5CampaignPlainTextToHtml_(body) {
  return sept5CampaignEscapeHtml_(body)
    .split(/\n\n+/)
    .map((paragraph) => `<p>${paragraph.replace(/\n/g, '<br>')}</p>`)
    .join('\n');
}

function sept5CampaignBuildTemplates_() {
  return SEPT5_CAMPAIGN_TEMPLATES;
}

function sept5CampaignRenderTemplate_(messageNumber, firstName) {
  const template = SEPT5_CAMPAIGN_TEMPLATES.find((item) => item.number === Number(messageNumber));
  if (!template) {
    throw new Error(`Unknown Sept 5 campaign email number: ${messageNumber}`);
  }

  const values = sept5CampaignTemplateValues_(firstName);
  const body = sept5CampaignInterpolate_(template.body, values);
  return {
    subject: template.subject,
    body,
    htmlBody: sept5CampaignPlainTextToHtml_(body),
  };
}

function sept5CampaignFormatTimestamp_(date) {
  return Utilities.formatDate(date, SEPT5_CAMPAIGN_CONFIG.timeZone, 'yyyy-MM-dd HH:mm:ss');
}

function sept5CampaignParseLocalDate_(value) {
  return Utilities.parseDate(value, SEPT5_CAMPAIGN_CONFIG.timeZone, 'yyyy-MM-dd HH:mm:ss');
}

function sept5CampaignBuildSchedule_(activationDate) {
  if (!activationDate || typeof activationDate.getTime !== 'function' || Number.isNaN(activationDate.getTime())) {
    throw new Error('Sept 5 campaign activation date must be a valid Date.');
  }

  const activationLocal = sept5CampaignFormatTimestamp_(activationDate);
  const activationDatePart = activationLocal.slice(0, 10);
  const [year, month, day] = activationDatePart.split('-').map(Number);
  const finalDueAt = new Date(SEPT5_CAMPAIGN_CONFIG.finalSendIso);
  const schedule = [];
  if (activationDate.getTime() < finalDueAt.getTime()) {
    schedule.push({ number: 1, dueAt: activationDate, isFinal: false });
  }

  for (let number = 2; number <= 8; number += 1) {
    const localDay = new Date(Date.UTC(year, month - 1, day + (number - 1) * 3));
    const datePart = localDay.toISOString().slice(0, 10);
    const hour = number % 2 === 0 ? '12' : '09';
    const dueAt = sept5CampaignParseLocalDate_(`${datePart} ${hour}:00:00`);
    if (dueAt.getTime() < finalDueAt.getTime()) {
      schedule.push({ number, dueAt, isFinal: false });
    }
  }

  schedule.push({ number: 9, dueAt: finalDueAt, isFinal: true });
  return schedule;
}

function sept5CampaignDeserializeSchedule_(storedSchedule) {
  if (!Array.isArray(storedSchedule)) {
    throw new Error('Sept 5 campaign schedule must be an array.');
  }
  return storedSchedule.map((item) => {
    const dueAt = new Date(item.dueIso);
    if (Number.isNaN(dueAt.getTime())) {
      throw new Error(`Invalid Sept 5 campaign schedule date: ${item.dueIso}`);
    }
    return { number: item.number, dueAt, isFinal: Boolean(item.isFinal) };
  });
}

function sept5CampaignResolveColumns_(headers) {
  const definitions = [
    ['email', 'Email'],
    ['name', 'Name'],
    ['assessment', 'Assessment Status'],
    ['admission', 'Admission Status'],
    ['payment', 'Payment Status'],
    ['admissionEmailStatus', 'Admission Email Status'],
    ['availability', SEPT5_CAMPAIGN_CONFIG.availabilityHeader],
    ['reminderStatus', SEPT5_CAMPAIGN_CONFIG.statusHeader],
  ];
  const indexes = new Map();
  headers.forEach((header, index) => {
    const normalized = sept5CampaignNormalize_(header);
    if (!indexes.has(normalized)) indexes.set(normalized, index);
  });

  const columns = {};
  const missing = [];
  definitions.forEach(([key, label]) => {
    const index = indexes.get(sept5CampaignNormalize_(label));
    if (typeof index === 'undefined') {
      missing.push(label);
    } else {
      columns[key] = index;
    }
  });
  if (missing.length > 0) {
    throw new Error(`Missing required Application columns: ${missing.join(', ')}`);
  }
  return columns;
}

function sept5CampaignLooksLikeEmail_(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value == null ? '' : value).trim());
}

function sept5CampaignClassifyRow_(row, columns) {
  if (!sept5CampaignLooksLikeEmail_(row[columns.email])) {
    return { eligible: false, reason: 'invalid-email' };
  }
  if (sept5CampaignNormalize_(row[columns.assessment]) !== 'done') {
    return { eligible: false, reason: 'assessment' };
  }
  if (sept5CampaignNormalize_(row[columns.admission]) !== 'admitted') {
    return { eligible: false, reason: 'admission' };
  }

  const payment = sept5CampaignNormalize_(row[columns.payment]);
  if (payment === 'paid') return { eligible: false, reason: 'paid' };
  if (payment === 'partial') return { eligible: false, reason: 'partial' };
  if (payment !== 'not paid') return { eligible: false, reason: 'payment-status' };

  const admissionEmailStatus = sept5CampaignNormalize_(row[columns.admissionEmailStatus]);
  if (!/^(?:sent|previously sent)(?:\b|$)/.test(admissionEmailStatus)) {
    return { eligible: false, reason: 'admission-email' };
  }
  if (sept5CampaignNormalize_(row[columns.availability]) === 'not attending') {
    return { eligible: false, reason: 'not-attending' };
  }
  return { eligible: true, reason: 'eligible' };
}

function sept5CampaignBuildUniqueKey_(email, messageNumber) {
  return `${sept5CampaignNormalize_(email)}|${SEPT5_CAMPAIGN_CONFIG.id}|${Number(messageNumber)}`;
}

function sept5CampaignEnsureApplicationControls_(sheet) {
  const existingLastColumn = sheet.getLastColumn();
  const headerWidth = Math.max(existingLastColumn, 1);
  const headers = sheet.getRange(1, 1, 1, headerWidth).getValues()[0];
  const additions = [
    SEPT5_CAMPAIGN_CONFIG.availabilityHeader,
    SEPT5_CAMPAIGN_CONFIG.statusHeader,
  ].filter((label) => !headers.some(
    (header) => sept5CampaignNormalize_(header) === sept5CampaignNormalize_(label)
  ));

  if (additions.length > 0) {
    const firstNewColumn = existingLastColumn + 1;
    const finalColumn = firstNewColumn + additions.length - 1;
    if (sheet.getMaxColumns() < finalColumn) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), finalColumn - sheet.getMaxColumns());
    }
    sheet.getRange(1, firstNewColumn, 1, additions.length)
      .setValues([additions])
      .setFontWeight('bold')
      .setFontColor('#ffffff')
      .setBackground('#2f6f58');
  }

  const resolvedHeaders = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()[0];
  const columns = sept5CampaignResolveColumns_(resolvedHeaders);
  const dataRows = Math.max(sheet.getMaxRows() - 1, 1);
  const availabilityRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['Pending Response', 'Confirmed', 'Not Attending'], true)
    .setAllowInvalid(false)
    .build();
  sheet.getRange(2, columns.availability + 1, dataRows, 1).setDataValidation(availabilityRule);
  return columns;
}

function sept5CampaignEnsureLogSheet_(workbook) {
  let sheet = workbook.getSheetByName(SEPT5_CAMPAIGN_CONFIG.logSheet);
  if (!sheet) sheet = workbook.insertSheet(SEPT5_CAMPAIGN_CONFIG.logSheet);
  const headers = [
    'Unique Key', 'Email', 'Name', 'Campaign Email Number',
    'Scheduled Date/Time', 'Actual Attempt Time', 'Result', 'Error',
  ];
  if (sheet.getMaxColumns() < headers.length) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), headers.length - sheet.getMaxColumns());
  }
  sheet.getRange(1, 1, 1, headers.length)
    .setValues([headers])
    .setFontWeight('bold')
    .setFontColor('#ffffff')
    .setBackground('#2f6f58');
  sheet.setFrozenRows(1);
  return sheet;
}

function sept5CampaignReadLogIndex_(logSheet) {
  const index = new Map();
  const lastRow = logSheet.getLastRow();
  if (lastRow < 2) return index;
  const rows = logSheet.getRange(2, 1, lastRow - 1, 8).getValues();
  rows.forEach((row, offset) => {
    const uniqueKey = sept5CampaignNormalize_(row[0]);
    if (!uniqueKey) return;
    index.set(uniqueKey, { row: offset + 2, result: row[6] });
  });
  return index;
}

const SEPT5_CAMPAIGN_STATE_KEY = 'SEPT5_CAMPAIGN_STATE';

function sept5CampaignDefaultState_(workbook) {
  return {
    campaignId: SEPT5_CAMPAIGN_CONFIG.id,
    workbookId: workbook ? workbook.getId() : '',
    active: false,
    activationIso: '',
    schedule: [],
  };
}

function sept5CampaignReadState_() {
  const stored = PropertiesService.getScriptProperties().getProperty(SEPT5_CAMPAIGN_STATE_KEY);
  if (!stored) return sept5CampaignDefaultState_(null);
  try {
    return JSON.parse(stored);
  } catch (err) {
    throw new Error(`Invalid Sept 5 campaign state: ${err.message}`);
  }
}

function sept5CampaignWriteState_(state) {
  PropertiesService.getScriptProperties().setProperty(SEPT5_CAMPAIGN_STATE_KEY, JSON.stringify(state));
  return state;
}

function sept5CampaignPreviewHeaders_() {
  return [
    'Message Number', 'Intended Timing', 'Subject', 'Plain-Text Body', 'HTML Body', 'Status',
  ];
}

function sept5CampaignEnsurePreviewSheet_(workbook) {
  let sheet = workbook.getSheetByName(SEPT5_CAMPAIGN_CONFIG.previewSheet);
  if (!sheet) sheet = workbook.insertSheet(SEPT5_CAMPAIGN_CONFIG.previewSheet);
  const headers = sept5CampaignPreviewHeaders_();
  if (sheet.getMaxColumns() < headers.length) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), headers.length - sheet.getMaxColumns());
  }
  sheet.getRange(1, 1, 1, headers.length)
    .setValues([headers])
    .setFontWeight('bold')
    .setFontColor('#ffffff')
    .setBackground('#2f6f58');
  sheet.setFrozenRows(1);
  return sheet;
}

function sept5CampaignIntendedTiming_(messageNumber) {
  const number = Number(messageNumber);
  if (number === 1) return 'On campaign activation';
  if (number === 9) return 'September 5, 2026 at 9:00 AM Africa/Lagos';
  const hour = number % 2 === 0 ? '12:00 PM' : '9:00 AM';
  return `3 days after Email ${number - 1} at ${hour} Africa/Lagos`;
}

function sept5CampaignBuildPreviewRows_() {
  return sept5CampaignBuildTemplates_().map((template) => {
    const rendered = sept5CampaignRenderTemplate_(template.number, 'Aspiring Data Professional');
    return [
      template.number,
      sept5CampaignIntendedTiming_(template.number),
      rendered.subject,
      rendered.body,
      rendered.htmlBody,
      'NOT SENT',
    ];
  });
}

function previewSept5CampaignEmails() {
  const workbook = SpreadsheetApp.getActiveSpreadsheet();
  const previewSheet = sept5CampaignEnsurePreviewSheet_(workbook);
  const headers = sept5CampaignPreviewHeaders_();
  const rows = sept5CampaignBuildPreviewRows_();
  previewSheet.clear();
  previewSheet.getRange(1, 1, 1, headers.length)
    .setValues([headers])
    .setFontWeight('bold')
    .setFontColor('#ffffff')
    .setBackground('#2f6f58');
  previewSheet.setFrozenRows(1);
  previewSheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
  return { previewed: rows.length };
}

function sept5CampaignTestEmailBody_(messageNumber, body) {
  return `This is a TEST send for original campaign email number: ${messageNumber}.\n` +
    'No student records, campaign state, or LIVE delivery log were changed.\n\n' + body;
}

function sendTestSept5CampaignEmails() {
  const ui = SpreadsheetApp.getUi();
  const response = ui.prompt(
    'Send TEST 9-Email Campaign',
    'Enter the one email address that should receive all nine TEST messages.',
    ui.ButtonSet.OK_CANCEL
  );
  if (response.getSelectedButton() !== ui.Button.OK) return { sent: 0 };

  const recipient = String(response.getResponseText() || '').trim();
  if (!sept5CampaignLooksLikeEmail_(recipient)) {
    ui.alert('Enter one valid email address before sending the TEST campaign.');
    return { sent: 0 };
  }

  const requiredQuota = SEPT5_CAMPAIGN_TEMPLATES.length + SEPT5_CAMPAIGN_CONFIG.quotaReserve;
  const availableQuota = MailApp.getRemainingDailyQuota();
  if (availableQuota < requiredQuota) {
    ui.alert(`TEST campaign required recipients: ${requiredQuota}; available recipients: ${availableQuota}. No emails were sent.`);
    return { sent: 0 };
  }

  SEPT5_CAMPAIGN_TEMPLATES.forEach((template) => {
    const rendered = sept5CampaignRenderTemplate_(template.number, 'Test Recipient');
    const testBody = sept5CampaignTestEmailBody_(template.number, rendered.body);
    MailApp.sendEmail({
      to: recipient,
      subject: `[TEST Email ${template.number} of 9] ${rendered.subject}`,
      body: testBody,
      htmlBody: sept5CampaignPlainTextToHtml_(testBody),
    });
  });
  return { sent: SEPT5_CAMPAIGN_TEMPLATES.length, recipient };
}

function sept5CampaignCountEligible_(applicationSheet, columns) {
  const lastRow = applicationSheet.getLastRow();
  if (lastRow < 2) return 0;
  const rows = applicationSheet.getRange(2, 1, lastRow - 1, applicationSheet.getLastColumn()).getValues();
  return rows.filter((row) => sept5CampaignClassifyRow_(row, columns).eligible).length;
}

function sept5CampaignReplaceTriggers_(workbook) {
  const handlers = ['sept5CampaignHourlyTrigger', 'sept5CampaignEditTrigger'];
  ScriptApp.getProjectTriggers().forEach((trigger) => {
    if (handlers.includes(trigger.getHandlerFunction())) ScriptApp.deleteTrigger(trigger);
  });
  ScriptApp.newTrigger('sept5CampaignHourlyTrigger').timeBased().everyHours(1).create();
  ScriptApp.newTrigger('sept5CampaignEditTrigger').forSpreadsheet(workbook).onEdit().create();
  return { hourlyTriggers: 1, editTriggers: 1 };
}

function setupSept5Campaign() {
  const workbook = SpreadsheetApp.getActiveSpreadsheet();
  const applicationSheet = workbook.getSheetByName(SEPT5_CAMPAIGN_CONFIG.applicationSheet);
  if (!applicationSheet) {
    throw new Error(`Missing required sheet: ${SEPT5_CAMPAIGN_CONFIG.applicationSheet}`);
  }
  const columns = sept5CampaignEnsureApplicationControls_(applicationSheet);
  sept5CampaignEnsureLogSheet_(workbook);
  sept5CampaignEnsurePreviewSheet_(workbook);
  const eligible = sept5CampaignCountEligible_(applicationSheet, columns);
  sept5CampaignWriteState_(sept5CampaignDefaultState_(workbook));
  const triggers = sept5CampaignReplaceTriggers_(workbook);
  return Object.assign(triggers, { eligible });
}

function sept5CampaignFindDueItem_(schedule, now) {
  if (!now || typeof now.getTime !== 'function' || Number.isNaN(now.getTime())) {
    throw new Error('Sept 5 campaign current time must be a valid Date.');
  }
  if (!Array.isArray(schedule) || schedule.length === 0) return null;

  const programStartAt = new Date(SEPT5_CAMPAIGN_CONFIG.programStartIso);
  if (now.getTime() >= programStartAt.getTime()) return null;

  const ordered = schedule.slice().sort((left, right) => {
    return left.dueAt.getTime() - right.dueAt.getTime();
  });
  let dueItem = null;
  for (let index = 0; index < ordered.length; index += 1) {
    if (ordered[index].dueAt.getTime() > now.getTime()) break;
    dueItem = ordered[index];
  }
  return dueItem;
}

function sept5CampaignSendOne_(applicationSheet, logSheet, rowNumber, columns, row, dueItem, now) {
  const email = String(row[columns.email] == null ? '' : row[columns.email]).trim();
  const name = String(row[columns.name] == null ? '' : row[columns.name]).trim();
  const uniqueKey = sept5CampaignBuildUniqueKey_(email, dueItem.number);
  const logIndex = sept5CampaignReadLogIndex_(logSheet);
  const existing = logIndex.get(uniqueKey);
  if (existing && ['sending', 'sent', 'failed'].includes(sept5CampaignNormalize_(existing.result))) {
    return { result: 'SKIPPED', logRow: existing.row, uniqueKey };
  }

  const attemptTimestamp = sept5CampaignFormatTimestamp_(now);
  const scheduledTimestamp = sept5CampaignFormatTimestamp_(dueItem.dueAt);
  const sendingStatus = `SENDING — Email ${dueItem.number} of 9 on ${attemptTimestamp}`;
  const logRow = existing ? existing.row : Math.max(logSheet.getLastRow() + 1, 2);
  logSheet.getRange(logRow, 1, 1, 8).setValues([[
    uniqueKey,
    email,
    name,
    dueItem.number,
    scheduledTimestamp,
    attemptTimestamp,
    'SENDING',
    '',
  ]]);
  applicationSheet.getRange(rowNumber, columns.reminderStatus + 1).setValue(sendingStatus);
  SpreadsheetApp.flush();

  const firstName = name.split(/\s+/)[0] || 'Aspiring Data Professional';
  const rendered = sept5CampaignRenderTemplate_(dueItem.number, firstName);
  if (new Date().getTime() >= new Date(SEPT5_CAMPAIGN_CONFIG.programStartIso).getTime()) {
    return {
      result: 'CLOSED',
      logRow,
      uniqueKey,
      error: 'Campaign closed because the program has started.',
    };
  }
  try {
    MailApp.sendEmail({
      to: email,
      subject: rendered.subject,
      body: rendered.body,
      htmlBody: rendered.htmlBody,
    });
  } catch (err) {
    const errorMessage = err && err.message ? err.message : String(err);
    logSheet.getRange(logRow, 7, 1, 2).setValues([['FAILED', errorMessage]]);
    applicationSheet.getRange(rowNumber, columns.reminderStatus + 1).setValue(
      `FAILED — Email ${dueItem.number} of 9 on ${attemptTimestamp}: ${errorMessage}`
    );
    return { result: 'FAILED', logRow, uniqueKey };
  }

  logSheet.getRange(logRow, 7, 1, 2).setValues([['SENT', '']]);
  const completion = dueItem.number === 9 ? 'COMPLETED' : 'ACTIVE';
  applicationSheet.getRange(rowNumber, columns.reminderStatus + 1).setValue(
    `${completion} — Email ${dueItem.number} of 9 sent on ${attemptTimestamp}`
  );
  return { result: 'SENT', logRow, uniqueKey };
}

function sept5CampaignRunDue_(workbook, state, now) {
  const summary = sept5CampaignEmptyRunSummary_();
  if (!state || !state.active) return summary;

  const storedSchedule = Array.isArray(state.schedule) ? state.schedule : [];
  const schedule = storedSchedule.map((item) => {
    const dueAt = item.dueAt && typeof item.dueAt.getTime === 'function'
      ? new Date(item.dueAt.getTime())
      : new Date(item.dueIso);
    if (Number.isNaN(dueAt.getTime())) {
      throw new Error(`Invalid Sept 5 campaign schedule date: ${item.dueIso}`);
    }
    return { number: Number(item.number), dueAt, isFinal: Boolean(item.isFinal) };
  });
  const dueItem = sept5CampaignFindDueItem_(schedule, now);
  if (!dueItem) return summary;
  summary.messageNumber = dueItem.number;

  const applicationSheet = workbook.getSheetByName(SEPT5_CAMPAIGN_CONFIG.applicationSheet);
  if (!applicationSheet) {
    throw new Error(`Missing required sheet: ${SEPT5_CAMPAIGN_CONFIG.applicationSheet}`);
  }
  const logSheet = sept5CampaignEnsureLogSheet_(workbook);
  const headers = applicationSheet.getRange(
    1, 1, 1, Math.max(applicationSheet.getLastColumn(), 1)
  ).getValues()[0];
  const columns = sept5CampaignResolveColumns_(headers);
  const safeCapacity = Math.max(
    MailApp.getRemainingDailyQuota() - SEPT5_CAMPAIGN_CONFIG.quotaReserve,
    0
  );
  let attempted = 0;
  let logIndex = sept5CampaignReadLogIndex_(logSheet);

  for (let rowNumber = 2; rowNumber <= applicationSheet.getLastRow(); rowNumber += 1) {
    const row = applicationSheet.getRange(
      rowNumber, 1, 1, applicationSheet.getLastColumn()
    ).getValues()[0];
    const classification = sept5CampaignClassifyRow_(row, columns);
    if (classification.reason === 'paid') {
      applicationSheet.getRange(rowNumber, columns.reminderStatus + 1).setValue('STOPPED — Paid');
      summary.skipped += 1;
      continue;
    }
    if (classification.reason === 'not-attending') {
      applicationSheet.getRange(rowNumber, columns.reminderStatus + 1)
        .setValue('STOPPED — Not attending');
      summary.skipped += 1;
      continue;
    }
    if (!classification.eligible) {
      summary.skipped += 1;
      continue;
    }

    const uniqueKey = sept5CampaignBuildUniqueKey_(row[columns.email], dueItem.number);
    const existing = logIndex.get(uniqueKey);
    if (existing && ['sending', 'sent', 'failed'].includes(sept5CampaignNormalize_(existing.result))) {
      summary.skipped += 1;
      continue;
    }
    if (attempted >= safeCapacity) {
      applicationSheet.getRange(rowNumber, columns.reminderStatus + 1).setValue(
        `WAITING — Email ${dueItem.number} of 9 pending quota`
      );
      summary.waitingForQuota += 1;
      continue;
    }

    attempted += 1;
    const result = sept5CampaignSendOne_(
      applicationSheet, logSheet, rowNumber, columns, row, dueItem, now
    );
    if (result.result === 'SENT') summary.sent += 1;
    if (result.result === 'FAILED') summary.failed += 1;
    if (result.result === 'SKIPPED') summary.skipped += 1;
    if (result.result === 'CLOSED') {
      summary.skipped += 1;
      break;
    }
    logIndex = sept5CampaignReadLogIndex_(logSheet);
  }
  return summary;
}

function sept5CampaignEmptyRunSummary_() {
  return {
    messageNumber: null,
    sent: 0,
    failed: 0,
    skipped: 0,
    waitingForQuota: 0,
  };
}

function sept5CampaignRunWithDocumentLock_(callback) {
  const lock = LockService.getDocumentLock();
  lock.waitLock(30000);
  try {
    return callback();
  } finally {
    lock.releaseLock();
  }
}

function sept5CampaignHourlyTrigger() {
  return sept5CampaignRunWithDocumentLock_(() => {
    const state = sept5CampaignReadState_();
    if (!state.active) return sept5CampaignEmptyRunSummary_();
    const workbook = SpreadsheetApp.openById(state.workbookId);
    return sept5CampaignRunDue_(workbook, state, new Date());
  });
}

function sept5CampaignSerializeSchedule_(schedule) {
  return schedule.map((item) => ({
    number: Number(item.number),
    dueIso: item.dueAt.toISOString(),
    isFinal: Boolean(item.isFinal),
  }));
}

function activateLiveSept5Campaign() {
  const ui = SpreadsheetApp.getUi();
  const programStartAt = new Date(SEPT5_CAMPAIGN_CONFIG.programStartIso);
  const confirmationAt = new Date();
  if (confirmationAt.getTime() >= programStartAt.getTime()) {
    ui.alert(
      'Activate LIVE Sept 5 Campaign',
      'Campaign closed because the program has started.',
      ui.ButtonSet.YES_NO
    );
    return null;
  }

  const workbook = SpreadsheetApp.getActiveSpreadsheet();
  const applicationSheet = workbook.getSheetByName(SEPT5_CAMPAIGN_CONFIG.applicationSheet);
  if (!applicationSheet) {
    throw new Error(`Missing required sheet: ${SEPT5_CAMPAIGN_CONFIG.applicationSheet}`);
  }
  const headers = applicationSheet.getRange(
    1, 1, 1, Math.max(applicationSheet.getLastColumn(), 1)
  ).getValues()[0];
  const columns = sept5CampaignResolveColumns_(headers);
  const eligible = sept5CampaignCountEligible_(applicationSheet, columns);
  const storedForConfirmation = sept5CampaignReadState_();
  const confirmationSchedule = storedForConfirmation.activationIso
    ? sept5CampaignDeserializeSchedule_(storedForConfirmation.schedule)
    : sept5CampaignBuildSchedule_(confirmationAt);
  const dueForConfirmation = sept5CampaignFindDueItem_(confirmationSchedule, confirmationAt);
  if (!dueForConfirmation) {
    throw new Error('No Sept 5 campaign email is currently due.');
  }
  const dueSubject = sept5CampaignRenderTemplate_(dueForConfirmation.number, '').subject;
  const response = ui.alert(
    'Activate LIVE Sept 5 Campaign',
    `${eligible} current eligible rows are currently in scope for LIVE campaign delivery.\n\n` +
      `Email ${dueForConfirmation.number} subject: ${dueSubject}\n\n` +
      'The shared scheduler will send only the current due message. Continue?',
    ui.ButtonSet.YES_NO
  );
  if (response !== ui.Button.YES) return null;

  const outcome = sept5CampaignRunWithDocumentLock_(() => {
    const confirmedAt = new Date();
    if (confirmedAt.getTime() >= programStartAt.getTime()) {
      return { lateActivationRejected: true };
    }
    const stored = sept5CampaignReadState_();
    const firstActivation = !stored.activationIso;
    const nextSchedule = firstActivation
      ? sept5CampaignSerializeSchedule_(sept5CampaignBuildSchedule_(confirmedAt))
      : stored.schedule;
    const actualDue = sept5CampaignFindDueItem_(
      sept5CampaignDeserializeSchedule_(nextSchedule), confirmedAt
    );
    if (!actualDue || actualDue.number !== dueForConfirmation.number) {
      return { dueMessageChanged: true, messageNumber: actualDue ? actualDue.number : null };
    }
    const state = Object.assign({}, stored, {
      campaignId: SEPT5_CAMPAIGN_CONFIG.id,
      workbookId: workbook.getId(),
      active: true,
      activationIso: firstActivation ? confirmedAt.toISOString() : stored.activationIso,
      schedule: nextSchedule,
    });
    sept5CampaignWriteState_(state);
    return sept5CampaignRunDue_(workbook, state, confirmedAt);
  });
  if (outcome && outcome.lateActivationRejected) {
    ui.alert(
      'Activate LIVE Sept 5 Campaign',
      'Campaign closed because the program has started.',
      ui.ButtonSet.YES_NO
    );
    return null;
  }
  if (outcome && outcome.dueMessageChanged) {
    const changedTo = outcome.messageNumber == null
      ? 'no currently due email'
      : `Email ${outcome.messageNumber}`;
    ui.alert(
      'Activate LIVE Sept 5 Campaign',
      `The due email changed to ${changedTo} while confirmation was open. ` +
        'No state was changed and no email was sent. Run Activate LIVE Sept 5 Campaign again to review it.',
      ui.ButtonSet.YES_NO
    );
    return null;
  }
  return outcome;
}

function sept5CampaignMarkPausedRows_(applicationSheet) {
  const lastRow = applicationSheet.getLastRow();
  if (lastRow < 2) return 0;
  const headers = applicationSheet.getRange(
    1, 1, 1, Math.max(applicationSheet.getLastColumn(), 1)
  ).getValues()[0];
  const columns = sept5CampaignResolveColumns_(headers);
  let updated = 0;
  for (let rowNumber = 2; rowNumber <= lastRow; rowNumber += 1) {
    const row = applicationSheet.getRange(
      rowNumber, 1, 1, applicationSheet.getLastColumn()
    ).getValues()[0];
    const classification = sept5CampaignClassifyRow_(row, columns);
    let status = '';
    if (classification.reason === 'paid') status = 'STOPPED — Paid';
    if (classification.reason === 'not-attending') status = 'STOPPED — Not attending';
    if (classification.eligible) status = 'STOPPED — Campaign paused';
    if (!status) continue;
    applicationSheet.getRange(rowNumber, columns.reminderStatus + 1).setValue(status);
    updated += 1;
  }
  return updated;
}

function pauseSept5Campaign() {
  return sept5CampaignRunWithDocumentLock_(() => {
    const workbook = SpreadsheetApp.getActiveSpreadsheet();
    const applicationSheet = workbook.getSheetByName(SEPT5_CAMPAIGN_CONFIG.applicationSheet);
    if (!applicationSheet) {
      throw new Error(`Missing required sheet: ${SEPT5_CAMPAIGN_CONFIG.applicationSheet}`);
    }
    const state = Object.assign({}, sept5CampaignReadState_(), { active: false });
    sept5CampaignWriteState_(state);
    sept5CampaignMarkPausedRows_(applicationSheet);
    return { active: false };
  });
}

function runDueSept5CampaignEmails() {
  return sept5CampaignRunWithDocumentLock_(() => {
    const state = sept5CampaignReadState_();
    if (!state.active) return sept5CampaignEmptyRunSummary_();
    const workbook = SpreadsheetApp.getActiveSpreadsheet();
    return sept5CampaignRunDue_(workbook, state, new Date());
  });
}

function sept5CampaignStatusForEditedRow_(row, columns) {
  const payment = sept5CampaignNormalize_(row[columns.payment]);
  const availability = sept5CampaignNormalize_(row[columns.availability]);
  if (availability === 'not attending') return 'STOPPED — Not attending';
  if (payment === 'paid') return 'STOPPED — Paid';
  if (payment === 'not paid' && ['confirmed', 'pending response'].includes(availability)) {
    return 'ACTIVE — Awaiting next scheduled email';
  }
  return null;
}

function sept5CampaignEditTrigger(event) {
  if (!event || !event.range) return null;
  const range = event.range;
  const sheet = range.getSheet();
  if (!sheet || sheet.getName() !== SEPT5_CAMPAIGN_CONFIG.applicationSheet) return null;
  const firstRow = Math.max(range.getRow(), 2);
  const lastRow = range.getRow() + range.getNumRows() - 1;
  if (firstRow > lastRow) return null;

  const headers = sheet.getRange(
    1, 1, 1, Math.max(sheet.getLastColumn(), 1)
  ).getValues()[0];
  const columns = sept5CampaignResolveColumns_(headers);
  const firstColumn = range.getColumn();
  const lastColumn = firstColumn + range.getNumColumns() - 1;
  const watchedColumns = [columns.payment + 1, columns.availability + 1];
  if (!watchedColumns.some((column) => column >= firstColumn && column <= lastColumn)) return null;

  let updated = 0;
  for (let rowNumber = firstRow; rowNumber <= lastRow; rowNumber += 1) {
    const row = sheet.getRange(rowNumber, 1, 1, sheet.getLastColumn()).getValues()[0];
    const status = sept5CampaignStatusForEditedRow_(row, columns);
    if (status == null) continue;
    sheet.getRange(rowNumber, columns.reminderStatus + 1).setValue(status);
    updated += 1;
  }
  return { updated };
}
