const PAYMENT_STATUS_PROGRAM_FEE = 175000;

const PAYMENT_STATUS_SHEETS = {
  APPLICATION: 'Application sheet',
  PAYMENT: 'Payment Status',
};

const PAYMENT_STATUS_HEADERS = [
  'Email',
  'Name',
  'Phone Number',
  'Amount Payable',
  '1st Payment',
  '2nd Payment',
  '3rd Payment',
  'Amount Pending',
  'Payment Type',
  'Payment Date/Information',
];

function paymentStatusNormalizeEmail_(value) {
  return String(value || '').trim().toLowerCase();
}

function paymentStatusParseAmount_(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? value : 0;
  }

  const cleaned = String(value || '').replace(/[^0-9.-]/g, '');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function paymentStatusCalculateSummary_(amountPayable, installments) {
  const payable = paymentStatusParseAmount_(amountPayable) || PAYMENT_STATUS_PROGRAM_FEE;
  const totalPaid = (installments || []).reduce(
    (sum, value) => sum + paymentStatusParseAmount_(value),
    0
  );

  return {
    amountPayable: payable,
    totalPaid,
    amountPending: Math.max(payable - totalPaid, 0),
    paymentType: totalPaid >= payable ? 'Full Payment' : 'Partial Payment',
  };
}

function paymentStatusValidateRecord_(record) {
  if (String(record.paymentStatus || '').trim().toLowerCase() !== 'paid') {
    return { eligible: false, reason: 'not_paid' };
  }
  if (!paymentStatusNormalizeEmail_(record.email)) {
    return { eligible: false, reason: 'missing_email' };
  }
  if (!paymentStatusLooksLikeEmail_(record.email)) {
    return { eligible: false, reason: 'invalid_email' };
  }
  if (paymentStatusParseAmount_(record.amountPaid) <= 0) {
    return { eligible: false, reason: 'missing_amount' };
  }
  if (!String(record.paymentInfo || '').trim()) {
    return { eligible: false, reason: 'missing_payment_info' };
  }

  return { eligible: true, reason: '' };
}

function paymentStatusNormalizeHeader_(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function paymentStatusFindHeader_(normalizedHeaders, candidates) {
  for (let i = 0; i < candidates.length; i++) {
    const index = normalizedHeaders.indexOf(candidates[i]);
    if (index !== -1) return index;
  }
  return -1;
}

function paymentStatusResolveApplicationColumns_(headers) {
  const normalizedHeaders = headers.map(paymentStatusNormalizeHeader_);
  const columns = {
    email: paymentStatusFindHeader_(normalizedHeaders, ['email']),
    name: paymentStatusFindHeader_(normalizedHeaders, ['name']),
    phone: paymentStatusFindHeader_(normalizedHeaders, ['phone number', 'phone no', 'phone']),
    paymentStatus: paymentStatusFindHeader_(normalizedHeaders, ['payment status']),
    amountPaid: paymentStatusFindHeader_(normalizedHeaders, ['amount paid']),
    paymentInfo: paymentStatusFindHeader_(normalizedHeaders, [
      'date paid',
      'payment date',
      'payment date information',
    ]),
  };

  const required = [
    ['email', 'Email'],
    ['name', 'Name'],
    ['phone', 'Phone Number'],
    ['paymentStatus', 'Payment Status'],
    ['amountPaid', 'Amount Paid'],
    ['paymentInfo', 'Date paid'],
  ];
  const missing = required
    .filter(([key]) => columns[key] < 0)
    .map(([, label]) => label);

  if (missing.length > 0) {
    throw new Error(`Missing required column(s): ${missing.join(', ')}`);
  }

  return columns;
}

function paymentStatusRecordFromApplicationRow_(values, displayValues, columns) {
  const displayed = displayValues || values;
  return {
    email: paymentStatusNormalizeEmail_(displayed[columns.email]),
    name: String(displayed[columns.name] || '').trim(),
    phone: String(displayed[columns.phone] || '').trim(),
    paymentStatus: String(displayed[columns.paymentStatus] || '').trim(),
    amountPaid: paymentStatusParseAmount_(values[columns.amountPaid]),
    paymentInfo: String(displayed[columns.paymentInfo] || '').trim(),
  };
}

function paymentStatusLooksLikeEmail_(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(paymentStatusNormalizeEmail_(value));
}

function paymentStatusShouldSwapIdentity_(emailValue, nameValue) {
  const emailText = String(emailValue || '').trim();
  const nameText = String(nameValue || '').trim();
  if (!emailText || !nameText) return false;
  return !paymentStatusLooksLikeEmail_(emailText) && paymentStatusLooksLikeEmail_(nameText);
}

function paymentStatusCorrectApplicationIdentities_(sheet, columns, rowNumbers) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return 0;

  const candidates = rowNumbers == null
    ? Array.from({ length: lastRow - 1 }, (_, index) => index + 2)
    : Array.from(rowNumbers);
  let corrected = 0;

  candidates.forEach((rowNumber) => {
    if (rowNumber < 2 || rowNumber > lastRow) return;

    const emailCell = sheet.getRange(rowNumber, columns.email + 1);
    const nameCell = sheet.getRange(rowNumber, columns.name + 1);
    const emailValue = emailCell.getValues()[0][0];
    const nameValue = nameCell.getValues()[0][0];
    if (!paymentStatusShouldSwapIdentity_(emailValue, nameValue)) return;

    emailCell.setValue(String(nameValue).trim());
    nameCell.setValue(String(emailValue).trim());
    corrected++;
  });

  return corrected;
}

function paymentStatusCanonicalPaymentRow_(values, displayValues, isLegacyLayout) {
  const emailIndex = isLegacyLayout ? 1 : 0;
  const nameIndex = isLegacyLayout ? 0 : 1;
  return {
    email: paymentStatusNormalizeEmail_(values[emailIndex]),
    name: String(displayValues[nameIndex] || '').trim(),
    phone: String(displayValues[2] || '').trim(),
    amountPayable: paymentStatusParseAmount_(values[3]) || PAYMENT_STATUS_PROGRAM_FEE,
    firstPayment: paymentStatusParseAmount_(values[4]),
    secondPayment: paymentStatusParseAmount_(values[5]),
    thirdPayment: paymentStatusParseAmount_(values[6]),
    paymentInfo: String(displayValues[9] || '').trim(),
    sourcePriority: isLegacyLayout ? 1 : 2,
  };
}

function paymentStatusMergePaymentRows_(existing, incoming) {
  const preferred = incoming.sourcePriority >= existing.sourcePriority ? incoming : existing;
  const fallback = preferred === incoming ? existing : incoming;
  return {
    email: preferred.email,
    name: preferred.name || fallback.name,
    phone: preferred.phone || fallback.phone,
    amountPayable: preferred.amountPayable || fallback.amountPayable,
    firstPayment: preferred.firstPayment || fallback.firstPayment,
    secondPayment: preferred.secondPayment || fallback.secondPayment,
    thirdPayment: preferred.thirdPayment || fallback.thirdPayment,
    paymentInfo: preferred.paymentInfo || fallback.paymentInfo,
    sourcePriority: Math.max(existing.sourcePriority, incoming.sourcePriority),
  };
}

function paymentStatusPaymentRowToValues_(record) {
  return [
    record.email,
    record.name,
    record.phone,
    record.amountPayable,
    record.firstPayment || '',
    record.secondPayment || '',
    record.thirdPayment || '',
    '',
    '',
    record.paymentInfo,
  ];
}

function paymentStatusRepairLegacyRows_(sheet) {
  const summary = { migrated: 0, duplicatesRemoved: 0 };
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return summary;

  const range = sheet.getRange(2, 1, lastRow - 1, PAYMENT_STATUS_HEADERS.length);
  const rows = range.getValues();
  const displayRows = range.getDisplayValues();
  const output = [];
  const emailToOutputIndex = new Map();
  let needsRewrite = false;

  for (let index = 0; index < rows.length; index++) {
    const row = rows[index];
    const displayRow = displayRows[index];
    const emailInFirstColumn = paymentStatusLooksLikeEmail_(row[0]);
    const emailInSecondColumn = paymentStatusLooksLikeEmail_(row[1]);

    if (!emailInFirstColumn && !emailInSecondColumn) {
      output.push(row.slice(0, PAYMENT_STATUS_HEADERS.length));
      continue;
    }

    const isLegacyLayout = !emailInFirstColumn && emailInSecondColumn;
    if (isLegacyLayout) {
      summary.migrated++;
      needsRewrite = true;
    }

    const canonical = paymentStatusCanonicalPaymentRow_(row, displayRow, isLegacyLayout);
    const existingIndex = emailToOutputIndex.get(canonical.email);
    if (existingIndex == null) {
      emailToOutputIndex.set(canonical.email, output.length);
      output.push(canonical);
    } else {
      output[existingIndex] = paymentStatusMergePaymentRows_(output[existingIndex], canonical);
      summary.duplicatesRemoved++;
      needsRewrite = true;
    }
  }

  if (!needsRewrite) return summary;

  const outputValues = output.map((item) =>
    Array.isArray(item) ? item : paymentStatusPaymentRowToValues_(item)
  );
  range.clearContent();
  if (outputValues.length > 0) {
    sheet.getRange(2, 1, outputValues.length, PAYMENT_STATUS_HEADERS.length)
      .setValues(outputValues);
  }
  return summary;
}

function paymentStatusEnsureSheet_(workbook) {
  let sheet = workbook.getSheetByName(PAYMENT_STATUS_SHEETS.PAYMENT);
  if (!sheet) sheet = workbook.insertSheet(PAYMENT_STATUS_SHEETS.PAYMENT);

  if (sheet.getMaxColumns() < PAYMENT_STATUS_HEADERS.length) {
    sheet.insertColumnsAfter(
      sheet.getMaxColumns(),
      PAYMENT_STATUS_HEADERS.length - sheet.getMaxColumns()
    );
  }

  sheet.getRange(1, 1, 1, PAYMENT_STATUS_HEADERS.length)
    .setValues([PAYMENT_STATUS_HEADERS])
    .setFontWeight('bold')
      .setFontColor('#ffffff')
      .setBackground('#2f6b57');
  sheet.setFrozenRows(1);

  paymentStatusRepairLegacyRows_(sheet);

  const columnWidths = [230, 250, 180, 140, 130, 130, 130, 140, 140, 190];
  for (let index = 0; index < columnWidths.length; index++) {
    sheet.setColumnWidth(index + 1, columnWidths[index]);
  }

  const lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    sheet.getRange(2, 4, lastRow - 1, 5).setNumberFormat('₦#,##0.00');
    for (let rowNumber = 2; rowNumber <= lastRow; rowNumber++) {
      paymentStatusApplyCalculationFormulas_(sheet, rowNumber);
    }
  }

  return sheet;
}

function paymentStatusApplyCalculationFormulas_(sheet, rowNumber) {
  const identity = sheet.getRange(rowNumber, 1, 1, 2).getValues()[0];
  if (
    !paymentStatusLooksLikeEmail_(identity[0]) &&
    !paymentStatusLooksLikeEmail_(identity[1])
  ) {
    sheet.getRange(rowNumber, 8, 1, 2).clearContent();
    return;
  }

  sheet.getRange(rowNumber, 8).setFormula(
    `=MAX(D${rowNumber}-SUM(E${rowNumber}:G${rowNumber}),0)`
  );
  sheet.getRange(rowNumber, 9).setFormula(
    `=IF(SUM(E${rowNumber}:G${rowNumber})>=D${rowNumber},"Full Payment","Partial Payment")`
  );
}

function paymentStatusUpsertRecord_(sheet, record) {
  const email = paymentStatusNormalizeEmail_(record.email);
  if (!email) throw new Error('Cannot synchronize a payment without an email address.');

  const lastRow = sheet.getLastRow();
  let targetRow = -1;
  if (lastRow >= 2) {
    const existingEmails = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (let index = 0; index < existingEmails.length; index++) {
      if (paymentStatusNormalizeEmail_(existingEmails[index][0]) === email) {
        targetRow = index + 2;
        break;
      }
    }
  }

  const action = targetRow === -1 ? 'created' : 'updated';
  if (targetRow === -1) {
    targetRow = Math.max(lastRow + 1, 2);
    sheet.getRange(targetRow, 1, 1, PAYMENT_STATUS_HEADERS.length).setValues([[
      email,
      String(record.name || '').trim(),
      String(record.phone || '').trim(),
      PAYMENT_STATUS_PROGRAM_FEE,
      paymentStatusParseAmount_(record.amountPaid),
      '',
      '',
      '',
      '',
      String(record.paymentInfo || '').trim(),
    ]]);
  } else {
    sheet.getRange(targetRow, 1, 1, 5).setValues([[
      email,
      String(record.name || '').trim(),
      String(record.phone || '').trim(),
      PAYMENT_STATUS_PROGRAM_FEE,
      paymentStatusParseAmount_(record.amountPaid),
    ]]);
    sheet.getRange(targetRow, 10).setValue(String(record.paymentInfo || '').trim());
  }

  sheet.getRange(targetRow, 4, 1, 5).setNumberFormat('₦#,##0.00');
  paymentStatusApplyCalculationFormulas_(sheet, targetRow);
  return action;
}

function onEdit(e) {
  return paymentStatusHandleEdit_(e);
}

function paymentStatusHandleEdit_(e) {
  if (!e || !e.range) return null;

  const range = e.range;
  const sheet = range.getSheet();
  const sheetName = sheet.getName();
  const firstRow = range.getRow();
  const lastRow = firstRow + range.getNumRows() - 1;
  if (lastRow < 2) return null;

  const workbook = e.source || sheet.getParent();
  if (!workbook) return null;

  if (sheetName === PAYMENT_STATUS_SHEETS.APPLICATION) {
    const lastColumn = sheet.getLastColumn();
    if (lastColumn < 1) return null;

    const headers = sheet.getRange(1, 1, 1, lastColumn).getValues()[0];
    const columns = paymentStatusResolveApplicationColumns_(headers);
    const relevantColumns = [
      columns.email + 1,
      columns.name + 1,
      columns.paymentStatus + 1,
      columns.amountPaid + 1,
      columns.paymentInfo + 1,
    ];

    if (!paymentStatusRangeIntersectsColumns_(range, relevantColumns)) return null;

    const rowNumbers = [];
    for (let rowNumber = Math.max(firstRow, 2); rowNumber <= lastRow; rowNumber++) {
      rowNumbers.push(rowNumber);
    }

    return paymentStatusRunWithDocumentLock_(() =>
      paymentStatusSyncApplicationRows_(workbook, rowNumbers)
    );
  }

  if (sheetName === PAYMENT_STATUS_SHEETS.PAYMENT) {
    if (!paymentStatusRangeIntersectsColumns_(range, [4, 5, 6, 7])) return null;

    paymentStatusRunWithDocumentLock_(() => {
      for (let rowNumber = Math.max(firstRow, 2); rowNumber <= lastRow; rowNumber++) {
        paymentStatusApplyCalculationFormulas_(sheet, rowNumber);
      }
    });
  }

  return null;
}

function paymentStatusRangeIntersectsColumns_(range, columnNumbers) {
  const firstColumn = range.getColumn();
  const lastColumn = firstColumn + range.getNumColumns() - 1;
  return columnNumbers.some(
    (columnNumber) => columnNumber >= firstColumn && columnNumber <= lastColumn
  );
}

function paymentStatusSyncApplicationRows_(workbook, rowNumbers) {
  const summary = { created: 0, updated: 0, skipped: 0, invalid: 0, corrected: 0 };
  const applicationSheet = workbook.getSheetByName(PAYMENT_STATUS_SHEETS.APPLICATION);
  if (!applicationSheet) {
    throw new Error(`Sheet "${PAYMENT_STATUS_SHEETS.APPLICATION}" was not found.`);
  }

  const lastRow = applicationSheet.getLastRow();
  const lastColumn = applicationSheet.getLastColumn();
  if (lastRow < 2 || lastColumn < 1) return summary;

  const headers = applicationSheet.getRange(1, 1, 1, lastColumn).getValues()[0];
  const columns = paymentStatusResolveApplicationColumns_(headers);
  summary.corrected = paymentStatusCorrectApplicationIdentities_(
    applicationSheet,
    columns,
    rowNumbers
  );
  const paymentSheet = paymentStatusEnsureSheet_(workbook);
  const rawRows = applicationSheet.getRange(2, 1, lastRow - 1, lastColumn).getValues();
  const displayRows = applicationSheet
    .getRange(2, 1, lastRow - 1, lastColumn)
    .getDisplayValues();
  const selectedRows = rowNumbers ? new Set(rowNumbers) : null;

  for (let index = 0; index < rawRows.length; index++) {
    const rowNumber = index + 2;
    if (selectedRows && !selectedRows.has(rowNumber)) continue;

    const record = paymentStatusRecordFromApplicationRow_(
      rawRows[index],
      displayRows[index],
      columns
    );
    const validation = paymentStatusValidateRecord_(record);
    if (!validation.eligible) {
      if (
        validation.reason === 'missing_email' ||
        validation.reason === 'invalid_email'
      ) {
        summary.invalid++;
      }
      else summary.skipped++;
      continue;
    }

    const action = paymentStatusUpsertRecord_(paymentSheet, record);
    summary[action]++;
  }

  return summary;
}

function paymentStatusRunWithDocumentLock_(callback) {
  if (typeof LockService === 'undefined') return callback();

  const lock = LockService.getDocumentLock();
  lock.waitLock(30000);
  try {
    return callback();
  } finally {
    lock.releaseLock();
  }
}

function syncExistingPayments() {
  const workbook = SpreadsheetApp.getActiveSpreadsheet();
  if (!workbook) throw new Error('Open the admissions spreadsheet and run again.');

  const summary = paymentStatusRunWithDocumentLock_(() =>
    paymentStatusSyncApplicationRows_(workbook, null)
  );
  const message =
    `Payment sync complete: ${summary.created} created, ${summary.updated} updated, ` +
    `${summary.skipped} skipped, ${summary.invalid} invalid, ` +
    `${summary.corrected} Email/Name pair(s) corrected.`;
  workbook.toast(message, 'Payments', 8);
  return summary;
}
