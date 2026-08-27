var PROJECT_FINANCE_FORM_SHEET = 'Form Responses 1';
var PROJECT_FINANCE_PAID_SHEET = 'Paid';
var PROJECT_FINANCE_COHORT_1_SHEET = 'Cohort 1';
var PROJECT_FINANCE_COHORT_2_SHEET = 'Cohort 2';

var PROJECT_FINANCE_OUTPUT_HEADERS = [
  'Email Address',
  'Full Name',
  'Email Address',
  'Phone Number (WhatsApp Enabled - Please include country code, e.g., +234XXXXXXXXXX)'
];

function projectFinanceNormalizeEmail_(value) {
  return String(value == null ? '' : value).trim().toLowerCase();
}

function projectFinanceIsRedBackground_(hex) {
  var match = /^#([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!match) return false;

  var number = parseInt(match[1], 16);
  var red = ((number >> 16) & 255) / 255;
  var green = ((number >> 8) & 255) / 255;
  var blue = (number & 255) / 255;
  var max = Math.max(red, green, blue);
  var min = Math.min(red, green, blue);
  var delta = max - min;

  if (max < 0.6 || delta === 0 || delta / max < 0.25) return false;

  var hue;
  if (max === red) {
    hue = 60 * (((green - blue) / delta) % 6);
  } else if (max === green) {
    hue = 60 * (((blue - red) / delta) + 2);
  } else {
    hue = 60 * (((red - green) / delta) + 4);
  }

  if (hue < 0) hue += 360;
  return hue <= 15 || hue >= 345;
}

function projectFinanceBuildCohort2Rows_(values, backgrounds, paidEmails) {
  var paid = new Set(
    (paidEmails || []).map(projectFinanceNormalizeEmail_).filter(Boolean)
  );
  var seen = new Set();
  var rows = [];
  var counts = {
    imported: 0,
    red: 0,
    paid: 0,
    duplicate: 0,
    missingEmail: 0
  };

  (values || []).forEach(function (row, index) {
    var rowBackgrounds = backgrounds && backgrounds[index]
      ? backgrounds[index]
      : [];

    if (rowBackgrounds.some(projectFinanceIsRedBackground_)) {
      counts.red++;
      return;
    }

    var firstEmail = projectFinanceNormalizeEmail_(row[1]);
    var secondEmail = projectFinanceNormalizeEmail_(row[3]);
    var identities = [secondEmail, firstEmail].filter(Boolean);

    if (!identities.length) {
      counts.missingEmail++;
      return;
    }

    if (identities.some(function (email) { return paid.has(email); })) {
      counts.paid++;
      return;
    }

    if (identities.some(function (email) { return seen.has(email); })) {
      counts.duplicate++;
      return;
    }

    rows.push([row[1], row[2], row[3], row[4]]);
    identities.forEach(function (email) { seen.add(email); });
    counts.imported++;
  });

  return { rows: rows, counts: counts };
}

function projectFinanceSetupSheets_(spreadsheet) {
  var paid = spreadsheet.getSheetByName(PROJECT_FINANCE_PAID_SHEET);
  var cohort1 = spreadsheet.getSheetByName(PROJECT_FINANCE_COHORT_1_SHEET);

  if (paid && cohort1) {
    throw new Error(
      'Both Paid and Cohort 1 exist. Resolve the duplicate tabs before setup.'
    );
  }

  if (!paid && !cohort1) {
    throw new Error('Neither Paid nor Cohort 1 exists.');
  }

  var renamed = false;
  if (paid) {
    paid.setName(PROJECT_FINANCE_COHORT_1_SHEET);
    cohort1 = paid;
    renamed = true;
  }

  var cohort2 = spreadsheet.getSheetByName(PROJECT_FINANCE_COHORT_2_SHEET);
  var created = false;
  if (!cohort2) {
    spreadsheet.insertSheet(PROJECT_FINANCE_COHORT_2_SHEET);
    created = true;
  }

  return { renamed: renamed, created: created };
}

function projectFinanceRefresh_(spreadsheet) {
  var formSheet = spreadsheet.getSheetByName(PROJECT_FINANCE_FORM_SHEET);
  var cohort1 = spreadsheet.getSheetByName(PROJECT_FINANCE_COHORT_1_SHEET);
  var cohort2 = spreadsheet.getSheetByName(PROJECT_FINANCE_COHORT_2_SHEET);

  if (!formSheet) {
    throw new Error('Form Responses 1 was not found.');
  }
  if (!cohort1) {
    throw new Error('Cohort 1 was not found. Run Set Up Cohort Sheets first.');
  }
  if (!cohort2) {
    throw new Error('Cohort 2 was not found. Run Set Up Cohort Sheets first.');
  }

  var paidRowCount = Math.max(cohort1.getLastRow() - 1, 0);
  var paidEmails = paidRowCount
    ? cohort1
      .getRange(2, 2, paidRowCount, 1)
      .getDisplayValues()
      .map(function (row) { return row[0]; })
    : [];

  var formRowCount = Math.max(formSheet.getLastRow() - 1, 0);
  var formValues = formRowCount
    ? formSheet.getRange(2, 1, formRowCount, 5).getDisplayValues()
    : [];
  var formBackgrounds = formRowCount
    ? formSheet
      .getRange(
        2,
        1,
        formRowCount,
        Math.max(formSheet.getLastColumn(), 5)
      )
      .getBackgrounds()
    : [];

  var result = projectFinanceBuildCohort2Rows_(
    formValues,
    formBackgrounds,
    paidEmails
  );

  cohort2.getDataRange().clearContent();
  cohort2
    .getRange(1, 1, 1, PROJECT_FINANCE_OUTPUT_HEADERS.length)
    .setValues([PROJECT_FINANCE_OUTPUT_HEADERS])
    .setFontWeight('bold');

  if (result.rows.length) {
    cohort2
      .getRange(2, 1, result.rows.length, PROJECT_FINANCE_OUTPUT_HEADERS.length)
      .setValues(result.rows);
  }

  cohort2.setFrozenRows(1);
  return result;
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Project Finance')
    .addItem('Set Up Cohort Sheets', 'setupProjectFinanceCohorts')
    .addItem('Refresh Cohort 2', 'refreshProjectFinanceCohort2')
    .addToUi();
}

function setupProjectFinanceCohorts() {
  try {
    var result = projectFinanceSetupSheets_(
      SpreadsheetApp.getActiveSpreadsheet()
    );
    SpreadsheetApp.getUi().alert(
      'Project Finance setup complete.\n' +
      (result.renamed
        ? 'Paid was renamed to Cohort 1.\n'
        : 'Cohort 1 was already ready.\n') +
      (result.created
        ? 'Cohort 2 was created.'
        : 'Cohort 2 already existed.')
    );
  } catch (error) {
    SpreadsheetApp.getUi().alert('Setup stopped: ' + error.message);
    throw error;
  }
}

function refreshProjectFinanceCohort2() {
  var lock = LockService.getDocumentLock();
  if (!lock.tryLock(30000)) {
    SpreadsheetApp.getUi().alert(
      'Another Cohort 2 refresh is running. Try again shortly.'
    );
    return;
  }

  try {
    var result = projectFinanceRefresh_(
      SpreadsheetApp.getActiveSpreadsheet()
    );
    var counts = result.counts;
    SpreadsheetApp.getUi().alert(
      'Cohort 2 refreshed.\n' +
      'Imported: ' + counts.imported + '\n' +
      'Excluded - red: ' + counts.red + '\n' +
      'Excluded - paid: ' + counts.paid + '\n' +
      'Excluded - duplicates: ' + counts.duplicate + '\n' +
      'Excluded - missing email: ' + counts.missingEmail
    );
  } catch (error) {
    SpreadsheetApp.getUi().alert('Refresh stopped: ' + error.message);
    throw error;
  } finally {
    lock.releaseLock();
  }
}
