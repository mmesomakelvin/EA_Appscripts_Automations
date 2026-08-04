const PAYMENT_REMINDER_DEFAULT_WORKBOOK_KEY = 'ADMISSIONS_DEFAULT_WORKBOOK_ID';

const PAYMENT_REMINDER_SHEETS = {
  PAYMENT: 'Payment Status',
  PREVIEW: 'Email Preview',
};

/**
 * Builds/refreshes a preview sheet without sending emails.
 */
function previewPaymentReminderEmails() {
  const workbook = paymentReminderResolveWorkbook_();
  const reminders = paymentReminderBuildReminders_(workbook);
  paymentReminderWritePreview_(workbook, reminders);
  paymentReminderToast_(`Preview ready: ${reminders.length} reminder(s).`);
  return reminders.length;
}

/**
 * Sends all reminders to a test inbox only.
 */
function sendTestPaymentReminderEmails() {
  const workbook = paymentReminderResolveWorkbook_();
  const reminders = paymentReminderBuildReminders_(workbook);
  if (reminders.length === 0) {
    paymentReminderToast_('No outstanding balances found.');
    return 0;
  }

  paymentReminderWritePreview_(workbook, reminders);

  let testRecipient = Session.getActiveUser().getEmail();
  if (!testRecipient) {
    testRecipient = paymentReminderPromptText_(
      'Send TEST Payment Reminder Emails',
      'Enter the test recipient email address:'
    );
  }
  if (!testRecipient) {
    paymentReminderToast_('Test send cancelled.');
    return 0;
  }

  const confirmed = paymentReminderConfirm_(
    'Send TEST Payment Reminder Emails',
    `Send ${reminders.length} test email(s) to ${testRecipient}?`
  );
  if (!confirmed) {
    paymentReminderToast_('Test send cancelled.');
    return 0;
  }

  const previewSheet = paymentReminderEnsurePreviewSheet_(workbook);
  let sentCount = 0;
  reminders.forEach((item, idx) => {
    const content = paymentReminderBuildEmailContent_(item);
    MailApp.sendEmail({
      to: testRecipient,
      subject: `[TEST for ${item.email}] ${content.subject}`,
      body: `TEST MODE ONLY\nOriginal recipient: ${item.email}\n\n${content.body}`,
      htmlBody: `<p><strong>TEST MODE ONLY</strong><br>Original recipient: ${paymentReminderEscapeHtml_(item.email)}</p>${content.htmlBody}`,
    });
    previewSheet.getRange(idx + 2, 8).setValue(`TEST sent to ${testRecipient} on ${new Date()}`);
    sentCount++;
  });

  paymentReminderToast_(`Test emails sent: ${sentCount}`);
  return sentCount;
}

/**
 * Sends real reminders to each student with an outstanding balance.
 */
function sendLivePaymentReminderEmails() {
  const workbook = paymentReminderResolveWorkbook_();
  const reminders = paymentReminderBuildReminders_(workbook);
  if (reminders.length === 0) {
    paymentReminderToast_('No outstanding balances found.');
    return 0;
  }

  paymentReminderWritePreview_(workbook, reminders);

  const confirmed = paymentReminderConfirm_(
    'Send LIVE Payment Reminder Emails',
    `This will send ${reminders.length} real email(s). Continue?`
  );
  if (!confirmed) {
    paymentReminderToast_('Live send cancelled.');
    return 0;
  }

  const previewSheet = paymentReminderEnsurePreviewSheet_(workbook);
  let sentCount = 0;
  reminders.forEach((item, idx) => {
    const content = paymentReminderBuildEmailContent_(item);
    MailApp.sendEmail({
      to: item.email,
      subject: content.subject,
      body: content.body,
      htmlBody: content.htmlBody,
    });
    previewSheet.getRange(idx + 2, 8).setValue(`LIVE sent to ${item.email} on ${new Date()}`);
    sentCount++;
  });

  paymentReminderToast_(`Live emails sent: ${sentCount}`);
  return sentCount;
}

function paymentReminderResolveWorkbook_() {
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active && active.getSheetByName(PAYMENT_REMINDER_SHEETS.PAYMENT)) return active;
  return paymentReminderOpenDefaultWorkbook_();
}

function paymentReminderOpenDefaultWorkbook_() {
  const workbookId = PropertiesService.getScriptProperties().getProperty(PAYMENT_REMINDER_DEFAULT_WORKBOOK_KEY);
  if (!workbookId) {
    throw new Error('No default admissions workbook is set. Run createAdmissionsWorkbook first.');
  }
  return SpreadsheetApp.openById(workbookId);
}

function paymentReminderBuildReminders_(workbook) {
  const paymentSheet = workbook.getSheetByName(PAYMENT_REMINDER_SHEETS.PAYMENT);
  if (!paymentSheet) {
    throw new Error(`Sheet "${PAYMENT_REMINDER_SHEETS.PAYMENT}" not found in workbook "${workbook.getName()}".`);
  }

  const values = paymentSheet.getDataRange().getValues();
  if (values.length < 2) return [];

  const headers = values[0].map((h) => String(h || '').trim());
  const nameIdx = paymentReminderFindColumnIndex_(headers, ['name']);
  const emailIdx = paymentReminderFindColumnIndex_(headers, ['email']);
  const payableIdx = paymentReminderFindFirstMatchingColumn_(headers, ['payable', 'amount payable']);
  const firstInstallmentIdx = paymentReminderFindInstallmentColumn_(headers, 1);
  const secondInstallmentIdx = paymentReminderFindInstallmentColumn_(headers, 2);
  const thirdInstallmentIdx = paymentReminderFindInstallmentColumn_(headers, 3);

  if ([nameIdx, emailIdx, payableIdx, firstInstallmentIdx].some((idx) => idx < 0)) {
    throw new Error('Payment Status must include Name, Email, Amount Payable, and 1st Payment columns.');
  }

  const reminders = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const name = String(row[nameIdx] || '').trim();
    const email = paymentReminderNormalizeEmail_(row[emailIdx]);
    const payable = paymentReminderParseAmount_(row[payableIdx]);
    const firstInstallment = paymentReminderParseAmount_(row[firstInstallmentIdx]);
    const secondInstallment = secondInstallmentIdx >= 0
      ? paymentReminderParseAmount_(row[secondInstallmentIdx])
      : 0;
    const thirdInstallment = thirdInstallmentIdx >= 0
      ? paymentReminderParseAmount_(row[thirdInstallmentIdx])
      : 0;
    const paid = firstInstallment + secondInstallment + thirdInstallment;
    const owing = Math.max(payable - paid, 0);

    if (!name || !email || payable <= 0) continue;
    if (owing <= 0) continue;

    reminders.push({ name, email, payable, paid, owing });
  }

  return reminders;
}

function paymentReminderBuildEmailContent_(item) {
  const subject = 'Payment Reminder: Outstanding Balance Required Before Week 5';
  const payableText = paymentReminderFormatCurrency_(item.payable);
  const paidText = paymentReminderFormatCurrency_(item.paid);
  const owingText = paymentReminderFormatCurrency_(item.owing);

  const body =
`Hi ${item.name},

This is a gentle reminder about your Data School payment.

Our records show:
- Total payable: ${payableText}
- Total paid so far: ${paidText}
- Outstanding balance: ${owingText}

Please note that students with outstanding balances will not be allowed to continue the program from Week 5.

Kindly complete the outstanding payment as soon as possible and reply to this email after payment so we can update your record.

Thank you for your prompt attention.

Best regards,
Data School Team`;

  const htmlBody =
`<p>Hi ${paymentReminderEscapeHtml_(item.name)},</p>
<p>This is a gentle reminder about your Data School payment.</p>
<p>Our records show:</p>
<ul>
  <li><strong>Total payable:</strong> ${paymentReminderEscapeHtml_(payableText)}</li>
  <li><strong>Total paid so far:</strong> ${paymentReminderEscapeHtml_(paidText)}</li>
  <li><strong>Outstanding balance:</strong> ${paymentReminderEscapeHtml_(owingText)}</li>
</ul>
<p>Please note that students with outstanding balances will not be allowed to continue the program from <strong>Week 5</strong>.</p>
<p>Kindly complete the outstanding payment as soon as possible and reply to this email after payment so we can update your record.</p>
<p>Thank you for your prompt attention.</p>
<p>Best regards,<br>Data School Team</p>`;

  return { subject, body, htmlBody };
}

function paymentReminderWritePreview_(workbook, reminders) {
  const sheet = paymentReminderEnsurePreviewSheet_(workbook);
  const headers = [
    'Name',
    'Email',
    'Payable',
    'Paid So Far',
    'Outstanding',
    'Email Subject',
    'Email Body Preview',
    'Send Status',
  ];

  sheet.clear();
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.getRange(1, 1, 1, headers.length)
    .setFontWeight('bold')
    .setBackground('#1f4f3f')
    .setFontColor('#ffffff');
  sheet.setFrozenRows(1);

  if (reminders.length > 0) {
    const rows = reminders.map((item) => {
      const content = paymentReminderBuildEmailContent_(item);
      return [
        item.name,
        item.email,
        item.payable,
        item.paid,
        item.owing,
        content.subject,
        content.body,
        'Not Sent',
      ];
    });
    sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
    sheet.getRange(2, 3, rows.length, 3).setNumberFormat('#,##0.00');
    sheet.getRange(2, 7, rows.length, 1).setWrap(true);
  }

  sheet.autoResizeColumns(1, 6);
  sheet.setColumnWidth(7, 540);
  sheet.setColumnWidth(8, 280);
}

function paymentReminderEnsurePreviewSheet_(workbook) {
  let sheet = workbook.getSheetByName(PAYMENT_REMINDER_SHEETS.PREVIEW);
  if (!sheet) sheet = workbook.insertSheet(PAYMENT_REMINDER_SHEETS.PREVIEW);
  return sheet;
}

function paymentReminderFindColumnIndex_(headers, keywords) {
  const lowered = headers.map((h) => h.toLowerCase());
  for (let i = 0; i < lowered.length; i++) {
    const value = lowered[i];
    if (keywords.every((kw) => value.indexOf(kw) !== -1)) return i;
  }
  return -1;
}

function paymentReminderFindFirstMatchingColumn_(headers, candidates) {
  const normalizedCandidates = candidates.map((v) => paymentReminderNormalizeHeader_(v));
  for (let i = 0; i < headers.length; i++) {
    const value = paymentReminderNormalizeHeader_(headers[i]);
    if (normalizedCandidates.indexOf(value) !== -1) return i;
  }
  return -1;
}

function paymentReminderFindInstallmentColumn_(headers, installmentNumber) {
  const normalized = headers.map((h) => paymentReminderNormalizeHeader_(h));
  const ordinalTokens = {
    1: ['1st', 'first'],
    2: ['2nd', 'second'],
    3: ['3rd', 'third'],
  };
  const tokens = ordinalTokens[installmentNumber] || [];

  for (let i = 0; i < normalized.length; i++) {
    const value = normalized[i];
    const isPaymentColumn = value.indexOf('installment') !== -1 || value.indexOf('payment') !== -1;
    if (!isPaymentColumn) continue;
    if (tokens.some((token) => value.indexOf(token) !== -1)) return i;
  }
  return -1;
}

function paymentReminderNormalizeHeader_(value) {
  return String(value || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

function paymentReminderNormalizeEmail_(value) {
  return String(value || '').trim().toLowerCase();
}

function paymentReminderParseAmount_(value) {
  if (typeof value === 'number') return value;
  const cleaned = String(value || '').replace(/[, ]/g, '');
  const match = cleaned.match(/-?\d+(\.\d+)?/);
  return match ? Number(match[0]) : 0;
}

function paymentReminderFormatCurrency_(amount) {
  return `NGN ${Number(amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function paymentReminderEscapeHtml_(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function paymentReminderPromptText_(title, prompt) {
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

function paymentReminderConfirm_(title, message) {
  try {
    const ui = SpreadsheetApp.getUi();
    const response = ui.alert(title, message, ui.ButtonSet.YES_NO);
    return response === ui.Button.YES;
  } catch (err) {
    Logger.log(`Confirm unavailable: ${err.message}`);
    return false;
  }
}

function paymentReminderToast_(message) {
  try {
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) active.toast(message, 'Admissions Email', 8);
  } catch (err) {
    Logger.log(`Toast skipped: ${err.message}`);
  }
}
