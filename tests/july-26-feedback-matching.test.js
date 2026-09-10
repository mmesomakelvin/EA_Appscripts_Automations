const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const projectRoot = path.join(
  __dirname,
  '..',
  'projects',
  'july-26-feedback-certificates'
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

test('normalizes punctuation case extension boilerplate and name order', () => {
  const api = loadPureApi();

  assert.equal(
    api.july26NormalizeName_('ABAYOMI MUSILIU - Feedback Report.pdf'),
    'abayomi musiliu'
  );
  assert.equal(api.july26NameKey_('Musiliu, Abayomi'), 'abayomi musiliu');
  assert.equal(api.july26NameKey_('Adekóya Oyindamola'), 'adekoya oyindamola');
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

