# July 26 Feedback PDF Matching Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and deploy a non-emailing Apps Script that safely matches feedback PDFs from one Drive folder to participants in two spreadsheet tabs and writes reviewed URLs into blank `Feedback` cells.

**Architecture:** Keep this automation in its own clasp project directory. Separate pure name/file matching from Apps Script adapters so the matching policy can be tested with Node. Provide a preview action that rebuilds an audit sheet and an apply action that recomputes current data, preserves existing Feedback values, and writes only safe results.

**Tech Stack:** Google Apps Script V8, DriveApp, SpreadsheetApp, LockService, dependency-free Node test runner, clasp, Git.

**Spec:** `docs/superpowers/specs/2026-09-10-july-26-feedback-pdf-matching-design.md`

## Global Constraints

- Spreadsheet ID: `1QWSECQeRX3UriDMVue51XBbs4I_nIcU4olnheEReXug`.
- Drive folder ID: `1zVhqM7vpqu5upmbhunnRWtCcc3AnFPua`.
- Apps Script ID: `16vf2drSsi3semwAvZE5pPqvnDOfX3mV8yozWdq6iqoHjp8QFJdMXMip6`.
- Participant tabs are exactly `Finance` and `Management Consulting`.
- Required headers are `Name` and `Feedback`; `Email address` is included in the review output.
- Existing nonblank Feedback cells must never be overwritten.
- Preview must not change either participant tab.
- Ambiguous, weak, duplicated, or missing matches must resolve to `Not Sure`.
- Only PDF MIME types are eligible.
- Each PDF and each participant may be assigned at most once.
- Applying matches must preserve the review sheet, accept reviewer-confirmed `Manual Match` rows with exactly one PDF URL, and ignore surplus PDF-only rows.
- This phase must not reference GmailApp, MailApp, or any email-sending API.
- `Candidate Review` filename boilerplate, unique missing-middle-name cases and small spelling/transposition differences must be handled by cautious fuzzy matching; close competing matches remain `Not Sure`.
- The non-sending test sheet must be built from real `Finance` rows, use `Completion` and `Proficiency` YES/NO as the scenario authority, and cover attendance-only, proficiency-only and both-certificate cases when qualifying rows exist. Every selected row must have either existing or freshly matched Feedback, without requiring the Finance Feedback column to be populated first. It must replace only the email with the controlled recipients `victoriaobiokwu1@gmail.com`, `mmesomakelvin@gmail.com`, and `ogehuzezi@gmail.com`, respectively.

---

### Task 1: Pure PDF-to-participant matching engine

**Files:**
- Create: `projects/july-26-ap-certificate/Source/Code.js`
- Create: `tests/july-26-feedback-matching.test.js`

**Interfaces:**
- Consumes: participant records `{ tabName, rowNumber, name, email, existingFeedback }` and file records `{ id, name, url, mimeType }`.
- Produces: `july26NormalizeName_(value): string`, `july26BuildMatches_(participants, files): { rows, assignments, counts, unusedFiles }`.

- [ ] **Step 1: Write failing normalization and matching tests**

```javascript
test('normalizes punctuation case extension boilerplate and name order', () => {
  assert.equal(api.july26NormalizeName_('ABAYOMI MUSILIU - Feedback Report.pdf'), 'abayomi musiliu');
  assert.equal(api.july26NameKey_('Musiliu, Abayomi'), 'abayomi musiliu');
});

test('matches one PDF once and marks ambiguous or missing rows Not Sure', () => {
  const participants = [
    { tabName: 'Finance', rowNumber: 2, name: 'Abayomi Musiliu', email: 'a@example.com', existingFeedback: '' },
    { tabName: 'Finance', rowNumber: 3, name: 'Ada Obi', email: 'b@example.com', existingFeedback: '' },
    { tabName: 'Management Consulting', rowNumber: 2, name: 'Ada Obi', email: 'c@example.com', existingFeedback: '' },
    { tabName: 'Management Consulting', rowNumber: 3, name: 'No File Person', email: 'd@example.com', existingFeedback: '' },
  ];
  const files = [
    { id: '1', name: 'Musiliu Abayomi - Feedback.pdf', url: 'https://drive.google.com/file/d/1/view', mimeType: 'application/pdf' },
    { id: '2', name: 'Ada Obi.pdf', url: 'https://drive.google.com/file/d/2/view', mimeType: 'application/pdf' },
    { id: '3', name: 'notes.txt', url: 'https://drive.google.com/file/d/3/view', mimeType: 'text/plain' },
  ];
  const result = api.july26BuildMatches_(participants, files);
  assert.equal(result.assignments[0].value, 'https://drive.google.com/file/d/1/view');
  assert.equal(result.assignments[1].value, 'Not Sure');
  assert.equal(result.assignments[2].value, 'Not Sure');
  assert.equal(result.assignments[3].value, 'Not Sure');
  assert.deepEqual({ ...result.counts }, { matched: 1, notSure: 3, preserved: 0, unused: 1 });
});
```

- [ ] **Step 2: Run the focused test and confirm it fails**

Run: `node --test tests/july-26-feedback-matching.test.js`

Expected: FAIL because the source file or exported matching functions do not exist.

- [ ] **Step 3: Implement deterministic normalization and matching**

```javascript
var JULY26_PDF_MIME = 'application/pdf';
var JULY26_BOILERPLATE_WORDS = new Set([
  'certificate', 'feedback', 'report', 'assessment', 'analyst', 'program',
  'july', '2026', '26', 'school', 'finance', 'management', 'consulting'
]);

function july26NormalizeName_(value) {
  return String(value == null ? '' : value)
    .replace(/\.pdf$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(function (token) { return token && !JULY26_BOILERPLATE_WORDS.has(token); })
    .join(' ');
}

function july26NameKey_(value) {
  return july26NormalizeName_(value).split(' ').filter(Boolean).sort().join(' ');
}

function july26BuildMatches_(participants, files) {
  var pdfs = (files || []).filter(function (file) {
    return file.mimeType === JULY26_PDF_MIME;
  });
  var participantGroups = july26GroupByKey_(participants, function (item) {
    return july26NameKey_(item.name);
  });
  var fileGroups = july26GroupByKey_(pdfs, function (item) {
    return july26NameKey_(item.name);
  });
  var usedFileIds = new Set();
  var counts = { matched: 0, notSure: 0, preserved: 0, unused: 0 };
  var rows = [];
  var assignments = [];

  (participants || []).forEach(function (participant) {
    var key = july26NameKey_(participant.name);
    var candidates = fileGroups[key] || [];
    var sameNameParticipants = participantGroups[key] || [];
    var preserved = String(participant.existingFeedback || '').trim();
    var matched = key && candidates.length === 1 && sameNameParticipants.length === 1;
    var value = preserved || (matched ? candidates[0].url : 'Not Sure');
    var status = preserved ? 'Preserved' : matched ? 'Matched' : 'Not Sure';
    var reason = preserved
      ? 'Existing Feedback value preserved'
      : matched
        ? 'Unique normalized name match'
        : july26MatchReason_(key, sameNameParticipants.length, candidates.length);

    if (preserved) counts.preserved++;
    else if (matched) {
      counts.matched++;
      usedFileIds.add(candidates[0].id);
    } else counts.notSure++;

    assignments.push({
      tabName: participant.tabName,
      rowNumber: participant.rowNumber,
      value: value,
      shouldWrite: !preserved
    });
    rows.push([
      participant.tabName, participant.rowNumber, participant.name,
      participant.email, matched ? candidates[0].name : '',
      matched ? candidates[0].url : '', status, reason
    ]);
  });

  var unusedFiles = pdfs.filter(function (file) { return !usedFileIds.has(file.id); });
  counts.unused = unusedFiles.length;
  return { rows: rows, assignments: assignments, counts: counts, unusedFiles: unusedFiles };
}
```

- [ ] **Step 4: Run the focused test and confirm it passes**

Run: `node --test tests/july-26-feedback-matching.test.js`

Expected: PASS for normalization, one-to-one matching, ambiguity, missing files, non-PDF exclusion and counts.

- [ ] **Step 5: Commit the matching engine**

```powershell
git add projects/july-26-ap-certificate/Source/Code.js tests/july-26-feedback-matching.test.js
git commit -m "Add July 26 feedback PDF matcher"
```

---

### Task 2: Spreadsheet, Drive, preview, and apply adapters

**Files:**
- Modify: `projects/july-26-ap-certificate/Source/Code.js`
- Modify: `tests/july-26-feedback-matching.test.js`

**Interfaces:**
- Consumes: `july26BuildMatches_` from Task 1; Apps Script `SpreadsheetApp`, `DriveApp`, `LockService`.
- Produces: `july26ReadParticipants_(spreadsheet)`, `july26ReadPdfFiles_(folder)`, `july26WriteReview_(spreadsheet, result)`, `july26ApplyAssignments_(spreadsheet, result)`, `previewJuly26FeedbackPdfMatches()`, `applyJuly26FeedbackLinks()`, and `onOpen()`.

- [ ] **Step 1: Write failing adapter tests**

```javascript
test('preview rebuilds the review sheet without changing participant Feedback cells', () => {
  const fixture = makeJuly26Fixture();
  const result = api.july26Preview_(fixture.workbook, fixture.folder);
  assert.equal(fixture.workbook.getSheetByName('Finance').values[1][8], '');
  assert.equal(fixture.workbook.getSheetByName('Management Consulting').values[1][8], '');
  assert.equal(fixture.workbook.getSheetByName('Feedback PDF Match Review').values[0][0], 'Participant Tab');
  assert.equal(result.counts.matched, 2);
});

test('apply writes only blank Feedback cells and preserves existing values', () => {
  const fixture = makeJuly26Fixture();
  fixture.workbook.getSheetByName('Finance').values[2][8] = 'existing-url';
  const result = api.july26Apply_(fixture.workbook, fixture.folder);
  assert.match(fixture.workbook.getSheetByName('Finance').values[1][8], /^https:\/\/drive\.google\.com/);
  assert.equal(fixture.workbook.getSheetByName('Finance').values[2][8], 'existing-url');
  assert.equal(result.counts.preserved, 1);
});

test('menu exposes preview and apply only and source contains no mail API', () => {
  const fixture = makeJuly26Fixture();
  const runtime = loadPublicApi(fixture.workbook, fixture.folder);
  runtime.api.onOpen();
  assert.deepEqual(runtime.ui.menus[0].items, [
    { label: 'Preview Feedback PDF Matches', handler: 'previewJuly26FeedbackPdfMatches' },
    { label: 'Apply Confirmed Feedback Links', handler: 'applyJuly26FeedbackLinks' },
  ]);
  assert.doesNotMatch(fs.readFileSync(sourcePath, 'utf8'), /GmailApp|MailApp|sendEmail/);
});
```

- [ ] **Step 2: Run the focused test and confirm the new tests fail**

Run: `node --test tests/july-26-feedback-matching.test.js`

Expected: FAIL because the Apps Script adapters and public controls are absent.

- [ ] **Step 3: Implement validation, Drive inventory, preview, apply, locking, and summaries**

```javascript
var JULY26_SPREADSHEET_ID = '1QWSECQeRX3UriDMVue51XBbs4I_nIcU4olnheEReXug';
var JULY26_FOLDER_ID = '1zVhqM7vpqu5upmbhunnRWtCcc3AnFPua';
var JULY26_PARTICIPANT_TABS = ['Finance', 'Management Consulting'];
var JULY26_REVIEW_SHEET = 'Feedback PDF Match Review';
var JULY26_REVIEW_HEADERS = [
  'Participant Tab', 'Participant Row', 'Participant Name', 'Email',
  'PDF File Name', 'PDF URL', 'Match Status', 'Match Reason'
];

function july26HeaderIndex_(headers, expected) {
  var normalizedExpected = String(expected).trim().toLowerCase();
  var matches = [];
  headers.forEach(function (header, index) {
    if (String(header).trim().toLowerCase() === normalizedExpected) matches.push(index);
  });
  if (matches.length !== 1) {
    throw new Error('Expected exactly one "' + expected + '" header.');
  }
  return matches[0];
}

function july26ReadParticipants_(spreadsheet) {
  var participants = [];
  JULY26_PARTICIPANT_TABS.forEach(function (tabName) {
    var sheet = spreadsheet.getSheetByName(tabName);
    if (!sheet) throw new Error('Required tab not found: ' + tabName);
    var values = sheet.getDataRange().getDisplayValues();
    if (!values.length) throw new Error('Required header row is missing in ' + tabName + '.');
    var nameIndex = july26HeaderIndex_(values[0], 'Name');
    var emailIndex = july26HeaderIndex_(values[0], 'Email address');
    var feedbackIndex = july26HeaderIndex_(values[0], 'Feedback');
    values.slice(1).forEach(function (row, index) {
      if (!String(row[nameIndex] || '').trim()) return;
      participants.push({
        tabName: tabName,
        rowNumber: index + 2,
        name: row[nameIndex],
        email: row[emailIndex],
        existingFeedback: row[feedbackIndex],
        feedbackColumn: feedbackIndex + 1
      });
    });
  });
  return participants;
}

function july26ReadPdfFiles_(folder) {
  var files = [];
  var iterator = folder.getFiles();
  while (iterator.hasNext()) {
    var file = iterator.next();
    files.push({ id: file.getId(), name: file.getName(), url: file.getUrl(), mimeType: file.getMimeType() });
  }
  if (!files.some(function (file) { return file.mimeType === JULY26_PDF_MIME; })) {
    throw new Error('No PDF files were found in the configured Drive folder.');
  }
  return files;
}

function july26WriteReview_(spreadsheet, result) {
  var sheet = spreadsheet.getSheetByName(JULY26_REVIEW_SHEET) || spreadsheet.insertSheet(JULY26_REVIEW_SHEET);
  sheet.clearContents();
  sheet.getRange(1, 1, 1, JULY26_REVIEW_HEADERS.length).setValues([JULY26_REVIEW_HEADERS]).setFontWeight('bold');
  if (result.rows.length) sheet.getRange(2, 1, result.rows.length, JULY26_REVIEW_HEADERS.length).setValues(result.rows);
  sheet.setFrozenRows(1);
  sheet.autoResizeColumns(1, JULY26_REVIEW_HEADERS.length);
}

function july26ApplyAssignments_(spreadsheet, result) {
  result.assignments.forEach(function (assignment) {
    if (!assignment.shouldWrite) return;
    var sheet = spreadsheet.getSheetByName(assignment.tabName);
    var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];
    var feedbackColumn = july26HeaderIndex_(headers, 'Feedback') + 1;
    var cell = sheet.getRange(assignment.rowNumber, feedbackColumn);
    if (!String(cell.getDisplayValue() || '').trim()) cell.setValue(assignment.value);
  });
}
```

Public functions will obtain the configured spreadsheet and folder, acquire the script lock for 30 seconds, call the pure/adaptor helpers, display exact summary counts, and release the lock in `finally`. `onOpen()` will add exactly the two approved menu actions. The review writer will append every unused PDF as a `Not Sure` row so its filename and Drive URL remain visible for manual reconciliation.

- [ ] **Step 4: Run the focused and full test suites**

Run: `node --test tests/july-26-feedback-matching.test.js`

Expected: PASS.

Run: `node --test tests/*.test.js`

Expected: all existing and new tests PASS.

- [ ] **Step 5: Commit the Apps Script workflow**

```powershell
git add projects/july-26-ap-certificate/Source/Code.js tests/july-26-feedback-matching.test.js
git commit -m "Add July 26 feedback review workflow"
```

---

### Task 3: Isolated Apps Script configuration and operator documentation

**Files:**
- Create: `projects/july-26-ap-certificate/.clasp.json`
- Create: `projects/july-26-ap-certificate/Source/appsscript.json`
- Modify: `README.md`
- Modify: `tests/july-26-feedback-matching.test.js`

**Interfaces:**
- Consumes: public functions from Task 2.
- Produces: a clasp target limited to the July 26 source directory and a runbook for preview/apply verification.

- [ ] **Step 1: Write failing configuration tests**

```javascript
test('clasp configuration targets only the July 26 Apps Script project', () => {
  const config = JSON.parse(fs.readFileSync(path.join(projectRoot, '.clasp.json'), 'utf8'));
  assert.equal(config.scriptId, '16vf2drSsi3semwAvZE5pPqvnDOfX3mV8yozWdq6iqoHjp8QFJdMXMip6');
  assert.equal(config.rootDir, 'Source');
});

test('manifest uses Africa Lagos and requests no Gmail scopes', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(projectRoot, 'Source', 'appsscript.json'), 'utf8'));
  assert.equal(manifest.timeZone, 'Africa/Lagos');
  assert.doesNotMatch(JSON.stringify(manifest), /gmail|mail\.google/i);
});
```

- [ ] **Step 2: Run the focused test and confirm configuration tests fail**

Run: `node --test tests/july-26-feedback-matching.test.js`

Expected: FAIL because `.clasp.json` and `appsscript.json` are absent.

- [ ] **Step 3: Add isolated clasp and manifest files**

`projects/july-26-ap-certificate/.clasp.json`:

```json
{
  "scriptId": "16vf2drSsi3semwAvZE5pPqvnDOfX3mV8yozWdq6iqoHjp8QFJdMXMip6",
  "rootDir": "Source"
}
```

`projects/july-26-ap-certificate/Source/appsscript.json`:

```json
{
  "timeZone": "Africa/Lagos",
  "dependencies": {},
  "exceptionLogging": "STACKDRIVER",
  "runtimeVersion": "V8"
}
```

- [ ] **Step 4: Document deployment and safe operation**

Add a README section containing:

- the spreadsheet, Drive folder, script ID, and local project path;
- `cd projects/july-26-ap-certificate`, `clasp.cmd status`, and `clasp.cmd push`;
- the preview-first workflow;
- the meaning of `Matched`, `Preserved`, and `Not Sure`;
- confirmation that no email is sent;
- rerun and rollback guidance for Feedback cells.

- [ ] **Step 5: Run the focused and full test suites**

Run: `node --test tests/july-26-feedback-matching.test.js`

Expected: PASS.

Run: `node --test tests/*.test.js`

Expected: all tests PASS.

- [ ] **Step 6: Commit configuration and documentation**

```powershell
git add projects/july-26-ap-certificate/.clasp.json projects/july-26-ap-certificate/Source/appsscript.json README.md tests/july-26-feedback-matching.test.js
git commit -m "Document July 26 feedback PDF automation"
```

---

### Task 4: Deployment verification and GitHub delivery

**Files:**
- Modify only when verification exposes a defect: `projects/july-26-ap-certificate/Source/Code.js`, `projects/july-26-ap-certificate/Source/appsscript.json`, `README.md`, or `tests/july-26-feedback-matching.test.js`

**Interfaces:**
- Consumes: completed local project from Tasks 1–3.
- Produces: verified Apps Script deployment and pushed Git branch.

- [ ] **Step 1: Run syntax and complete regression verification**

Run: `node --check projects/july-26-ap-certificate/Source/Code.js`

Expected: exit code 0 with no syntax error.

Run: `node --test tests/*.test.js`

Expected: every test PASS with zero failures.

- [ ] **Step 2: Verify the clasp target before pushing**

Run from `projects/july-26-ap-certificate`: `clasp.cmd status`

Expected: only `Source/Code.js` and `Source/appsscript.json` are listed for script ID `16vf2drSsi3semwAvZE5pPqvnDOfX3mV8yozWdq6iqoHjp8QFJdMXMip6`.

- [ ] **Step 3: Push the isolated Apps Script project**

Run from `projects/july-26-ap-certificate`: `clasp.cmd push`

Expected: two files are pushed successfully to the supplied Apps Script project.

- [ ] **Step 4: Push the feature branch to GitHub**

Run: `git status --short --branch`

Expected: clean branch `agent/july-26-feedback-matching`.

Run: `git push -u origin agent/july-26-feedback-matching`

Expected: GitHub accepts the branch and reports it is tracking the matching remote branch.

- [ ] **Step 5: Perform the manual spreadsheet smoke test**

1. Reload `JULY 26 AP CERTIFICATE LIST`.
2. Confirm **July 26 Certificates** appears.
3. Run **Preview Feedback PDF Matches** and approve Drive/Sheets permissions.
4. Inspect `Feedback PDF Match Review` and verify `Not Sure` rows manually.
5. Run **Apply Confirmed Feedback Links** only after the review looks correct.
6. Confirm existing Feedback entries remain unchanged and no email was sent.

The manual smoke test is performed by the spreadsheet owner because Apps Script authorization dialogs and the private Drive folder execute under that Google account.
