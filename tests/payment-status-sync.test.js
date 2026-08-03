const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadAppsScript } = require('./apps-script-loader');

function columnLetter(columnNumber) {
  let number = columnNumber;
  let output = '';
  while (number > 0) {
    const remainder = (number - 1) % 26;
    output = String.fromCharCode(65 + remainder) + output;
    number = Math.floor((number - 1) / 26);
  }
  return output;
}

class FakeRange {
  constructor(sheet, row, column, numRows = 1, numColumns = 1) {
    this.sheet = sheet;
    this.row = row;
    this.column = column;
    this.numRows = numRows;
    this.numColumns = numColumns;
  }

  getValues() {
    const output = [];
    for (let rowOffset = 0; rowOffset < this.numRows; rowOffset++) {
      const row = [];
      for (let columnOffset = 0; columnOffset < this.numColumns; columnOffset++) {
        row.push(this.sheet.readCell_(this.row + rowOffset, this.column + columnOffset));
      }
      output.push(row);
    }
    return output;
  }

  getDisplayValues() {
    return this.getValues().map((row) => row.map((value) => {
      if (value instanceof Date) return value.toISOString().slice(0, 10);
      return value == null ? '' : String(value);
    }));
  }

  setValues(values) {
    for (let rowOffset = 0; rowOffset < this.numRows; rowOffset++) {
      for (let columnOffset = 0; columnOffset < this.numColumns; columnOffset++) {
        this.sheet.writeCell_(
          this.row + rowOffset,
          this.column + columnOffset,
          values[rowOffset][columnOffset]
        );
      }
    }
    return this;
  }

  setValue(value) {
    return this.setValues([[value]]);
  }

  setFormula(formula) {
    const key = `${columnLetter(this.column)}${this.row}`;
    this.sheet.formulas[key] = formula;
    this.sheet.writeCell_(this.row, this.column, formula);
    return this;
  }

  setFontWeight() { return this; }
  setFontColor() { return this; }
  setBackground() { return this; }
  setNumberFormat() { return this; }
  setVerticalAlignment() { return this; }
}

class FakeSheet {
  constructor(name, values = []) {
    this.name = name;
    this.values = values.map((row) => row.slice());
    this.formulas = {};
    this.frozenRows = 0;
    this.maxColumns = Math.max(10, ...this.values.map((row) => row.length), 0);
  }

  getName() { return this.name; }
  getMaxColumns() { return this.maxColumns; }
  getMaxRows() { return Math.max(this.values.length, 1000); }
  insertColumnsAfter(_afterPosition, howMany) { this.maxColumns += howMany; }
  setFrozenRows(count) { this.frozenRows = count; }
  setColumnWidth() {}

  getLastRow() {
    for (let index = this.values.length - 1; index >= 0; index--) {
      if (this.values[index].some((value) => value !== '' && value != null)) return index + 1;
    }
    return 0;
  }

  getLastColumn() {
    return this.values.reduce((max, row) => Math.max(max, row.length), 0);
  }

  getDataRange() {
    return new FakeRange(this, 1, 1, Math.max(this.getLastRow(), 1), Math.max(this.getLastColumn(), 1));
  }

  getRange(row, column, numRows = 1, numColumns = 1) {
    return new FakeRange(this, row, column, numRows, numColumns);
  }

  readCell_(row, column) {
    return this.values[row - 1] && this.values[row - 1][column - 1] != null
      ? this.values[row - 1][column - 1]
      : '';
  }

  writeCell_(row, column, value) {
    while (this.values.length < row) this.values.push([]);
    while (this.values[row - 1].length < column) this.values[row - 1].push('');
    this.values[row - 1][column - 1] = value;
  }
}

class FakeWorkbook {
  constructor(sheets = []) {
    this.sheets = new Map(sheets.map((sheet) => [sheet.getName(), sheet]));
  }

  getSheetByName(name) { return this.sheets.get(name) || null; }

  insertSheet(name) {
    const sheet = new FakeSheet(name);
    this.sheets.set(name, sheet);
    return sheet;
  }
}

const sourcePath = path.join(__dirname, '..', 'Source', '7 - Payment Status Automation.js');
const { exports: api } = loadAppsScript(sourcePath, `({
  PAYMENT_STATUS_HEADERS: typeof PAYMENT_STATUS_HEADERS === 'undefined' ? undefined : PAYMENT_STATUS_HEADERS,
  paymentStatusResolveApplicationColumns_: typeof paymentStatusResolveApplicationColumns_ === 'undefined' ? undefined : paymentStatusResolveApplicationColumns_,
  paymentStatusEnsureSheet_: typeof paymentStatusEnsureSheet_ === 'undefined' ? undefined : paymentStatusEnsureSheet_,
  paymentStatusRecordFromApplicationRow_: typeof paymentStatusRecordFromApplicationRow_ === 'undefined' ? undefined : paymentStatusRecordFromApplicationRow_,
  paymentStatusUpsertRecord_: typeof paymentStatusUpsertRecord_ === 'undefined' ? undefined : paymentStatusUpsertRecord_,
  paymentStatusApplyCalculationFormulas_: typeof paymentStatusApplyCalculationFormulas_ === 'undefined' ? undefined : paymentStatusApplyCalculationFormulas_,
})`);

const expectedHeaders = [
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

test('creates Payment Status with the approved headers', () => {
  const workbook = new FakeWorkbook();
  const sheet = api.paymentStatusEnsureSheet_(workbook);

  assert.deepEqual(sheet.values[0], expectedHeaders);
  assert.equal(sheet.frozenRows, 1);
});

test('repairs headers without clearing existing payment rows', () => {
  const existingRow = ['student@example.com', 'Student', '0801', 175000, 87500];
  const sheet = new FakeSheet('Payment Status', [['Old Header'], existingRow]);
  const workbook = new FakeWorkbook([sheet]);

  api.paymentStatusEnsureSheet_(workbook);

  assert.deepEqual(sheet.values[0], expectedHeaders);
  assert.deepEqual(sheet.values[1].slice(0, 5), existingRow);
});

test('resolves an Email-first Application layout and preserves displayed phone and payment information', () => {
  const headers = [
    'Email', 'Name', 'Phone Number', 'Assessment Status', 'Admission Status',
    'Payment Status', 'Notes', 'Amount Paid', 'Date paid',
  ];
  const values = ['student@example.com', 'Student Name', 8012345678, 'Done', 'Admitted', 'Paid', '', 87500, new Date('2026-07-07T00:00:00Z')];
  const displayValues = ['student@example.com', 'Student Name', '08012345678', 'Done', 'Admitted', 'Paid', '', '87,500.00', 'July 7 (Paystack)'];
  const columns = api.paymentStatusResolveApplicationColumns_(headers);

  const record = api.paymentStatusRecordFromApplicationRow_(values, displayValues, columns);

  assert.deepEqual({ ...record }, {
    email: 'student@example.com',
    name: 'Student Name',
    phone: '08012345678',
    paymentStatus: 'Paid',
    amountPaid: 87500,
    paymentInfo: 'July 7 (Paystack)',
  });
});

test('throws a clear error when a required Application header is missing', () => {
  assert.throws(
    () => api.paymentStatusResolveApplicationColumns_(['Email', 'Name']),
    /missing required column.*Phone Number.*Payment Status.*Amount Paid.*Date paid/i
  );
});

test('creates one payment record with first payment details', () => {
  const sheet = new FakeSheet('Payment Status', [expectedHeaders]);
  const result = api.paymentStatusUpsertRecord_(sheet, {
    email: 'student@example.com',
    name: 'Student Name',
    phone: '08012345678',
    amountPaid: 87500,
    paymentInfo: 'July 7 (Paystack)',
  });

  assert.equal(result, 'created');
  assert.equal(sheet.values.length, 2);
  assert.equal(sheet.values[1][0], 'student@example.com');
  assert.equal(sheet.values[1][3], 175000);
  assert.equal(sheet.values[1][4], 87500);
  assert.equal(sheet.values[1][9], 'July 7 (Paystack)');
});

test('updates by normalized email without duplicating or clearing later installments', () => {
  const sheet = new FakeSheet('Payment Status', [
    expectedHeaders,
    ['student@example.com', 'Old Name', '1', 175000, 50000, 50000, 25000, '', '', 'Old info'],
  ]);

  const result = api.paymentStatusUpsertRecord_(sheet, {
    email: ' Student@Example.com ',
    name: 'Correct Name',
    phone: '2',
    amountPaid: 60000,
    paymentInfo: 'Corrected info',
  });

  assert.equal(result, 'updated');
  assert.equal(sheet.values.length, 2);
  assert.equal(sheet.values[1][1], 'Correct Name');
  assert.deepEqual(sheet.values[1].slice(4, 7), [60000, 50000, 25000]);
  assert.equal(sheet.values[1][9], 'Corrected info');
});

test('writes pending and payment type formulas for the payment row', () => {
  const sheet = new FakeSheet('Payment Status', [expectedHeaders, []]);

  api.paymentStatusApplyCalculationFormulas_(sheet, 2);

  assert.equal(sheet.formulas.H2, '=MAX(D2-SUM(E2:G2),0)');
  assert.equal(sheet.formulas.I2, '=IF(SUM(E2:G2)>=D2,"Full Payment","Partial Payment")');
});
