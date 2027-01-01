const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const projectRoot = path.join(
  __dirname,
  '..',
  'projects',
  'july-26-ap-certificate'
);
const sourcePath = path.join(projectRoot, 'Source', 'Code.js');

function loadPureApi() {
  const source = fs.existsSync(sourcePath)
    ? fs.readFileSync(sourcePath, 'utf8')
    : '';
  const context = vm.createContext({ console, Set });
  vm.runInContext(
    `${source}\n;this.__exports = ({
      july26NormalizeName_: typeof july26NormalizeName_ === 'undefined' ? undefined : july26NormalizeName_,
      july26NameKey_: typeof july26NameKey_ === 'undefined' ? undefined : july26NameKey_,
      july26BuildMatches_: typeof july26BuildMatches_ === 'undefined' ? undefined : july26BuildMatches_
    });`,
    context,
    { filename: sourcePath }
  );
  return context.__exports;
}

function loadRuntimeApi(globals) {
  const source = fs.readFileSync(sourcePath, 'utf8');
  const context = vm.createContext({ console, Set, ...globals });
  vm.runInContext(
    `${source}\n;this.__exports = ({
      july26Preview_: typeof july26Preview_ === 'undefined' ? undefined : july26Preview_,
      july26Apply_: typeof july26Apply_ === 'undefined' ? undefined : july26Apply_,
      july26PrepareCertificateMessage_: typeof july26PrepareCertificateMessage_ === 'undefined' ? undefined : july26PrepareCertificateMessage_,
      onOpen: typeof onOpen === 'undefined' ? undefined : onOpen,
      previewJuly26FeedbackPdfMatches: typeof previewJuly26FeedbackPdfMatches === 'undefined' ? undefined : previewJuly26FeedbackPdfMatches,
      applyJuly26FeedbackLinks: typeof applyJuly26FeedbackLinks === 'undefined' ? undefined : applyJuly26FeedbackLinks,
      july26BuildCertificateTestSheet_: typeof july26BuildCertificateTestSheet_ === 'undefined' ? undefined : july26BuildCertificateTestSheet_,
      buildJuly26CertificateTestSheet: typeof buildJuly26CertificateTestSheet === 'undefined' ? undefined : buildJuly26CertificateTestSheet
    });`,
    context,
    { filename: sourcePath }
  );
  return context.__exports;
}

function makeSheet(name, values) {
  return {
    name,
    values: values.map((row) => row.slice()),
    frozenRows: 0,
    autoResize: null,
    getName() {
      return this.name;
    },
    getLastRow() {
      return this.values.length;
    },
    getLastColumn() {
      return Math.max(1, ...this.values.map((row) => row.length));
    },
    getDataRange() {
      return this.getRange(1, 1, Math.max(this.values.length, 1), this.getLastColumn());
    },
    clearContents() {
      this.values = [];
      return this;
    },
    setFrozenRows(count) {
      this.frozenRows = count;
      return this;
    },
    autoResizeColumns(start, count) {
      this.autoResize = { start, count };
      return this;
    },
    getRange(row, column, numRows = 1, numColumns = 1) {
      const sheet = this;
      return {
        getDisplayValues() {
          return Array.from({ length: numRows }, (_, rowOffset) =>
            Array.from({ length: numColumns }, (_, columnOffset) =>
              String(sheet.values[row - 1 + rowOffset]?.[column - 1 + columnOffset] ?? '')
            )
          );
        },
        getDisplayValue() {
          return String(sheet.values[row - 1]?.[column - 1] ?? '');
        },
        setValues(newValues) {
          newValues.forEach((newRow, rowOffset) => {
            while (sheet.values.length < row + rowOffset) sheet.values.push([]);
            newRow.forEach((value, columnOffset) => {
              sheet.values[row - 1 + rowOffset][column - 1 + columnOffset] = value;
            });
          });
          return this;
        },
        setValue(value) {
          while (sheet.values.length < row) sheet.values.push([]);
          sheet.values[row - 1][column - 1] = value;
          return this;
        },
        setFontWeight() {
          return this;
        },
      };
    },
  };
}

function makeWorkbook(initialSheets) {
  const workbook = {
    sheets: new Map(),
    getSheetByName(name) {
      return this.sheets.get(name) || null;
    },
    insertSheet(name) {
      const sheet = makeSheet(name, []);
      this.sheets.set(name, sheet);
      return sheet;
    },
  };
  Object.entries(initialSheets).forEach(([name, values]) => {
    workbook.sheets.set(name, makeSheet(name, values));
  });
  return workbook;
}

function makeFolder(fileRecords) {
  return {
    getFiles() {
      let index = 0;
      return {
        hasNext() {
          return index < fileRecords.length;
        },
        next() {
          const record = fileRecords[index++];
          return {
            getId: () => record.id,
            getName: () => record.name,
            getUrl: () => record.url,
            getMimeType: () => record.mimeType,
          };
        },
      };
    },
  };
}

function makeJuly26Fixture() {
  const headers = [
    'S/N',
    'Email address',
    'Name',
    'Track',
    'Attendance Certificate',
    'Completion',
    'Proficiency',
    'Proficiency Certificate',
    'Feedback',
  ];
  const workbook = makeWorkbook({
    Finance: [
      headers,
      [1, 'abayomi@example.com', 'Abayomi Musiliu', 'School of Finance', '', '', '', '', ''],
      [2, 'preserved@example.com', 'Preserved Person', 'School of Finance', '', '', '', '', 'existing-url'],
    ],
    'Management Consulting': [
      headers,
      [1, 'ade@example.com', 'Ade Nurudeen', 'School of Management Consulting', '', '', '', '', ''],
      [2, 'missing@example.com', 'Missing Person', 'School of Management Consulting', '', '', '', '', ''],
    ],
  });
  const folder = makeFolder([
    {
      id: 'finance-pdf',
      name: 'Musiliu Abayomi - Feedback Report.pdf',
      url: 'https://drive.google.com/file/d/finance-pdf/view',
      mimeType: 'application/pdf',
    },
    {
      id: 'consulting-pdf',
      name: 'Nurudeen Ade.pdf',
      url: 'https://drive.google.com/file/d/consulting-pdf/view',
      mimeType: 'application/pdf',
    },
    {
      id: 'preserved-pdf',
      name: 'Preserved Person.pdf',
      url: 'https://drive.google.com/file/d/preserved-pdf/view',
      mimeType: 'application/pdf',
    },
    {
      id: 'orphan-pdf',
      name: 'Unlisted Graduate.pdf',
      url: 'https://drive.google.com/file/d/orphan-pdf/view',
      mimeType: 'application/pdf',
    },
  ]);
  return { workbook, folder };
}

function makePublicRuntime(workbook, folder) {
  const ui = {
    alerts: [],
    menus: [],
    alert(message) {
      this.alerts.push(message);
    },
    createMenu(name) {
      const menu = {
        name,
        items: [],
        addItem(label, handler) {
          this.items.push({ label, handler });
          return this;
        },
        addToUi() {
          ui.menus.push(this);
          return this;
        },
      };
      return menu;
    },
  };
  const lock = {
    waitMilliseconds: null,
    released: false,
    tryLock(milliseconds) {
      this.waitMilliseconds = milliseconds;
      return true;
    },
    releaseLock() {
      this.released = true;
    },
  };
  const api = loadRuntimeApi({
    SpreadsheetApp: {
      getUi: () => ui,
      openById: () => workbook,
    },
    DriveApp: {
      getFolderById: () => folder,
    },
    LockService: {
      getScriptLock: () => lock,
    },
  });
  return { api, ui, lock };
}

test('normalizes punctuation case extension boilerplate and name order', () => {
  const api = loadPureApi();

  assert.equal(
    api.july26NormalizeName_('ABAYOMI MUSILIU - Feedback Report.pdf'),
    'abayomi musiliu'
  );
  assert.equal(api.july26NameKey_('Musiliu, Abayomi'), 'abayomi musiliu');
  assert.equal(api.july26NameKey_('Adekóya Oyindamola'), 'adekoya oyindamola');
});

test('certificate message lists only earned PDFs and names the participant school', () => {
  const api = loadRuntimeApi({});
  const message = api.july26PrepareCertificateMessage_({
    name: 'Ada Example',
    track: 'School of Management Consulting',
    completion: 'YES',
    attendanceUrl: 'attendance-url',
    proficiency: 'NO',
    proficiencyUrl: 'must-not-appear',
    feedbackUrl: 'feedback-url',
  });

  assert.equal(message.eligible, true);
  assert.match(message.subject, /certificate/i);
  assert.match(message.body, /July 2026/);
  assert.match(message.body, /Analyst Program/);
  assert.match(message.body, /School of Management Consulting/);
  assert.deepEqual(
    Array.from(message.documents, (document) => document.label),
    ['Certificate of Attendance', 'Personalized Feedback Report']
  );
  assert.equal(message.documents.some((document) => document.url === 'must-not-appear'), false);
});

test('certificate eligibility supports proficiency, both, feedback-only, and empty rows', () => {
  const api = loadRuntimeApi({});
  const base = { name: 'Finance Person', track: 'School of Finance' };
  const cases = [
    {
      record: { ...base, completion: 'NO', proficiency: 'YES', proficiencyUrl: 'p', feedbackUrl: 'f' },
      labels: ['Certificate of Proficiency', 'Personalized Feedback Report'],
    },
    {
      record: { ...base, completion: 'YES', attendanceUrl: 'a', proficiency: 'YES', proficiencyUrl: 'p', feedbackUrl: 'f' },
      labels: ['Certificate of Attendance', 'Certificate of Proficiency', 'Personalized Feedback Report'],
    },
    {
      record: { ...base, completion: 'NO', proficiency: 'NO', feedbackUrl: 'f' },
      labels: ['Personalized Feedback Report'],
      feedbackOnly: true,
    },
  ];

  cases.forEach(({ record, labels, feedbackOnly }) => {
    const message = api.july26PrepareCertificateMessage_(record);
    assert.equal(message.eligible, true);
    assert.deepEqual(Array.from(message.documents, (document) => document.label), labels);
    if (feedbackOnly) assert.match(message.subject, /feedback/i);
  });
  assert.equal(api.july26PrepareCertificateMessage_({ ...base, completion: 'NO', proficiency: 'NO' }).eligible, false);
});

test('matches one PDF once and marks ambiguous or missing rows Not Sure', () => {
  const api = loadPureApi();
  const participants = [
    {
      tabName: 'Finance',
      rowNumber: 2,
      name: 'Abayomi Musiliu',
      email: 'a@example.com',
      existingFeedback: '',
    },
    {
      tabName: 'Finance',
      rowNumber: 3,
      name: 'Ada Obi',
      email: 'b@example.com',
      existingFeedback: '',
    },
    {
      tabName: 'Management Consulting',
      rowNumber: 2,
      name: 'Ada Obi',
      email: 'c@example.com',
      existingFeedback: '',
    },
    {
      tabName: 'Management Consulting',
      rowNumber: 3,
      name: 'No File Person',
      email: 'd@example.com',
      existingFeedback: '',
    },
  ];
  const files = [
    {
      id: '1',
      name: 'Musiliu Abayomi - Feedback.pdf',
      url: 'https://drive.google.com/file/d/1/view',
      mimeType: 'application/pdf',
    },
    {
      id: '2',
      name: 'Ada Obi.pdf',
      url: 'https://drive.google.com/file/d/2/view',
      mimeType: 'application/pdf',
    },
    {
      id: '3',
      name: 'notes.txt',
      url: 'https://drive.google.com/file/d/3/view',
      mimeType: 'text/plain',
    },
  ];

  const result = api.july26BuildMatches_(participants, files);

  assert.equal(result.assignments[0].value, 'https://drive.google.com/file/d/1/view');
  assert.equal(result.assignments[1].value, 'Not Sure');
  assert.equal(result.assignments[2].value, 'Not Sure');
  assert.equal(result.assignments[3].value, 'Not Sure');
  assert.deepEqual({ ...result.counts }, {
    matched: 1,
    notSure: 3,
    preserved: 0,
    unused: 1,
  });
  assert.deepEqual(
    result.unusedFiles.map((file) => file.id),
    ['2']
  );
});

test('preserves an existing Feedback value and does not consume its candidate PDF', () => {
  const api = loadPureApi();
  const result = api.july26BuildMatches_(
    [
      {
        tabName: 'Finance',
        rowNumber: 2,
        name: 'Existing Person',
        email: 'existing@example.com',
        existingFeedback: 'https://drive.google.com/file/d/existing/view',
      },
    ],
    [
      {
        id: 'new',
        name: 'Existing Person.pdf',
        url: 'https://drive.google.com/file/d/new/view',
        mimeType: 'application/pdf',
      },
    ]
  );

  assert.equal(result.assignments[0].shouldWrite, false);
  assert.equal(
    result.assignments[0].value,
    'https://drive.google.com/file/d/existing/view'
  );
  assert.equal(result.rows[0][6], 'Preserved');
  assert.deepEqual({ ...result.counts }, {
    matched: 0,
    notSure: 0,
    preserved: 1,
    unused: 1,
  });
});

test('ignores Candidate Review filename words when matching', () => {
  const api = loadPureApi();
  const result = api.july26BuildMatches_(
    [
      {
        tabName: 'Finance',
        rowNumber: 80,
        name: 'Victoria Tabugbo',
        email: 'victoria@example.com',
        existingFeedback: '',
      },
    ],
    [
      {
        id: 'victoria',
        name: 'Victoria Tabugbo - Candidate Review.pdf',
        url: 'https://drive.google.com/file/d/victoria/view',
        mimeType: 'application/pdf',
      },
    ]
  );

  assert.equal(
    result.assignments[0].value,
    'https://drive.google.com/file/d/victoria/view'
  );
});

test('matches a unique filename that safely omits a middle name', () => {
  const api = loadPureApi();
  const result = api.july26BuildMatches_(
    [
      {
        tabName: 'Finance',
        rowNumber: 76,
        name: 'Tochi Marvieachin Madueke',
        email: 'tochi@example.com',
        existingFeedback: '',
      },
      {
        tabName: 'Management Consulting',
        rowNumber: 11,
        name: 'Sobande Olajesu Elizabeth',
        email: 'sobande@example.com',
        existingFeedback: '',
      },
    ],
    [
      {
        id: 'tochi',
        name: 'Tochi Madueke - Candidate Review.pdf',
        url: 'https://drive.google.com/file/d/tochi/view',
        mimeType: 'application/pdf',
      },
      {
        id: 'sobande',
        name: 'Sobande Olajesu - Candidate Review.pdf',
        url: 'https://drive.google.com/file/d/sobande/view',
        mimeType: 'application/pdf',
      },
    ]
  );

  assert.equal(result.assignments[0].value, 'https://drive.google.com/file/d/tochi/view');
  assert.equal(
    result.assignments[1].value,
    'https://drive.google.com/file/d/sobande/view'
  );
});

test('matches a unique small spelling difference in a two-part name', () => {
  const api = loadPureApi();
  const result = api.july26BuildMatches_(
    [
      {
        tabName: 'Finance',
        rowNumber: 78,
        name: 'Udochukwu Jideonwo',
        email: 'udo@example.com',
        existingFeedback: '',
      },
    ],
    [
      {
        id: 'udo',
        name: 'Udochukwu Jidenowo - Candidate Review.pdf',
        url: 'https://drive.google.com/file/d/udo/view',
        mimeType: 'application/pdf',
      },
    ]
  );

  assert.equal(result.assignments[0].value, 'https://drive.google.com/file/d/udo/view');
});

test('keeps close competing fuzzy names Not Sure instead of forcing a match', () => {
  const api = loadPureApi();
  const result = api.july26BuildMatches_(
    [
      {
        tabName: 'Finance',
        rowNumber: 2,
        name: 'Adeola Balogun',
        email: 'adeola@example.com',
        existingFeedback: '',
      },
      {
        tabName: 'Finance',
        rowNumber: 3,
        name: 'Adetola Balogun',
        email: 'adetola@example.com',
        existingFeedback: '',
      },
    ],
    [
      {
        id: 'ambiguous',
        name: 'Adeola Adetola Balogun - Candidate Review.pdf',
        url: 'https://drive.google.com/file/d/ambiguous/view',
        mimeType: 'application/pdf',
      },
    ]
  );

  assert.equal(result.assignments[0].value, 'Not Sure');
  assert.equal(result.assignments[1].value, 'Not Sure');
  assert.deepEqual(result.unusedFiles.map((file) => file.id), ['ambiguous']);
});

test('builds a track-aware certificate test sheet with only controlled recipients', () => {
  const api = loadRuntimeApi({});
  const headers = [
    'S/N',
    'Email address',
    'Name',
    'Track',
    'Attendance Certificate',
    'Completion',
    'Proficiency',
    'Proficiency Certificate',
    'Feedback',
  ];
  const workbook = makeWorkbook({
    Finance: [
      headers,
      [1, 'proficiency@example.com', 'Finance Proficiency Person', 'School of Finance', 'attendance-unused', 'NO', 'YES', 'proficiency-url', 'feedback-2-url'],
      [2, 'both@example.com', 'Finance Both Person', 'School of Finance', 'attendance-both-url', 'YES', 'YES', 'proficiency-both-url', 'feedback-3-url'],
      [4, 'missing@example.com', 'Missing Feedback', '', 'attendance-missing-url', 'YES', 'YES', 'proficiency-missing-url', ''],
    ],
    'Management Consulting': [
      headers,
      [1, 'attendance@example.com', 'Management Attendance Person', 'School of Management Consulting', 'attendance-url', 'YES', 'NO', 'proficiency-unused', 'feedback-1-url'],
    ],
  });

  const result = api.july26BuildCertificateTestSheet_(workbook);

  assert.deepEqual({ ...result.counts }, {
    attendanceOnly: 1,
    proficiencyOnly: 1,
    both: 1,
    total: 3,
  });
  assert.deepEqual(workbook.getSheetByName('Certificate Send Test').values, [
    [
      'Email address',
      'Name',
      'Track',
      'Completion',
      'Certificate of Attendance',
      'Proficiency',
      'Certificate of Proficiency',
      'Feedback',
      'Test Scenario',
      'Certificate Email Status',
      'Certificate Email Sent At',
    ],
    [
      'victoriaobiokwu1@gmail.com',
      'Management Attendance Person',
      'School of Management Consulting',
      'YES',
      'attendance-url',
      'NO',
      '',
      'feedback-1-url',
      'Certificate of Attendance + Feedback',
      '',
      '',
    ],
    [
      'mmesomakelvin@gmail.com',
      'Finance Proficiency Person',
      'School of Finance',
      'NO',
      '',
      'YES',
      'proficiency-url',
      'feedback-2-url',
      'Certificate of Proficiency + Feedback',
      '',
      '',
    ],
    [
      'ogehuzezi@gmail.com',
      'Finance Both Person',
      'School of Finance',
      'YES',
      'attendance-both-url',
      'YES',
      'proficiency-both-url',
      'feedback-3-url',
      'Both certificates + Feedback',
      '',
      '',
    ],
  ]);
  assert.equal(
    workbook.getSheetByName('Certificate Send Test').values.flat().includes('attendance@example.com'),
    false
  );
});

test('builds the certificate test sheet from matched PDFs when Finance Feedback is blank', () => {
  const api = loadRuntimeApi({});
  const headers = [
    'S/N',
    'Email address',
    'Name',
    'Track',
    'Attendance Certificate',
    'Completion',
    'Proficiency',
    'Proficiency Certificate',
    'Feedback',
  ];
  const workbook = makeWorkbook({
    Finance: [
      headers,
      [1, 'source-two@example.com', 'Proficiency Person', 'School of Finance', 'attendance-unused', 'NO', 'YES', 'proficiency-url', ''],
      [2, 'source-three@example.com', 'Both Person', 'School of Finance', 'attendance-both-url', 'YES', 'YES', 'proficiency-both-url', ''],
    ],
    'Management Consulting': [
      headers,
      [1, 'source-one@example.com', 'Attendance Person', 'School of Management Consulting', 'attendance-url', 'YES', 'NO', '', ''],
    ],
  });
  const folder = makeFolder([
    {
      id: 'feedback-one',
      name: 'Attendance Person - Candidate Review.pdf',
      url: 'feedback-1-url',
      mimeType: 'application/pdf',
    },
    {
      id: 'feedback-two',
      name: 'Proficiency Person - Candidate Review.pdf',
      url: 'feedback-2-url',
      mimeType: 'application/pdf',
    },
    {
      id: 'feedback-three',
      name: 'Both Person - Candidate Review.pdf',
      url: 'feedback-3-url',
      mimeType: 'application/pdf',
    },
  ]);

  const result = api.july26BuildCertificateTestSheet_(workbook, folder);

  assert.deepEqual({ ...result.counts }, {
    attendanceOnly: 1,
    proficiencyOnly: 1,
    both: 1,
    total: 3,
  });
  assert.deepEqual(
    workbook.getSheetByName('Certificate Send Test').values.slice(1),
    [
      [
        'victoriaobiokwu1@gmail.com',
        'Attendance Person',
        'School of Management Consulting',
        'YES',
        'attendance-url',
        'NO',
        '',
        'feedback-1-url',
        'Certificate of Attendance + Feedback',
        '',
        '',
      ],
      [
        'mmesomakelvin@gmail.com',
        'Proficiency Person',
        'School of Finance',
        'NO',
        '',
        'YES',
        'proficiency-url',
        'feedback-2-url',
        'Certificate of Proficiency + Feedback',
        '',
        '',
      ],
      [
        'ogehuzezi@gmail.com',
        'Both Person',
        'School of Finance',
        'YES',
        'attendance-both-url',
        'YES',
        'proficiency-both-url',
        'feedback-3-url',
        'Both certificates + Feedback',
        '',
        '',
      ],
    ]
  );
});

test('preview rebuilds the review sheet without changing participant Feedback cells', () => {
  const api = loadRuntimeApi({});
  const fixture = makeJuly26Fixture();

  const result = api.july26Preview_(fixture.workbook, fixture.folder);

  assert.equal(fixture.workbook.getSheetByName('Finance').values[1][8], '');
  assert.equal(
    fixture.workbook.getSheetByName('Management Consulting').values[1][8],
    ''
  );
  assert.equal(
    fixture.workbook.getSheetByName('Feedback PDF Match Review').values[0][0],
    'Participant Tab'
  );
  assert.equal(result.counts.matched, 2);
  assert.equal(result.counts.notSure, 1);
  assert.equal(result.counts.preserved, 1);
});

test('preview records the filename and URL of every PDF including unused files', () => {
  const api = loadRuntimeApi({});
  const fixture = makeJuly26Fixture();

  api.july26Preview_(fixture.workbook, fixture.folder);

  const reviewRows = fixture.workbook.getSheetByName('Feedback PDF Match Review').values;
  const pdfUrls = reviewRows
    .slice(1)
    .map((row) => row[5])
    .filter(Boolean);
  assert.deepEqual(pdfUrls.sort(), [
    'https://drive.google.com/file/d/consulting-pdf/view',
    'https://drive.google.com/file/d/finance-pdf/view',
    'https://drive.google.com/file/d/orphan-pdf/view',
    'https://drive.google.com/file/d/preserved-pdf/view',
  ]);
  assert.ok(
    reviewRows.some(
      (row) =>
        row[4] === 'Unlisted Graduate.pdf' &&
        row[6] === 'Not Sure' &&
        /unique participant match/i.test(row[7])
    )
  );
});

test('apply writes only blank Feedback cells and preserves existing values', () => {
  const api = loadRuntimeApi({});
  const fixture = makeJuly26Fixture();

  const result = api.july26Apply_(fixture.workbook, fixture.folder);

  assert.equal(
    fixture.workbook.getSheetByName('Finance').values[1][8],
    'https://drive.google.com/file/d/finance-pdf/view'
  );
  assert.equal(
    fixture.workbook.getSheetByName('Finance').values[2][8],
    'existing-url'
  );
  assert.equal(
    fixture.workbook.getSheetByName('Management Consulting').values[2][8],
    'Not Sure'
  );
  assert.equal(result.counts.preserved, 1);
});

test('apply preserves the review sheet and writes a user-confirmed Manual Match', () => {
  const api = loadRuntimeApi({});
  const fixture = makeJuly26Fixture();
  api.july26Preview_(fixture.workbook, fixture.folder);
  const review = fixture.workbook.getSheetByName('Feedback PDF Match Review');
  const manualRow = review.values.find(
    (row) => row[0] === 'Management Consulting' && row[1] === 3
  );
  manualRow[4] = 'Missing Person - Candidate Review.pdf';
  manualRow[5] = 'https://drive.google.com/file/d/manual/view';
  manualRow[6] = 'Manual Match';
  manualRow[7] = 'Confirmed by reviewer';

  api.july26Apply_(fixture.workbook, fixture.folder);

  assert.equal(
    fixture.workbook.getSheetByName('Management Consulting').values[2][8],
    'https://drive.google.com/file/d/manual/view'
  );
  const preservedManualRow = fixture.workbook
    .getSheetByName('Feedback PDF Match Review')
    .values.find((row) => row[0] === 'Management Consulting' && row[1] === 3);
  assert.equal(preservedManualRow[6], 'Manual Match');
  assert.equal(
    preservedManualRow[5],
    'https://drive.google.com/file/d/manual/view'
  );
});

test('missing required Feedback header stops before creating a review sheet', () => {
  const api = loadRuntimeApi({});
  const fixture = makeJuly26Fixture();
  fixture.workbook.getSheetByName('Finance').values[0][8] = 'Comments';

  assert.throws(
    () => api.july26Preview_(fixture.workbook, fixture.folder),
    /exactly one "Feedback" header/i
  );
  assert.equal(fixture.workbook.getSheetByName('Feedback PDF Match Review'), null);
});

test('menu exposes preview and apply controls and public preview releases its lock', () => {
  const fixture = makeJuly26Fixture();
  const runtime = makePublicRuntime(fixture.workbook, fixture.folder);

  runtime.api.onOpen();
  runtime.api.previewJuly26FeedbackPdfMatches();

  assert.equal(runtime.ui.menus[0].name, 'July 26 Certificates');
  assert.deepEqual(runtime.ui.menus[0].items, [
    {
      label: 'Preview Feedback PDF Matches',
      handler: 'previewJuly26FeedbackPdfMatches',
    },
    {
      label: 'Apply Confirmed Feedback Links',
      handler: 'applyJuly26FeedbackLinks',
    },
    {
      label: 'Build Certificate Send Test Sheet',
      handler: 'buildJuly26CertificateTestSheet',
    },
    {
      label: 'Send Certificate Test Emails',
      handler: 'sendJuly26CertificateTestEmails',
    },
    {
      label: 'Approve Test and Enable Live Sending',
      handler: 'approveJuly26CertificateLiveSending',
    },
    {
      label: 'Send Live Certificate Emails',
      handler: 'sendJuly26CertificateLiveEmails',
    },
  ]);
  assert.equal(runtime.lock.waitMilliseconds, 30000);
  assert.equal(runtime.lock.released, true);
  assert.match(runtime.ui.alerts[0], /Matched: 2/);
});

test('local July 26 clasp configuration targets Source', (t) => {
  const configPath = path.join(projectRoot, '.clasp.json');
  if (!fs.existsSync(configPath)) return t.skip('Local clasp configuration absent');
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  assert.match(config.scriptId, /^[\w-]+$/);
  assert.equal(config.rootDir, 'Source');
});

test('manifest uses Africa Lagos and requests only the scopes the workflow needs', () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(projectRoot, 'Source', 'appsscript.json'), 'utf8')
  );

  assert.equal(manifest.timeZone, 'Africa/Lagos');
  assert.equal(manifest.runtimeVersion, 'V8');
  assert.deepEqual(Array.from(manifest.oauthScopes).sort(), [
    'https://www.googleapis.com/auth/drive.readonly',
    'https://www.googleapis.com/auth/script.container.ui',
    'https://www.googleapis.com/auth/script.send_mail',
    'https://www.googleapis.com/auth/spreadsheets',
  ]);
  assert.doesNotMatch(JSON.stringify(manifest), /gmail|mail\.google/i);
  assert.doesNotMatch(
    fs.readFileSync(sourcePath, 'utf8'),
    /ScriptApp\.newTrigger|timeBased/
  );
});
