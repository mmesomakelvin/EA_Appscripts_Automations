const ADMISSION_EMAIL_SHEET_NAME = 'Application sheet';
const ADMISSION_EMAIL_STATUS_HEADER = 'Admission Email Status';
const ADMISSION_EMAIL_TRIGGER_HANDLER = 'admissionEmailOnEdit';

const ADMISSION_EMAIL_CONFIG = {
  subject: 'Admission to EduBridge Academy Data School',
  programName: 'EduBridge Academy Data Analysis Program',
  startDate: 'Saturday, September 5, 2026',
  saturdayTime: '10:00 a.m. to 6:00 p.m.',
  sundayTime: '12:00 noon to 6:00 p.m.',
  totalFee: '₦175,000',
  installment: '₦87,500',
  bankName: 'Zenith Bank',
  accountNumber: '1310251311',
  accountName: 'EduBridge Academy International Limited',
  venue: 'University of Lagos Staff School, Yaba',
  phone: '09034569802',
};

function admissionEmailNormalize_(value) {
  return String(value || '').trim().toLowerCase();
}

function admissionEmailLooksLikeEmail_(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

function admissionEmailEscapeHtml_(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function admissionEmailFormatTimestamp_(date) {
  const timeZone = Session.getScriptTimeZone() || 'Africa/Lagos';
  return Utilities.formatDate(date, timeZone, 'yyyy-MM-dd HH:mm:ss');
}

function admissionEmailErrorMessage_(error) {
  return error && error.message ? String(error.message) : String(error || 'Unknown error');
}

function admissionEmailResolveColumns_(headers, requireStatus) {
  const normalizedHeaders = headers.map(admissionEmailNormalize_);
  const definitions = [
    ['email', 'Email'],
    ['assessmentStatus', 'Assessment Status'],
    ['admissionStatus', 'Admission Status'],
    ['paymentStatus', 'Payment Status'],
  ];
  if (requireStatus) definitions.push(['admissionEmailStatus', ADMISSION_EMAIL_STATUS_HEADER]);

  const columns = {};
  const missing = [];
  definitions.forEach(([key, label]) => {
    const index = normalizedHeaders.indexOf(admissionEmailNormalize_(label));
    columns[key] = index;
    if (index < 0) missing.push(label);
  });

  if (!requireStatus) {
    columns.admissionEmailStatus = normalizedHeaders.indexOf(
      admissionEmailNormalize_(ADMISSION_EMAIL_STATUS_HEADER)
    );
  }

  if (missing.length > 0) {
    throw new Error(`Application sheet is missing required column(s): ${missing.join(', ')}.`);
  }

  return columns;
}

function admissionEmailIsEligibleRow_(row, columns) {
  return (
    admissionEmailLooksLikeEmail_(row[columns.email]) &&
    admissionEmailNormalize_(row[columns.assessmentStatus]) === 'done' &&
    admissionEmailNormalize_(row[columns.admissionStatus]) === 'admitted' &&
    admissionEmailNormalize_(row[columns.paymentStatus]) !== 'paid' &&
    String(row[columns.admissionEmailStatus] || '').trim() === ''
  );
}

function admissionEmailBuildContent_() {
  const config = ADMISSION_EMAIL_CONFIG;
  const body =
`Dear Aspiring Data Professional,

We are thrilled to inform you that your application to EduBridge Academy's Global Data Analyst Program has been successful. You have met the required score for admission, and we congratulate you on achieving this milestone.

Congratulations!

By choosing to learn with EduBridge Academy, you can be assured that you are getting a world-class learning experience from leading and committed experts in the data field. We are excited to know that you have a winning attitude and are committed to becoming your best. We will work with you to help you achieve that goal.

1. About EduBridge Academy Data School

The ${config.programName} is a 20-day, weekends-only hybrid intensive program dedicated to teaching the core skills needed for a career in the data analysis industry.

The program will run for 10 weekends, starting on ${config.startDate}.

- Saturdays: ${config.saturdayTime}
- Sundays: ${config.sundayTime}

2. Requisite learning materials

To obtain maximum benefit from the program, candidates are encouraged to bring:

1. A portable computer with Microsoft Office 2016 or later installed.
2. SQL Server Management Studio and Microsoft Power BI.
3. Reliable internet access for downloading study resources and submitting weekly assignments.
4. Writing pads and stationery.

3. Payment details

The total program fee is ${config.totalFee}.

If paying in installments, an initial payment of ${config.installment} must be made on or before the program start date. The remaining ${config.installment} must be completed four weeks into the program.

Payment should be made to:

- Bank: ${config.bankName}
- Account Number: ${config.accountNumber}
- Account Name: ${config.accountName}

To make payment tracking easier, we recommend paying through your bank app. If paying through a third party, ensure that your name is included in the payment description.

Payment is non-refundable, and there are no deferrals once payment is made.

4. Timetable

The detailed timetable will be sent a few days before resumption.

5. Address and description

The physical class will take place at the ${config.venue}.

Should you require clarification, reply to this email or call EduBridge Academy on ${config.phone}.

Kind regards,

EduBridge Academy Team`;

  const htmlBody =
`<p>Dear Aspiring Data Professional,</p>
<p>We are thrilled to inform you that your application to EduBridge Academy's Global Data Analyst Program has been successful. You have met the required score for admission, and we congratulate you on achieving this milestone.</p>
<p><strong>Congratulations!</strong></p>
<p>By choosing to learn with EduBridge Academy, you can be assured that you are getting a world-class learning experience from leading and committed experts in the data field. We are excited to know that you have a winning attitude and are committed to becoming your best. We will work with you to help you achieve that goal.</p>

<h3>1. About EduBridge Academy Data School</h3>
<p>The ${admissionEmailEscapeHtml_(config.programName)} is a 20-day, weekends-only hybrid intensive program dedicated to teaching the core skills needed for a career in the data analysis industry.</p>
<p>The program will run for 10 weekends, starting on <strong>${admissionEmailEscapeHtml_(config.startDate)}</strong>.</p>
<ul>
  <li><strong>Saturdays:</strong> ${admissionEmailEscapeHtml_(config.saturdayTime)}</li>
  <li><strong>Sundays:</strong> ${admissionEmailEscapeHtml_(config.sundayTime)}</li>
</ul>

<h3>2. Requisite learning materials</h3>
<p>To obtain maximum benefit from the program, candidates are encouraged to bring:</p>
<ol>
  <li>A portable computer with Microsoft Office 2016 or later installed.</li>
  <li>SQL Server Management Studio and Microsoft Power BI.</li>
  <li>Reliable internet access for downloading study resources and submitting weekly assignments.</li>
  <li>Writing pads and stationery.</li>
</ol>

<h3>3. Payment details</h3>
<p>The total program fee is <strong>${admissionEmailEscapeHtml_(config.totalFee)}</strong>.</p>
<p>If paying in installments, an initial payment of <strong>${admissionEmailEscapeHtml_(config.installment)}</strong> must be made on or before the program start date. The remaining <strong>${admissionEmailEscapeHtml_(config.installment)}</strong> must be completed four weeks into the program.</p>
<p>Payment should be made to:</p>
<ul>
  <li><strong>Bank:</strong> ${admissionEmailEscapeHtml_(config.bankName)}</li>
  <li><strong>Account Number:</strong> ${admissionEmailEscapeHtml_(config.accountNumber)}</li>
  <li><strong>Account Name:</strong> ${admissionEmailEscapeHtml_(config.accountName)}</li>
</ul>
<p>To make payment tracking easier, we recommend paying through your bank app. If paying through a third party, ensure that your name is included in the payment description.</p>
<p>Payment is non-refundable, and there are no deferrals once payment is made.</p>

<h3>4. Timetable</h3>
<p>The detailed timetable will be sent a few days before resumption.</p>

<h3>5. Address and description</h3>
<p>The physical class will take place at the ${admissionEmailEscapeHtml_(config.venue)}.</p>
<p>Should you require clarification, reply to this email or call EduBridge Academy on ${admissionEmailEscapeHtml_(config.phone)}.</p>
<p>Kind regards,<br><strong>EduBridge Academy Team</strong></p>`;

  return {
    subject: config.subject,
    body,
    htmlBody,
  };
}

function sendTestAdmissionEmail() {
  const ui = SpreadsheetApp.getUi();
  const response = ui.prompt(
    'Send TEST Admission Email',
    'Enter the email address that should receive one test message:',
    ui.ButtonSet.OK_CANCEL
  );
  if (response.getSelectedButton() !== ui.Button.OK) return 0;

  const testRecipient = admissionEmailNormalize_(response.getResponseText());
  if (!admissionEmailLooksLikeEmail_(testRecipient)) {
    ui.alert('Enter a valid email address. No test email was sent.');
    return 0;
  }

  const content = admissionEmailBuildContent_();
  MailApp.sendEmail({
    to: testRecipient,
    subject: `[TEST] ${content.subject}`,
    body: `TEST MODE ONLY\n\n${content.body}`,
    htmlBody: `<p><strong>TEST MODE ONLY</strong></p>${content.htmlBody}`,
  });
  ui.alert(`Test admission email sent to ${testRecipient}.`);
  return 1;
}

function admissionEmailEnsureStatusColumn_(sheet) {
  const lastColumn = Math.max(sheet.getLastColumn(), 1);
  const headers = sheet.getRange(1, 1, 1, lastColumn).getValues()[0];
  const existingIndex = headers.findIndex(
    (header) => admissionEmailNormalize_(header) === admissionEmailNormalize_(ADMISSION_EMAIL_STATUS_HEADER)
  );
  if (existingIndex >= 0) return existingIndex + 1;

  const targetColumn = lastColumn + 1;
  sheet.getRange(1, targetColumn)
    .setValue(ADMISSION_EMAIL_STATUS_HEADER)
    .setFontWeight('bold')
    .setFontColor('#ffffff')
    .setBackground('#2f6f58');
  sheet.setColumnWidth(targetColumn, 310);
  return targetColumn;
}

function admissionEmailMarkExistingRows_(sheet, statusColumn, timestamp) {
  const lastRow = sheet.getLastRow();
  const lastColumn = sheet.getLastColumn();
  if (lastRow < 2) return 0;

  const headers = sheet.getRange(1, 1, 1, lastColumn).getValues()[0];
  const columns = admissionEmailResolveColumns_(headers, true);
  const rows = sheet.getRange(2, 1, lastRow - 1, lastColumn).getValues();
  let protectedCount = 0;

  rows.forEach((row, index) => {
    const isAlreadyAdmitted =
      admissionEmailNormalize_(row[columns.assessmentStatus]) === 'done' &&
      admissionEmailNormalize_(row[columns.admissionStatus]) === 'admitted';
    const existingStatus = String(row[columns.admissionEmailStatus] || '').trim();
    if (!isAlreadyAdmitted || existingStatus) return;

    sheet.getRange(index + 2, statusColumn)
      .setValue(`PREVIOUSLY SENT (before automation) on ${timestamp}`);
    protectedCount++;
  });

  return protectedCount;
}

function admissionEmailReplaceHandlerTriggers_(workbook) {
  ScriptApp.getProjectTriggers().forEach((trigger) => {
    if (trigger.getHandlerFunction() === ADMISSION_EMAIL_TRIGGER_HANDLER) {
      ScriptApp.deleteTrigger(trigger);
    }
  });

  ScriptApp.newTrigger(ADMISSION_EMAIL_TRIGGER_HANDLER)
    .forSpreadsheet(workbook)
    .onEdit()
    .create();
  return 1;
}

function setupAutomaticAdmissionEmails() {
  const workbook = SpreadsheetApp.getActiveSpreadsheet();
  if (!workbook) {
    throw new Error('Open the admissions spreadsheet and run setup again.');
  }

  const sheet = workbook.getSheetByName(ADMISSION_EMAIL_SHEET_NAME);
  if (!sheet) {
    throw new Error(`Sheet "${ADMISSION_EMAIL_SHEET_NAME}" was not found.`);
  }

  const statusColumn = admissionEmailEnsureStatusColumn_(sheet);
  const protectedCount = admissionEmailMarkExistingRows_(
    sheet,
    statusColumn,
    admissionEmailFormatTimestamp_(new Date())
  );
  const triggersInstalled = admissionEmailReplaceHandlerTriggers_(workbook);

  workbook.toast(
    `Setup complete: ${protectedCount} existing row(s) protected and ${triggersInstalled} automatic trigger installed. Emails will be sent by the Google account that ran setup.`,
    'Admissions Email',
    10
  );

  return {
    protected: protectedCount,
    triggersInstalled,
  };
}

function admissionEmailRangeIntersectsColumns_(range, columnNumbers) {
  const firstColumn = range.getColumn();
  const lastColumn = firstColumn + range.getNumColumns() - 1;
  return columnNumbers.some(
    (columnNumber) => columnNumber >= firstColumn && columnNumber <= lastColumn
  );
}

function admissionEmailRunWithDocumentLock_(callback) {
  const lock = LockService.getDocumentLock();
  lock.waitLock(30000);
  try {
    return callback();
  } finally {
    lock.releaseLock();
  }
}

function admissionEmailProcessRow_(sheet, rowNumber, columns) {
  const lastColumn = sheet.getLastColumn();
  const row = sheet.getRange(rowNumber, 1, 1, lastColumn).getValues()[0];
  if (!admissionEmailIsEligibleRow_(row, columns)) return 'skipped';

  const statusCell = sheet.getRange(rowNumber, columns.admissionEmailStatus + 1);
  statusCell.setValue(`SENDING on ${admissionEmailFormatTimestamp_(new Date())}`);
  SpreadsheetApp.flush();

  try {
    const content = admissionEmailBuildContent_();
    MailApp.sendEmail({
      to: String(row[columns.email] || '').trim(),
      subject: content.subject,
      body: content.body,
      htmlBody: content.htmlBody,
    });
    statusCell.setValue(`SENT on ${admissionEmailFormatTimestamp_(new Date())}`);
    return 'sent';
  } catch (error) {
    const message = admissionEmailErrorMessage_(error);
    statusCell.setValue(
      `FAILED on ${admissionEmailFormatTimestamp_(new Date())}: ${message}`
    );
    Logger.log(`Admission email failed for row ${rowNumber}: ${message}`);
    return 'failed';
  }
}

function admissionEmailHandleEdit_(e) {
  if (!e || !e.range) return null;

  const range = e.range;
  const sheet = range.getSheet();
  if (sheet.getName() !== ADMISSION_EMAIL_SHEET_NAME) return null;

  const firstRow = range.getRow();
  const lastRow = firstRow + range.getNumRows() - 1;
  if (lastRow < 2) return null;

  const lastColumn = sheet.getLastColumn();
  if (lastColumn < 1) return null;
  const headers = sheet.getRange(1, 1, 1, lastColumn).getValues()[0];
  const columns = admissionEmailResolveColumns_(headers, true);
  const eligibilityColumns = [
    columns.assessmentStatus + 1,
    columns.admissionStatus + 1,
  ];
  if (!admissionEmailRangeIntersectsColumns_(range, eligibilityColumns)) return null;

  const rowNumbers = [];
  for (let rowNumber = Math.max(firstRow, 2); rowNumber <= lastRow; rowNumber++) {
    rowNumbers.push(rowNumber);
  }

  return admissionEmailRunWithDocumentLock_(() => {
    const summary = { sent: 0, failed: 0, skipped: 0 };
    rowNumbers.forEach((rowNumber) => {
      const result = admissionEmailProcessRow_(sheet, rowNumber, columns);
      summary[result]++;
    });
    return summary;
  });
}

function admissionEmailOnEdit(e) {
  return admissionEmailHandleEdit_(e);
}
