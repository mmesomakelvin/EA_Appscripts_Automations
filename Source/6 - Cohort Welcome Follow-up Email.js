const COHORT_WELCOME_DEFAULT_WORKBOOK_KEY = 'ADMISSIONS_DEFAULT_WORKBOOK_ID';

const COHORT_WELCOME_SHEETS = {
  APPLICATION: 'Application sheet',
  PREVIEW: 'Cohort Welcome Email Preview',
};

const COHORT_WELCOME_CONFIG = {
  subject: 'Welcome to EduBridge Academy Data School - Cohort Starts May 2, 2026',
  nextCohortStartDate: 'May 2, 2026',
  feeText: 'NGN 175,000',
  bankName: 'Zenith Bank',
  accountNumber: '1310251311',
  accountName: 'EduBridge Academy International Limited',
  brochureUrl: 'https://drive.google.com/file/d/1q9uKxvRmdyQMTQJ5F0MAVKDeCrlByDdO/view?usp=sharing',
};

const COHORT_WELCOME_STATUS_HEADER = 'Cohort Welcome Email Status';
const COHORT_WELCOME_SCHEDULED_HANDLER = 'sendScheduledCohortWelcomeFollowUpEmails_';

/**
 * Builds/refreshes a preview sheet for cohort welcome/follow-up emails.
 */
function previewCohortWelcomeFollowUpEmails() {
  const workbook = cohortWelcomeResolveWorkbook_();
  const recipients = cohortWelcomeBuildRecipients_(workbook);
  cohortWelcomeWritePreview_(workbook, recipients);
  cohortWelcomeToast_(`Preview ready: ${recipients.length} email(s).`);
  return recipients.length;
}

/**
 * Sends one sample cohort welcome/follow-up email to a chosen test inbox.
 * Does not create/update the preview sheet in TEST mode.
 */
function sendTestCohortWelcomeFollowUpEmails() {
  const workbook = cohortWelcomeResolveWorkbook_();
  const recipients = cohortWelcomeBuildRecipients_(workbook);
  if (recipients.length === 0) {
    cohortWelcomeToast_('No recipients found in Application sheet.');
    return 0;
  }
  const sampleItem = recipients[0];

  const suggestedRecipient = cohortWelcomeNormalizeEmail_(Session.getActiveUser().getEmail());
  const promptText = suggestedRecipient
    ? `Enter the test recipient email address:\n\nSuggested: ${suggestedRecipient}`
    : 'Enter the test recipient email address:';
  let testRecipient = cohortWelcomePromptText_(
    'Send TEST Cohort Welcome Emails',
    promptText
  );
  testRecipient = cohortWelcomeNormalizeEmail_(testRecipient);
  if (!testRecipient) {
    cohortWelcomeToast_('Test send cancelled.');
    return 0;
  }
  if (!cohortWelcomeLooksLikeEmail_(testRecipient)) {
    cohortWelcomeToast_('Invalid email address. Test send cancelled.');
    return 0;
  }

  const confirmed = cohortWelcomeConfirm_(
    'Send TEST Cohort Welcome Emails',
    `Send 1 test email to ${testRecipient} using sample recipient ${sampleItem.name} (${sampleItem.email})?`
  );
  if (!confirmed) {
    cohortWelcomeToast_('Test send cancelled.');
    return 0;
  }
  const content = cohortWelcomeBuildEmailContent_(sampleItem);
  MailApp.sendEmail({
    to: testRecipient,
    subject: `[TEST for ${sampleItem.email}] ${content.subject}`,
    body:
      `TEST MODE ONLY\nOriginal recipient: ${sampleItem.email}\nOriginal name: ${sampleItem.name}\n\n` +
      content.body,
    htmlBody:
      `<p><strong>TEST MODE ONLY</strong><br>Original recipient: ${cohortWelcomeEscapeHtml_(sampleItem.email)}<br>Original name: ${cohortWelcomeEscapeHtml_(sampleItem.name)}</p>` +
      content.htmlBody,
  });

  cohortWelcomeToast_(`Test email sent to ${testRecipient} (sample: ${sampleItem.name}).`);
  return 1;
}

/**
 * Sends real cohort welcome/follow-up emails to each recipient.
 * Does not create/update the preview sheet in LIVE mode.
 */
function sendLiveCohortWelcomeFollowUpEmails() {
  const workbook = cohortWelcomeResolveWorkbook_();
  const recipients = cohortWelcomeBuildRecipients_(workbook);
  if (recipients.length === 0) {
    cohortWelcomeToast_('No recipients found in Application sheet.');
    return 0;
  }

  const confirmed = cohortWelcomeConfirm_(
    'Send LIVE Cohort Welcome Emails',
    `This will send ${recipients.length} real email(s). Continue?`
  );
  if (!confirmed) {
    cohortWelcomeToast_('Live send cancelled.');
    return 0;
  }

  cohortWelcomeSetDefaultWorkbookId_(workbook.getId());
  const result = cohortWelcomeSendLiveBatch_(workbook, recipients, { modeLabel: 'LIVE' });
  const failureText = result.failed > 0 ? `, failed: ${result.failed}` : '';
  cohortWelcomeToast_(`Live emails sent: ${result.sent}${failureText}`);
  return result.sent;
}

/**
 * Schedules a one-time LIVE send for tomorrow at 9:00 AM (script timezone).
 * This creates/replaces a time-based trigger and uses the current workbook as the target.
 */
function scheduleLiveCohortWelcomeFollowUpEmailsTomorrow9am() {
  const workbook = cohortWelcomeResolveWorkbook_();
  const recipients = cohortWelcomeBuildRecipients_(workbook);
  if (recipients.length === 0) {
    cohortWelcomeToast_('No recipients found in Application sheet.');
    return '';
  }

  cohortWelcomeSetDefaultWorkbookId_(workbook.getId());

  const triggerAt = cohortWelcomeBuildTomorrowAtHour_(9);
  const triggerAtText = cohortWelcomeFormatTimestamp_(triggerAt, true);
  const confirmed = cohortWelcomeConfirm_(
    'Schedule LIVE Cohort Welcome Emails',
    `Schedule ${recipients.length} email(s) for ${triggerAtText}?`
  );
  if (!confirmed) {
    cohortWelcomeToast_('Scheduling cancelled.');
    return '';
  }

  cohortWelcomeDeleteTimeTriggersForHandler_(COHORT_WELCOME_SCHEDULED_HANDLER);
  ScriptApp.newTrigger(COHORT_WELCOME_SCHEDULED_HANDLER)
    .timeBased()
    .at(triggerAt)
    .create();

  cohortWelcomeToast_(`Scheduled ${recipients.length} email(s) for ${triggerAtText}.`);
  return triggerAtText;
}

/**
 * Time-driven trigger handler for scheduled cohort welcome emails.
 * Sends directly (no preview sheet) and writes statuses on Application sheet.
 */
function sendScheduledCohortWelcomeFollowUpEmails_() {
  const workbook = cohortWelcomeOpenDefaultWorkbook_();
  const recipients = cohortWelcomeBuildRecipients_(workbook);
  if (recipients.length === 0) {
    Logger.log('Scheduled cohort email send skipped: no recipients found in Application sheet.');
    return 0;
  }

  const result = cohortWelcomeSendLiveBatch_(workbook, recipients, { modeLabel: 'SCHEDULED LIVE' });
  Logger.log(
    `Scheduled cohort email send complete. Sent: ${result.sent}, Failed: ${result.failed}, Workbook: ${workbook.getId()}`
  );
  return result.sent;
}

function cohortWelcomeResolveWorkbook_() {
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active && active.getSheetByName(COHORT_WELCOME_SHEETS.APPLICATION)) return active;
  return cohortWelcomeOpenDefaultWorkbook_();
}

function cohortWelcomeOpenDefaultWorkbook_() {
  const workbookId = PropertiesService.getScriptProperties().getProperty(COHORT_WELCOME_DEFAULT_WORKBOOK_KEY);
  if (!workbookId) {
    throw new Error('No default admissions workbook is set. Run createAdmissionsWorkbook first.');
  }
  return SpreadsheetApp.openById(workbookId);
}

function cohortWelcomeSetDefaultWorkbookId_(workbookId) {
  PropertiesService.getScriptProperties().setProperty(COHORT_WELCOME_DEFAULT_WORKBOOK_KEY, workbookId);
}

function cohortWelcomeBuildRecipients_(workbook) {
  const sheet = workbook.getSheetByName(COHORT_WELCOME_SHEETS.APPLICATION);
  if (!sheet) {
    throw new Error(
      `Sheet "${COHORT_WELCOME_SHEETS.APPLICATION}" not found in workbook "${workbook.getName()}".`
    );
  }

  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];

  const headers = values[0].map((h) => String(h || '').trim());
  const nameIdx = cohortWelcomeFindColumnIndex_(headers, ['name']);
  const emailIdx = cohortWelcomeFindColumnIndex_(headers, ['email']);
  const admissionStatusIdx = cohortWelcomeFindColumnIndex_(headers, ['admission', 'status']);
  const paymentStatusIdx = cohortWelcomeFindColumnIndex_(headers, ['payment', 'status']);
  const notesIdx = cohortWelcomeFindColumnIndex_(headers, ['notes']);

  if (emailIdx < 0) {
    throw new Error('Application sheet must include an Email column.');
  }

  const recipients = [];
  const seenEmails = new Set();

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const email = cohortWelcomeNormalizeEmail_(row[emailIdx]);
    if (!email) continue;
    if (seenEmails.has(email)) continue;

    const notes = notesIdx >= 0 ? String(row[notesIdx] || '').trim() : '';
    if (notes.toLowerCase() === 'not interested') continue;

    const nameRaw = nameIdx >= 0 ? String(row[nameIdx] || '').trim() : '';
    const admissionStatus = admissionStatusIdx >= 0 ? String(row[admissionStatusIdx] || '').trim() : '';
    const paymentStatus = paymentStatusIdx >= 0 ? String(row[paymentStatusIdx] || '').trim() : '';

    seenEmails.add(email);
    recipients.push({
      rowNumber: i + 1,
      name: nameRaw || 'there',
      email,
      admissionStatus,
      paymentStatus,
      notes,
    });
  }

  return recipients;
}

function cohortWelcomeBuildEmailContent_(item) {
  const subject = COHORT_WELCOME_CONFIG.subject;
  const brochureUrl = COHORT_WELCOME_CONFIG.brochureUrl;
  const safeName = item && item.name ? item.name : 'there';

  const body =
`Hello ${safeName},

Welcome to the EduBridge Academy Data School (School of Data Analysis). We are excited to have you onboard.

Next Cohort Start Date: ${COHORT_WELCOME_CONFIG.nextCohortStartDate}

Payment Details
Fee: ${COHORT_WELCOME_CONFIG.feeText}
Bank: ${COHORT_WELCOME_CONFIG.bankName}
Account Number: ${COHORT_WELCOME_CONFIG.accountNumber}
Account Name: ${COHORT_WELCOME_CONFIG.accountName}

After payment, please send a copy of your proof of payment (screenshot or PDF) so we can confirm your slot and complete your onboarding.

Program Format (Hybrid)
This is a hybrid program designed to give you both structure and hands-on practice (classroom + remote learning support).

What you'll gain (benefits)
- Build strong data foundations and understand core analytics concepts
- Use key industry tools to clean, transform, analyze, and visualize data
- Create dashboards and communicate insights clearly using data storytelling for real business decisions

Curriculum Snapshot
You'll be learning and practicing with: MS Excel, Power BI, SQL (SSMS), and Business Communication.

For full details and deeper context, please review the School of Data Brochure here:
${brochureUrl}

Warm regards,
EduBridge Academy`;

  const htmlBody =
`<p>Hello ${cohortWelcomeEscapeHtml_(safeName)},</p>
<p>Welcome to the <strong>EduBridge Academy Data School (School of Data Analysis)</strong>. We are excited to have you onboard.</p>
<p><strong>Next Cohort Start Date:</strong> <strong>${cohortWelcomeEscapeHtml_(COHORT_WELCOME_CONFIG.nextCohortStartDate)}</strong></p>

<h3>Payment Details</h3>
<ul>
  <li><strong>Fee:</strong> ${cohortWelcomeEscapeHtml_(COHORT_WELCOME_CONFIG.feeText)}</li>
  <li><strong>Bank:</strong> ${cohortWelcomeEscapeHtml_(COHORT_WELCOME_CONFIG.bankName)}</li>
  <li><strong>Account Number:</strong> ${cohortWelcomeEscapeHtml_(COHORT_WELCOME_CONFIG.accountNumber)}</li>
  <li><strong>Account Name:</strong> ${cohortWelcomeEscapeHtml_(COHORT_WELCOME_CONFIG.accountName)}</li>
</ul>
<p>After payment, please <strong>send a copy of your proof of payment</strong> (screenshot or PDF) so we can confirm your slot and complete your onboarding.</p>

<h3>Program Format (Hybrid)</h3>
<p>This is a <strong>hybrid program</strong> designed to give you both structure and hands-on practice (classroom + remote learning support).</p>

<h3>What you'll gain (benefits)</h3>
<ul>
  <li>Build strong <strong>data foundations</strong> and understand core analytics concepts.</li>
  <li>Use key industry tools to <strong>clean, transform, analyze, and visualize data</strong>.</li>
  <li>Create dashboards and communicate insights clearly using <strong>data storytelling</strong> for real business decisions.</li>
</ul>

<h3>Curriculum Snapshot</h3>
<p>You'll be learning and practicing with: <strong>MS Excel, Power BI, SQL (SSMS), and Business Communication</strong>.</p>
<p>For full details and deeper context, please review the <strong>School of Data Brochure</strong> here:<br>
<a href="${cohortWelcomeEscapeHtml_(brochureUrl)}">${cohortWelcomeEscapeHtml_(brochureUrl)}</a></p>

<p>Warm regards,<br><strong>EduBridge Academy</strong></p>`;

  return { subject, body, htmlBody };
}

function cohortWelcomeWritePreview_(workbook, recipients) {
  const sheet = cohortWelcomeEnsurePreviewSheet_(workbook);
  const headers = [
    'Name',
    'Email',
    'Admission Status',
    'Payment Status',
    'Notes',
    'Email Subject',
    'Email Body Preview',
    'Send Status',
  ];

  sheet.clear();
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.getRange(1, 1, 1, headers.length)
    .setFontWeight('bold')
    .setBackground('#1d4e89')
    .setFontColor('#ffffff');
  sheet.setFrozenRows(1);

  if (recipients.length > 0) {
    const rows = recipients.map((item) => {
      const content = cohortWelcomeBuildEmailContent_(item);
      return [
        item.name,
        item.email,
        item.admissionStatus || '',
        item.paymentStatus || '',
        item.notes || '',
        content.subject,
        content.body,
        'Not Sent',
      ];
    });
    sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
    sheet.getRange(2, 7, rows.length, 1).setWrap(true);
    sheet.getRange(2, 1, rows.length, headers.length).setVerticalAlignment('top');
  }

  sheet.autoResizeColumns(1, 6);
  sheet.setColumnWidth(7, 620);
  sheet.setColumnWidth(8, 280);
}

function cohortWelcomeEnsurePreviewSheet_(workbook) {
  let sheet = workbook.getSheetByName(COHORT_WELCOME_SHEETS.PREVIEW);
  if (!sheet) sheet = workbook.insertSheet(COHORT_WELCOME_SHEETS.PREVIEW);
  return sheet;
}

function cohortWelcomeSendLiveBatch_(workbook, recipients, options) {
  const modeLabel = (options && options.modeLabel) || 'LIVE';
  const applicationSheet = workbook.getSheetByName(COHORT_WELCOME_SHEETS.APPLICATION);
  if (!applicationSheet) {
    throw new Error(
      `Sheet "${COHORT_WELCOME_SHEETS.APPLICATION}" not found in workbook "${workbook.getName()}".`
    );
  }

  const statusColumn = cohortWelcomeEnsureApplicationStatusColumn_(applicationSheet);
  let sent = 0;
  let failed = 0;

  recipients.forEach((item) => {
    try {
      const content = cohortWelcomeBuildEmailContent_(item);
      MailApp.sendEmail({
        to: item.email,
        subject: content.subject,
        body: content.body,
        htmlBody: content.htmlBody,
      });

      cohortWelcomeWriteApplicationSendStatus_(
        applicationSheet,
        statusColumn,
        item.rowNumber,
        `${modeLabel} sent on ${cohortWelcomeFormatTimestamp_(new Date())}`
      );
      sent++;
    } catch (err) {
      failed++;
      const errorMessage = cohortWelcomeErrorMessage_(err);
      cohortWelcomeWriteApplicationSendStatus_(
        applicationSheet,
        statusColumn,
        item.rowNumber,
        `FAILED (${modeLabel}) on ${cohortWelcomeFormatTimestamp_(new Date())}: ${errorMessage}`
      );
      Logger.log(`Cohort email send failed for ${item.email}: ${errorMessage}`);
    }
  });

  return { sent, failed };
}

function cohortWelcomeEnsureApplicationStatusColumn_(sheet) {
  const lastColumn = Math.max(sheet.getLastColumn(), 1);
  const headers = sheet.getRange(1, 1, 1, lastColumn).getValues()[0];
  const existingIndex = headers.findIndex(
    (value) => cohortWelcomeNormalizeHeader_(value) === cohortWelcomeNormalizeHeader_(COHORT_WELCOME_STATUS_HEADER)
  );
  if (existingIndex >= 0) return existingIndex + 1;

  const targetColumn = lastColumn + 1;
  sheet.getRange(1, targetColumn).setValue(COHORT_WELCOME_STATUS_HEADER);
  sheet.getRange(1, targetColumn)
    .setFontWeight('bold')
    .setFontColor('#ffffff')
    .setBackground('#0b6b6f');
  sheet.setColumnWidth(targetColumn, 300);
  return targetColumn;
}

function cohortWelcomeWriteApplicationSendStatus_(sheet, columnNumber, rowNumber, text) {
  if (!rowNumber || rowNumber < 2) return;
  sheet.getRange(rowNumber, columnNumber).setValue(text);
}

function cohortWelcomeDeleteTimeTriggersForHandler_(handlerName) {
  ScriptApp.getProjectTriggers().forEach((trigger) => {
    if (trigger.getHandlerFunction() === handlerName) {
      ScriptApp.deleteTrigger(trigger);
    }
  });
}

function cohortWelcomeBuildTomorrowAtHour_(hour24) {
  const when = new Date();
  when.setDate(when.getDate() + 1);
  when.setHours(hour24, 0, 0, 0);
  return when;
}

function cohortWelcomeFindColumnIndex_(headers, keywords) {
  const lowered = headers.map((h) => h.toLowerCase());
  for (let i = 0; i < lowered.length; i++) {
    const value = lowered[i];
    if (keywords.every((kw) => value.indexOf(kw) !== -1)) return i;
  }
  return -1;
}

function cohortWelcomeNormalizeHeader_(value) {
  return String(value || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

function cohortWelcomeNormalizeEmail_(value) {
  return String(value || '').trim().toLowerCase();
}

function cohortWelcomeLooksLikeEmail_(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

function cohortWelcomeFormatTimestamp_(dateObj, includeTimeZone) {
  const timeZone = Session.getScriptTimeZone() || 'Africa/Lagos';
  const pattern = includeTimeZone ? 'EEE, d MMM yyyy h:mm a z' : 'yyyy-MM-dd HH:mm:ss';
  return Utilities.formatDate(dateObj || new Date(), timeZone, pattern);
}

function cohortWelcomeErrorMessage_(err) {
  const raw = err && err.message ? err.message : String(err || 'Unknown error');
  return raw.replace(/\s+/g, ' ').trim();
}

function cohortWelcomeEscapeHtml_(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cohortWelcomePromptText_(title, prompt) {
  try {
    const ui = SpreadsheetApp.getUi();
    const response = ui.prompt(title, prompt, ui.ButtonSet.OK_CANCEL);
    if (response.getSelectedButton() !== ui.Button.OK) return '';
    return String(response.getResponseText() || '').trim();
  } catch (err) {
    Logger.log(`Prompt unavailable: ${err.message}`);
    return '';
  }
}

function cohortWelcomeConfirm_(title, message) {
  try {
    const ui = SpreadsheetApp.getUi();
    const response = ui.alert(title, message, ui.ButtonSet.YES_NO);
    return response === ui.Button.YES;
  } catch (err) {
    Logger.log(`Confirm unavailable: ${err.message}`);
    return false;
  }
}

function cohortWelcomeToast_(message) {
  try {
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) active.toast(message, 'Marketing Email', 8);
  } catch (err) {
    Logger.log(`Toast skipped: ${err.message}`);
  }
}
