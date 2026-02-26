const ADMISSIONS_DEFAULT_WORKBOOK_KEY = 'ADMISSIONS_DEFAULT_WORKBOOK_ID';

const ADMISSIONS_SHEETS = {
  APPLICATION: 'Application sheet',
  PAYMENT: 'Payment sheet',
  ATTENDANCE: 'Attendance List',
  PUNCTUALITY: 'Punctiality',
  ASSESSMENT_SUBMISSION: 'Assessment Submission',
  ASSESSMENT_SCORE: 'Assessment Score',
  CLASSWORK: 'Classwork',
};

/**
 * Spreadsheet menu with separate actions for create/update/email flows.
 */
function onOpen() {
  const ui = SpreadsheetApp.getUi();
  const admissionsMenu = ui.createMenu('Admissions')
    .addItem('Create New Workbook', 'buttonCreateAdmissionsWorkbook')
    .addItem('Update Default Workbook', 'buttonUpdateDefaultAdmissionsWorkbook');
  const emailMenu = ui.createMenu('Email')
    .addItem('Preview Payment Reminder Emails', 'previewPaymentReminderEmails')
    .addItem('Send TEST Payment Reminder Emails', 'sendTestPaymentReminderEmails')
    .addItem('Send LIVE Payment Reminder Emails', 'sendLivePaymentReminderEmails');
  const marketingMenu = ui.createMenu('Marketing')
    .addItem('Preview Cohort Welcome Emails', 'previewCohortWelcomeFollowUpEmails')
    .addItem('Send TEST Cohort Welcome Emails', 'sendTestCohortWelcomeFollowUpEmails')
    .addItem('Send LIVE Cohort Welcome Emails', 'sendLiveCohortWelcomeFollowUpEmails')
    .addSeparator()
    .addItem(
      'Schedule LIVE Cohort Welcome Emails (Tomorrow 9AM)',
      'scheduleLiveCohortWelcomeFollowUpEmailsTomorrow9am'
    );

  ui.createMenu('Automations')
    .addSubMenu(admissionsMenu)
    .addSubMenu(emailMenu)
    .addSubMenu(marketingMenu)
    .addToUi();

  // Attach certificate menu from the certificate script file when available.
  if (typeof addCertificateReportsMenu_ === 'function') {
    addCertificateReportsMenu_(ui);
  }
}

function addCertificateReportsMenu_(ui) {
  const menuUi = ui || SpreadsheetApp.getUi();
  menuUi.createMenu('Certificate Reports')
    .addItem('Consolidate Portfolio Submissions', 'consolidatePortfolioSubmissions')
    .addItem('Send Submission Reports', 'sendSubmissionReports')
    .addToUi();
}

/**
 * Assign this function to your "Create Sheet" button.
 */
function buttonCreateAdmissionsWorkbook() {
  return createAdmissionsWorkbook();
}

/**
 * Assign this function to your "Update Sheet" button.
 */
function buttonUpdateDefaultAdmissionsWorkbook() {
  return updateDefaultAdmissionsWorkbook();
}

/**
 * Assign this function to your "Email" button.
 * Kept separate so the email action never triggers sheet creation.
 * This opens preview mode first for safe testing.
 */
function buttonSendAdmissionsEmails() {
  return previewPaymentReminderEmails();
}

/**
 * Creates a brand-new admissions workbook, prompts for workbook name,
 * stores the new workbook ID as default, and imports eligible leads.
 * Run: createAdmissionsWorkbook
 */
function createAdmissionsWorkbook() {
  const sourceWorkbook = SpreadsheetApp.getActiveSpreadsheet();
  if (!sourceWorkbook) {
    throw new Error('Open the source spreadsheet and run again.');
  }

  const workbookName = admissionsPromptWorkbookName_();
  if (!workbookName) {
    Logger.log('Workbook creation cancelled by user.');
    return null;
  }

  const targetWorkbook = SpreadsheetApp.create(workbookName);
  admissionsBuildWorkbookStructure_(targetWorkbook, { resetApplicationData: true });

  const importSummary = admissionsSyncEligibleLeads_(sourceWorkbook, targetWorkbook, {
    replaceTargetData: true,
  });

  admissionsSetDefaultWorkbookId_(targetWorkbook.getId());

  const url = targetWorkbook.getUrl();
  Logger.log(`Admissions workbook created: ${url}`);
  Logger.log(`Imported leads: ${importSummary.imported}`);
  admissionsToast_(`Created workbook and imported ${importSummary.imported} eligible leads.`, 'Admissions');

  return url;
}

/**
 * Updates the stored default admissions workbook with the latest template changes
 * and appends newly eligible leads from the active source workbook.
 * Run: updateDefaultAdmissionsWorkbook
 */
function updateDefaultAdmissionsWorkbook() {
  const sourceWorkbook = SpreadsheetApp.getActiveSpreadsheet();
  if (!sourceWorkbook) {
    throw new Error('Open the source spreadsheet and run again.');
  }

  const targetWorkbook = admissionsOpenDefaultWorkbook_();
  admissionsBuildWorkbookStructure_(targetWorkbook, { resetApplicationData: false });

  const importSummary = admissionsSyncEligibleLeads_(sourceWorkbook, targetWorkbook, {
    replaceTargetData: false,
  });

  const url = targetWorkbook.getUrl();
  Logger.log(`Admissions workbook updated: ${url}`);
  Logger.log(`Newly appended leads: ${importSummary.imported}`);
  admissionsToast_(`Updated workbook and appended ${importSummary.imported} lead(s).`, 'Admissions');

  return url;
}

/**
 * Sets the default admissions workbook from a full URL or a raw spreadsheet ID.
 * Example: setDefaultAdmissionsWorkbookFromUrl('https://docs.google.com/spreadsheets/d/.../edit')
 */
function setDefaultAdmissionsWorkbookFromUrl(urlOrId) {
  if (!urlOrId) throw new Error('Provide a spreadsheet URL or ID.');
  const id = admissionsExtractSpreadsheetId_(urlOrId);
  SpreadsheetApp.openById(id); // validates access
  admissionsSetDefaultWorkbookId_(id);
  Logger.log(`Default admissions workbook set: ${id}`);
  return id;
}

function clearDefaultAdmissionsWorkbook() {
  PropertiesService.getScriptProperties().deleteProperty(ADMISSIONS_DEFAULT_WORKBOOK_KEY);
  Logger.log('Default admissions workbook cleared.');
}

function admissionsBuildWorkbookStructure_(workbook, options) {
  const resetApplicationData = Boolean(options && options.resetApplicationData);
  let applicationSheet = workbook.getSheetByName(ADMISSIONS_SHEETS.APPLICATION);

  if (!applicationSheet) {
    const firstSheet = workbook.getSheets()[0];
    if (firstSheet && firstSheet.getName() === 'Sheet1' && workbook.getSheets().length === 1) {
      firstSheet.setName(ADMISSIONS_SHEETS.APPLICATION);
      applicationSheet = firstSheet;
    } else {
      applicationSheet = workbook.insertSheet(ADMISSIONS_SHEETS.APPLICATION, 0);
    }
  }

  admissionsSetupApplicationSheet_(applicationSheet, { resetData: resetApplicationData });
  admissionsCreateOtherSheets_(workbook);
}

function admissionsSetupApplicationSheet_(sheet, options) {
  const resetData = Boolean(options && options.resetData);
  const headers = [
    'Name',
    'Email',
    'Phone Number',
    'Assessment Status',
    'Admission Status',
    'Payment Status',
    'Notes',
    'Amount Paid',
    'Date paid',
    'Column 1',
  ];

  const columnWidths = [250, 230, 180, 180, 180, 180, 240, 130, 120, 120];
  const rowCountForTemplate = 1000;
  const firstDataRow = 2;
  const dataRows = rowCountForTemplate - 1;

  if (sheet.getMaxRows() < rowCountForTemplate) {
    sheet.insertRowsAfter(sheet.getMaxRows(), rowCountForTemplate - sheet.getMaxRows());
  }
  if (sheet.getMaxColumns() < headers.length) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), headers.length - sheet.getMaxColumns());
  }

  if (resetData) {
    sheet.clear();
  }

  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.getRange(1, 1, 1, headers.length)
    .setFontWeight('bold')
    .setFontColor('#ffffff')
    .setBackground('#2f6b57');

  sheet.setFrozenRows(1);
  sheet.setTabColor('#2f6b57');
  sheet.setRowHeight(1, 40);

  for (let i = 0; i < columnWidths.length; i++) {
    sheet.setColumnWidth(i + 1, columnWidths[i]);
  }

  sheet.getRange(firstDataRow, 1, dataRows, headers.length).setVerticalAlignment('middle');
  sheet.getRange(firstDataRow, 1, dataRows, headers.length).setFontFamily('Roboto').setFontSize(10);
  sheet.getRange(firstDataRow, 8, dataRows, 1).setNumberFormat('#,##0.00');
  sheet.getRange(firstDataRow, 9, dataRows, 1).setNumberFormat('yyyy-mm-dd');

  const assessmentRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['Done', 'Pending', 'Not Done'], true)
    .setAllowInvalid(false)
    .build();
  const admissionRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['Admitted', 'Pending', 'Not Admitted'], true)
    .setAllowInvalid(false)
    .build();
  const paymentRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['Paid', 'Partial', 'Not Paid'], true)
    .setAllowInvalid(false)
    .build();

  sheet.getRange(firstDataRow, 4, dataRows, 1).setDataValidation(assessmentRule);
  sheet.getRange(firstDataRow, 5, dataRows, 1).setDataValidation(admissionRule);
  sheet.getRange(firstDataRow, 6, dataRows, 1).setDataValidation(paymentRule);

  const tableRange = sheet.getRange(1, 1, rowCountForTemplate, headers.length);
  const filter = sheet.getFilter();
  if (filter) filter.remove();
  tableRange.createFilter();

  sheet.getRange(1, 1, rowCountForTemplate, headers.length).setBorder(true, true, true, true, true, true, '#d9d9d9', SpreadsheetApp.BorderStyle.SOLID);
  if (resetData) {
    sheet.getRange(firstDataRow, 1, dataRows, headers.length).clearContent();
    sheet.getRange(firstDataRow, 1, dataRows, headers.length).setBackground('#f8f9fa');
  }

  const newRules = [
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('Done')
      .setBackground('#198754')
      .setFontColor('#ffffff')
      .setRanges([sheet.getRange(firstDataRow, 4, dataRows, 1)])
      .build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('Admitted')
      .setBackground('#198754')
      .setFontColor('#ffffff')
      .setRanges([sheet.getRange(firstDataRow, 5, dataRows, 1)])
      .build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('Paid')
      .setBackground('#198754')
      .setFontColor('#ffffff')
      .setRanges([sheet.getRange(firstDataRow, 6, dataRows, 1)])
      .build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('Partial')
      .setBackground('#f4b400')
      .setFontColor('#111111')
      .setRanges([sheet.getRange(firstDataRow, 6, dataRows, 1)])
      .build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('Not Paid')
      .setBackground('#c5221f')
      .setFontColor('#ffffff')
      .setRanges([sheet.getRange(firstDataRow, 6, dataRows, 1)])
      .build(),
  ];

  sheet.setConditionalFormatRules(newRules);
}

function admissionsCreateOtherSheets_(workbook) {
  const otherSheets = [
    ADMISSIONS_SHEETS.PAYMENT,
    ADMISSIONS_SHEETS.ATTENDANCE,
    ADMISSIONS_SHEETS.PUNCTUALITY,
    ADMISSIONS_SHEETS.ASSESSMENT_SUBMISSION,
    ADMISSIONS_SHEETS.ASSESSMENT_SCORE,
    ADMISSIONS_SHEETS.CLASSWORK,
  ];

  otherSheets.forEach((name) => {
    if (!workbook.getSheetByName(name)) {
      workbook.insertSheet(name);
    }
  });
}

function admissionsSyncEligibleLeads_(sourceWorkbook, targetWorkbook, options) {
  const replaceTargetData = Boolean(options && options.replaceTargetData);
  const sourceApplication = sourceWorkbook.getSheetByName(ADMISSIONS_SHEETS.APPLICATION);
  if (!sourceApplication) {
    throw new Error(`Source sheet "${ADMISSIONS_SHEETS.APPLICATION}" not found.`);
  }

  const sourceRows = sourceApplication.getDataRange().getValues();
  if (sourceRows.length < 2) {
    return { scanned: 0, imported: 0, skipped: 0 };
  }

  const headers = sourceRows[0].map((h) => String(h || '').trim());
  const nameIdx = admissionsFindColumnIndex_(headers, ['name']);
  const emailIdx = admissionsFindColumnIndex_(headers, ['email']);
  const phoneIdx = admissionsFindColumnIndex_(headers, ['phone']);
  const notesIdx = admissionsFindColumnIndex_(headers, ['notes']);

  if (nameIdx === -1 || emailIdx === -1 || phoneIdx === -1) {
    throw new Error('Source Application sheet must include Name, Email, and Phone Number columns.');
  }

  const paidEmails = admissionsExtractEmailSetFromSheet_(sourceWorkbook.getSheetByName(ADMISSIONS_SHEETS.PAYMENT));
  const attendance = admissionsExtractAttendanceSets_(sourceWorkbook.getSheetByName(ADMISSIONS_SHEETS.ATTENDANCE));

  const targetApplication = targetWorkbook.getSheetByName(ADMISSIONS_SHEETS.APPLICATION);
  if (!targetApplication) {
    throw new Error(`Target sheet "${ADMISSIONS_SHEETS.APPLICATION}" not found.`);
  }

  const existingTargetEmails = replaceTargetData
    ? new Set()
    : admissionsExtractEmailSetFromSheet_(targetApplication);

  const output = [];
  const seenKeys = new Set();
  let skipped = 0;

  for (let i = 1; i < sourceRows.length; i++) {
    const row = sourceRows[i];
    const name = String(row[nameIdx] || '').trim();
    const email = admissionsNormalizeEmail_(row[emailIdx]);
    const phone = String(row[phoneIdx] || '').trim();
    const notes = notesIdx >= 0 ? String(row[notesIdx] || '').trim().toLowerCase() : '';

    if (!name && !email) {
      skipped++;
      continue;
    }

    if (notes === 'not interested') {
      skipped++;
      continue;
    }

    if (email && paidEmails.has(email)) {
      skipped++;
      continue;
    }

    if (admissionsHasAttended_(attendance, email, name)) {
      skipped++;
      continue;
    }

    const dedupeKey = email || `name:${admissionsNormalizeName_(name)}`;
    if (seenKeys.has(dedupeKey) || existingTargetEmails.has(email)) {
      skipped++;
      continue;
    }

    seenKeys.add(dedupeKey);
    output.push([name, String(row[emailIdx] || '').trim(), phone]);
  }

  if (replaceTargetData) {
    const clearRows = Math.max(targetApplication.getMaxRows() - 1, 0);
    if (clearRows > 0) {
      targetApplication.getRange(2, 1, clearRows, 3).clearContent();
    }
    if (output.length > 0) {
      targetApplication.getRange(2, 1, output.length, 3).setValues(output);
    }
  } else if (output.length > 0) {
    const startRow = Math.max(targetApplication.getLastRow() + 1, 2);
    targetApplication.getRange(startRow, 1, output.length, 3).setValues(output);
  }

  return {
    scanned: sourceRows.length - 1,
    imported: output.length,
    skipped,
  };
}

function admissionsExtractEmailSetFromSheet_(sheet) {
  const emails = new Set();
  if (!sheet) return emails;

  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return emails;

  const headers = values[0].map((h) => String(h || '').trim());
  const emailIdx = admissionsFindColumnIndex_(headers, ['email']);
  const fallbackIdx = emailIdx >= 0 ? emailIdx : 1;

  for (let i = 1; i < values.length; i++) {
    const email = admissionsNormalizeEmail_(values[i][fallbackIdx]);
    if (email) emails.add(email);
  }

  return emails;
}

function admissionsExtractAttendanceSets_(sheet) {
  const sets = {
    emails: new Set(),
    names: new Set(),
  };

  if (!sheet) return sets;
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return sets;

  const headers = values[0].map((h) => String(h || '').trim());
  const emailIdx = admissionsFindColumnIndex_(headers, ['email']);
  const nameIdx = admissionsFindColumnIndex_(headers, ['name']);
  const fallbackEmailIdx = emailIdx >= 0 ? emailIdx : 1;
  const fallbackNameIdx = nameIdx >= 0 ? nameIdx : 0;

  for (let i = 1; i < values.length; i++) {
    const email = admissionsNormalizeEmail_(values[i][fallbackEmailIdx]);
    const name = admissionsNormalizeName_(values[i][fallbackNameIdx]);
    if (email) sets.emails.add(email);
    if (name) sets.names.add(name);
  }

  return sets;
}

function admissionsHasAttended_(attendanceSets, email, name) {
  if (email && attendanceSets.emails.has(email)) return true;
  if (name && attendanceSets.names.has(admissionsNormalizeName_(name))) return true;
  return false;
}

function admissionsFindColumnIndex_(headers, keywords) {
  const lowered = headers.map((h) => h.toLowerCase());
  for (let i = 0; i < lowered.length; i++) {
    const value = lowered[i];
    if (keywords.every((kw) => value.indexOf(kw) !== -1)) {
      return i;
    }
  }
  return -1;
}

function admissionsNormalizeEmail_(value) {
  return String(value || '').trim().toLowerCase();
}

function admissionsNormalizeName_(value) {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function admissionsPromptWorkbookName_() {
  const fallback = admissionsDefaultWorkbookName_();
  try {
    const ui = SpreadsheetApp.getUi();
    const response = ui.prompt(
      'Create Admissions Workbook',
      'Enter the new workbook name:',
      ui.ButtonSet.OK_CANCEL
    );

    if (response.getSelectedButton() !== ui.Button.OK) return null;
    const input = String(response.getResponseText() || '').trim();
    return input || fallback;
  } catch (err) {
    Logger.log(`UI prompt unavailable, using default name. ${err.message}`);
    return fallback;
  }
}

function admissionsDefaultWorkbookName_() {
  const timeZone = Session.getScriptTimeZone() || 'Africa/Lagos';
  const stamp = Utilities.formatDate(new Date(), timeZone, 'yyyy-MM-dd HH:mm');
  return `Data School Admissions - ${stamp}`;
}

function admissionsSetDefaultWorkbookId_(workbookId) {
  PropertiesService.getScriptProperties().setProperty(ADMISSIONS_DEFAULT_WORKBOOK_KEY, workbookId);
}

function admissionsOpenDefaultWorkbook_() {
  const workbookId = PropertiesService.getScriptProperties().getProperty(ADMISSIONS_DEFAULT_WORKBOOK_KEY);
  if (!workbookId) {
    throw new Error('No default admissions workbook is set. Run createAdmissionsWorkbook first.');
  }
  return SpreadsheetApp.openById(workbookId);
}

function admissionsExtractSpreadsheetId_(urlOrId) {
  const trimmed = String(urlOrId).trim();
  const match = trimmed.match(/[-\w]{25,}/);
  if (!match) throw new Error('Invalid spreadsheet URL/ID.');
  return match[0];
}

function admissionsToast_(message, title) {
  try {
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) active.toast(message, title || 'Admissions', 7);
  } catch (err) {
    Logger.log(`Toast skipped: ${err.message}`);
  }
}
