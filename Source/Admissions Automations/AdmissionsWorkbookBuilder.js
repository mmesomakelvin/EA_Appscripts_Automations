/**
 * Creates a brand-new admissions workbook without changing the current workbook.
 * Run: createAdmissionsWorkbook
 */
function createAdmissionsWorkbook() {
  const timeZone = Session.getScriptTimeZone() || 'Africa/Lagos';
  const stamp = Utilities.formatDate(new Date(), timeZone, 'yyyy-MM-dd HH:mm');
  const workbook = SpreadsheetApp.create(`Data School Admissions - ${stamp}`);

  const applicationSheet = workbook.getSheets()[0];
  applicationSheet.setName('Application sheet');
  admissionsSetupApplicationSheet_(applicationSheet);
  admissionsCreateOtherSheets_(workbook);

  const url = workbook.getUrl();
  Logger.log(`Admissions workbook created: ${url}`);

  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) {
    active.toast('New admissions workbook created. Check the Apps Script logs for the URL.', 'Admissions', 8);
  }

  return url;
}

function admissionsSetupApplicationSheet_(sheet) {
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

  sheet.clear();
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
  if (!sheet.getFilter()) {
    tableRange.createFilter();
  }

  sheet.getRange(1, 1, rowCountForTemplate, headers.length).setBorder(true, true, true, true, true, true, '#d9d9d9', SpreadsheetApp.BorderStyle.SOLID);
  sheet.getRange(firstDataRow, 1, dataRows, headers.length).setBackground('#f8f9fa');

  const existingRules = sheet.getConditionalFormatRules();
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

  sheet.setConditionalFormatRules(existingRules.concat(newRules));
}

function admissionsCreateOtherSheets_(workbook) {
  const otherSheets = [
    'Payment sheet',
    'Attendance List',
    'Punctiality',
    'Assessment Submission',
    'Assessment Score',
    'Classwork',
  ];

  otherSheets.forEach((name) => {
    if (!workbook.getSheetByName(name)) {
      workbook.insertSheet(name);
    }
  });
}

