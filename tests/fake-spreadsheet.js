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

  getSheet() { return this.sheet; }
  getRow() { return this.row; }
  getColumn() { return this.column; }
  getNumRows() { return this.numRows; }
  getNumColumns() { return this.numColumns; }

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

  clearContent() {
    for (let rowOffset = 0; rowOffset < this.numRows; rowOffset++) {
      for (let columnOffset = 0; columnOffset < this.numColumns; columnOffset++) {
        const row = this.row + rowOffset;
        const column = this.column + columnOffset;
        delete this.sheet.formulas[`${columnLetter(column)}${row}`];
        this.sheet.writeCell_(row, column, '');
      }
    }
    return this;
  }

  setFormula(formula) {
    const key = `${columnLetter(this.column)}${this.row}`;
    this.sheet.formulas[key] = formula;
    this.sheet.writeCell_(this.row, this.column, formula);
    return this;
  }

  setDataValidation(rule) {
    for (let rowOffset = 0; rowOffset < this.numRows; rowOffset++) {
      for (let columnOffset = 0; columnOffset < this.numColumns; columnOffset++) {
        const row = this.row + rowOffset;
        const column = this.column + columnOffset;
        this.sheet.validationRules[`${columnLetter(column)}${row}`] = rule;
      }
    }
    return this;
  }

  setFontWeight() { return this; }
  setFontColor() { return this; }
  setBackground() { return this; }
  setNumberFormat() { return this; }
  setVerticalAlignment() { return this; }
  setWrap() { return this; }
  setFontFamily() { return this; }
  setFontSize() { return this; }
}

class FakeSheet {
  constructor(name, values = []) {
    this.name = name;
    this.values = values.map((row) => row.slice());
    this.formulas = {};
    this.validationRules = {};
    this.frozenRows = 0;
    this.maxColumns = Math.max(10, ...this.values.map((row) => row.length), 0);
    this.parent = null;
  }

  getName() { return this.name; }
  getParent() { return this.parent; }
  getMaxColumns() { return this.maxColumns; }
  getMaxRows() { return Math.max(this.values.length, 1000); }
  insertColumnsAfter(_afterPosition, howMany) { this.maxColumns += howMany; }
  setFrozenRows(count) { this.frozenRows = count; }
  setColumnWidth() {}
  clear() {
    this.values = [];
    this.formulas = {};
    return this;
  }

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
  constructor(sheets = [], name = 'Test Workbook') {
    this.sheets = new Map();
    this.toasts = [];
    this.name = name;
    sheets.forEach((sheet) => this.addSheet_(sheet));
  }

  addSheet_(sheet) {
    sheet.parent = this;
    this.sheets.set(sheet.getName(), sheet);
    return sheet;
  }

  getSheetByName(name) { return this.sheets.get(name) || null; }
  getName() { return this.name; }

  insertSheet(name) {
    return this.addSheet_(new FakeSheet(name));
  }

  toast(message, title, timeoutSeconds) {
    this.toasts.push({ message, title, timeoutSeconds });
  }
}

module.exports = { FakeRange, FakeSheet, FakeWorkbook };
