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
 * Sends all cohort welcome/follow-up emails to one test inbox only.
 */
function sendTestCohortWelcomeFollowUpEmails() {
  const workbook = cohortWelcomeResolveWorkbook_();
  const recipients = cohortWelcomeBuildRecipients_(workbook);
  if (recipients.length === 0) {
    cohortWelcomeToast_('No recipients found in Application sheet.');
    return 0;
  }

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
    `Send ${recipients.length} test email(s) to ${testRecipient}?`
  );
  if (!confirmed) {
    cohortWelcomeToast_('Test send cancelled.');
    return 0;
  }

  cohortWelcomeWritePreview_(workbook, recipients);

  const previewSheet = cohortWelcomeEnsurePreviewSheet_(workbook);
  let sentCount = 0;
  recipients.forEach((item, idx) => {
    const content = cohortWelcomeBuildEmailContent_(item);
    MailApp.sendEmail({
      to: testRecipient,
      subject: `[TEST for ${item.email}] ${content.subject}`,
      body: `TEST MODE ONLY\nOriginal recipient: ${item.email}\n\n${content.body}`,
      htmlBody:
        `<p><strong>TEST MODE ONLY</strong><br>Original recipient: ${cohortWelcomeEscapeHtml_(item.email)}</p>` +
        content.htmlBody,
    });
    previewSheet
      .getRange(idx + 2, 8)
      .setValue(`TEST sent to ${testRecipient} on ${new Date()}`);
    sentCount++;
  });

  cohortWelcomeToast_(`Test emails sent: ${sentCount}`);
  return sentCount;
}

/**
 * Sends real cohort welcome/follow-up emails to each recipient.
 */
function sendLiveCohortWelcomeFollowUpEmails() {
  const workbook = cohortWelcomeResolveWorkbook_();
  const recipients = cohortWelcomeBuildRecipients_(workbook);
  if (recipients.length === 0) {
    cohortWelcomeToast_('No recipients found in Application sheet.');
    return 0;
  }

  cohortWelcomeWritePreview_(workbook, recipients);

  const confirmed = cohortWelcomeConfirm_(
    'Send LIVE Cohort Welcome Emails',
    `This will send ${recipients.length} real email(s). Continue?`
  );
  if (!confirmed) {
    cohortWelcomeToast_('Live send cancelled.');
    return 0;
  }

  const previewSheet = cohortWelcomeEnsurePreviewSheet_(workbook);
  let sentCount = 0;
  recipients.forEach((item, idx) => {
    const content = cohortWelcomeBuildEmailContent_(item);
    MailApp.sendEmail({
      to: item.email,
      subject: content.subject,
      body: content.body,
      htmlBody: content.htmlBody,
    });
    previewSheet
      .getRange(idx + 2, 8)
      .setValue(`LIVE sent to ${item.email} on ${new Date()}`);
    sentCount++;
  });

  cohortWelcomeToast_(`Live emails sent: ${sentCount}`);
  return sentCount;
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
You'll be learning and practicing with: MS Excel, Power BI, SQL (SSMS), Python, and Business Communication.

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
<p>You'll be learning and practicing with: <strong>MS Excel, Power BI, SQL (SSMS), Python, and Business Communication</strong>.</p>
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

function cohortWelcomeFindColumnIndex_(headers, keywords) {
  const lowered = headers.map((h) => h.toLowerCase());
  for (let i = 0; i < lowered.length; i++) {
    const value = lowered[i];
    if (keywords.every((kw) => value.indexOf(kw) !== -1)) return i;
  }
  return -1;
}

function cohortWelcomeNormalizeEmail_(value) {
  return String(value || '').trim().toLowerCase();
}

function cohortWelcomeLooksLikeEmail_(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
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
