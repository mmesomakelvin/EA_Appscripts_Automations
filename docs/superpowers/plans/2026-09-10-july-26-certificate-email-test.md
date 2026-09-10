# July 2026 Certificate Email Test Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a gated July 2026 Global Analyst certificate email workflow that proves delivery with three controlled recipients before enabling safe, auditable live sending to Finance and Management Consulting participants.

**Architecture:** Extend the isolated July 26 Apps Script project in `Source/Code.js`. The test builder will select real rows across Finance and Management Consulting but replace their addresses with three allowlisted test recipients. Shared pure helpers will determine eligibility and compose track-aware email content; test and live senders will reuse one guarded row-delivery function. Script Properties will keep live sending locked until the three controlled tests are SENT and the operator types the approval phrase.

**Tech Stack:** Google Apps Script V8 JavaScript, SpreadsheetApp, DriveApp, MailApp, LockService, Utilities, Node.js `node:test`, Node `vm`, clasp, Git/GitHub.

**Spec:** `docs/superpowers/specs/2026-09-10-july-26-certificate-email-test-design.md`

## Global Constraints

- Test mode sends only to `victoriaobiokwu1@gmail.com`, `mmesomakelvin@gmail.com`, and `ogehuzezi@gmail.com` from `Certificate Send Test`.
- `Completion = YES` is the sole authority for attaching the Certificate of Attendance; `NO` or any other value means do not attach it.
- `Proficiency = YES` is the sole authority for attaching the Certificate of Proficiency; `NO` or any other value means do not attach it.
- The source `Attendance Certificate` and `Proficiency Certificate` URL columns provide the documents displayed as `Certificate of Attendance` and `Certificate of Proficiency` in the test workflow.
- Every sent test email must include a valid Feedback PDF.
- Rows with no eligible certificate and no Feedback are skipped.
- The email must state July 2026, Global Analyst Program, and the row's school.
- Write SENDING before MailApp; write SENT plus timestamp after success; write FAILED after a send or attachment error.
- SENDING, SENT, and FAILED rows are protected from automatic duplicate delivery.
- Live sending remains blocked until all three controlled tests are SENT and the operator types `SEND JULY 2026 CERTIFICATES`.
- Live mode reads real recipients only from Finance and Management Consulting and adds status/timestamp columns without changing existing data.
- No scheduled trigger is allowed.

---

### Task 1: Build three track-aware controlled test rows

**Files:**
- Modify: `projects/july-26-ap-certificate/Source/Code.js`
- Modify: `tests/july-26-feedback-matching.test.js`

**Interfaces:**
- Consumes: `july26PrepareResult_(spreadsheet, folder)` and participant sheets with `Email address`, `Name`, `Track`, `Completion`, certificate URL, `Proficiency`, proficiency URL, and `Feedback` headers.
- Produces: `july26BuildCertificateTestSheet_(spreadsheet, folder)` with the eleven-column test schema and `{ counts }` result.

- [ ] **Step 1: Write failing builder tests**

Add literal fixtures proving the rebuilt tab has these scenarios and recipients:

```js
[
  [
    'victoriaobiokwu1@gmail.com',
    'Management Attendance Person',
    'School of Management Consulting',
    'YES',
    'attendance-url',
    'NO',
    '',
    'feedback-management-url',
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
    'feedback-finance-proficiency-url',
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
    'feedback-finance-both-url',
    'Both certificates + Feedback',
    '',
    '',
  ],
]
```

Also assert that a certificate URL paired with a `NO` flag is omitted and that no real participant email appears in the test output.

- [ ] **Step 2: Run the focused test and verify RED**

Run: `node --test tests/july-26-feedback-matching.test.js`

Expected: FAIL because the builder currently reads Finance only and emits the old six-column schema.

- [ ] **Step 3: Implement the multi-tab test builder**

Replace the test headers with:

```js
var JULY26_TEST_HEADERS = [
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
  'Certificate Email Sent At'
];
```

Read both participant tabs into normalized candidate records. Select the first valid Management Consulting `YES/NO` attendance-only row for Victoria, the first valid Finance `NO/YES` proficiency-only row for Mmesoma, and the first valid Finance `YES/YES` row for Oge. Copy only URLs allowed by the YES flags. Use an existing Feedback value or a safe fresh match from `july26PrepareResult_`; do not copy source email addresses.

- [ ] **Step 4: Run the focused test and verify GREEN**

Run: `node --test tests/july-26-feedback-matching.test.js`

Expected: PASS for all matching and builder tests.

- [ ] **Step 5: Commit Task 1**

```powershell
git add projects/july-26-ap-certificate/Source/Code.js tests/july-26-feedback-matching.test.js
git commit -m "Build track-aware certificate email test rows"
```

---

### Task 2: Compose exact certificate and Feedback messages

**Files:**
- Modify: `projects/july-26-ap-certificate/Source/Code.js`
- Modify: `tests/july-26-feedback-matching.test.js`

**Interfaces:**
- Consumes: a normalized test-row object with `name`, `track`, `completion`, `attendanceUrl`, `proficiency`, `proficiencyUrl`, and `feedbackUrl`.
- Produces: `july26PrepareCertificateMessage_(record)` returning `{ eligible, skipReason, subject, body, htmlBody, documents }`.

- [ ] **Step 1: Write failing content and eligibility tests**

Add table-driven tests for literal combinations:

```js
[
  { completion: 'YES', proficiency: 'NO', expected: ['Certificate of Attendance', 'Personalized Feedback Report'] },
  { completion: 'NO', proficiency: 'YES', expected: ['Certificate of Proficiency', 'Personalized Feedback Report'] },
  { completion: 'YES', proficiency: 'YES', expected: ['Certificate of Attendance', 'Certificate of Proficiency', 'Personalized Feedback Report'] },
  { completion: 'NO', proficiency: 'NO', feedbackUrl: 'feedback-url', expected: ['Personalized Feedback Report'] },
]
```

Assert Finance and Management Consulting messages state the correct school. Assert the certificate subject is used when at least one certificate is earned, the Feedback-only subject is used otherwise, a NO certificate URL is not included, and a fully empty row returns `eligible: false`.

- [ ] **Step 2: Run the content tests and verify RED**

Run: `node --test tests/july-26-feedback-matching.test.js --test-name-pattern="certificate message|certificate eligibility"`

Expected: FAIL because `july26PrepareCertificateMessage_` does not exist.

- [ ] **Step 3: Implement pure eligibility and content helpers**

Add `july26IsYes_`, `july26EscapeHtml_`, `july26DisplayTrack_`, and `july26PrepareCertificateMessage_`. Build document descriptors such as:

```js
{
  label: 'Certificate of Proficiency',
  url: record.proficiencyUrl,
  attachmentName: record.name + ' - Certificate of Proficiency.pdf'
}
```

Generate concise plain text and HTML that greet the participant, identify the July 2026 EduBridge Academy Global Analyst Program, state the school, list exactly the prepared documents, invite corrections by reply, and close as EduBridge Academy Team. Do not call DriveApp or MailApp from the pure composer.

- [ ] **Step 4: Run the focused tests and verify GREEN**

Run: `node --test tests/july-26-feedback-matching.test.js`

Expected: PASS.

- [ ] **Step 5: Commit Task 2**

```powershell
git add projects/july-26-ap-certificate/Source/Code.js tests/july-26-feedback-matching.test.js
git commit -m "Compose July certificate delivery emails"
```

---

### Task 3: Send allowlisted test emails with durable state

**Files:**
- Modify: `projects/july-26-ap-certificate/Source/Code.js`
- Modify: `projects/july-26-ap-certificate/Source/appsscript.json`
- Modify: `tests/july-26-feedback-matching.test.js`

**Interfaces:**
- Consumes: the eleven-column `Certificate Send Test` schema and `july26PrepareCertificateMessage_(record)`.
- Produces: `sendJuly26CertificateTestEmails()` menu handler and `july26SendCertificateTestEmails_(spreadsheet, services)` returning `{ sent, skipped, failed }`.

- [ ] **Step 1: Write failing safety, attachment, state, and menu tests**

Use complete SpreadsheetApp, DriveApp, MailApp, Utilities, and UI fakes. Assert:

```js
assert.deepEqual(mailCalls.map((call) => call.to), [
  'victoriaobiokwu1@gmail.com',
  'mmesomakelvin@gmail.com',
  'ogehuzezi@gmail.com',
]);
assert.equal(mailCalls[0].attachments.length, 2);
assert.equal(mailCalls[1].attachments.length, 2);
assert.equal(mailCalls[2].attachments.length, 3);
```

At MailApp call time, assert the row status is `SENDING`. After success assert status `SENT` and timestamp `2026-09-10 12:00:00`. Assert an unapproved recipient fails before DriveApp or MailApp, fully empty rows are skipped, malformed/inaccessible/non-PDF URLs fail, quota exhaustion stops further sends, FAILED and SENT rows do not resend, cancellation changes nothing, and the menu exposes `Send Certificate Test Emails`.

Add a Feedback-only row and assert it sends exactly one attachment with the Feedback-only subject and no certificate claim.

- [ ] **Step 2: Run sender tests and verify RED**

Run: `node --test tests/july-26-feedback-matching.test.js --test-name-pattern="certificate test email|certificate menu"`

Expected: FAIL because the sender and menu item do not exist.

- [ ] **Step 3: Implement Drive attachment loading**

Add `july26ExtractDriveFileId_(url)` supporting `/d/<id>/...` and `?id=<id>`. Add `july26LoadPdfAttachment_(document, driveApp)` that calls `getFileById`, requires MIME type `application/pdf`, obtains the blob, and assigns `document.attachmentName`.

- [ ] **Step 4: Implement the guarded batch sender**

Resolve all headers before sending. Enforce the literal allowlist. Require a valid Feedback document on every eligible row. Ask for YES/NO confirmation before any status write. Preserve a quota reserve of one recipient. For each sendable row:

```js
statusCell.setValue('SENDING');
sentAtCell.clearContent();
SpreadsheetApp.flush();
MailApp.sendEmail({
  to: record.email,
  subject: message.subject,
  body: message.body,
  htmlBody: message.htmlBody,
  name: 'EduBridge Academy',
  attachments: attachments
});
statusCell.setValue('SENT');
sentAtCell.setValue(july26FormatTimestamp_(new Date()));
```

Catch attachment or MailApp errors per row and write `FAILED: <message>`. Treat status prefixes SENDING/SENT/FAILED as protected. Return literal sent/skipped/failed counts.

- [ ] **Step 5: Add the public menu handler and OAuth scopes**

Add `Send Certificate Test Emails` to `onOpen`. The public handler acquires the script lock, opens the configured spreadsheet, invokes the sender, displays its summary, and releases the lock in `finally`.

Set explicit scopes in `Source/appsscript.json`:

```json
"oauthScopes": [
  "https://www.googleapis.com/auth/spreadsheets",
  "https://www.googleapis.com/auth/drive.readonly",
  "https://www.googleapis.com/auth/script.send_mail"
]
```

- [ ] **Step 6: Run focused tests and verify GREEN**

Run: `node --test tests/july-26-feedback-matching.test.js`

Expected: PASS with no real email calls.

- [ ] **Step 7: Commit Task 3**

```powershell
git add projects/july-26-ap-certificate/Source/Code.js projects/july-26-ap-certificate/Source/appsscript.json tests/july-26-feedback-matching.test.js
git commit -m "Send controlled July certificate test emails"
```

---

### Task 4: Gate and send live participant emails

**Files:**
- Modify: `projects/july-26-ap-certificate/Source/Code.js`
- Modify: `tests/july-26-feedback-matching.test.js`

**Interfaces:**
- Consumes: the shared message/attachment sender from Task 3, `PropertiesService.getScriptProperties()`, and the two participant tabs.
- Produces: `approveJuly26CertificateLiveSending()`, `sendJuly26CertificateLiveEmails()`, and `july26SendLiveCertificateEmails_(spreadsheet, services)`.

- [ ] **Step 1: Write failing approval-gate tests**

Assert approval fails when any controlled test row is missing or not SENT. Assert a successful approval requires the exact phrase `SEND JULY 2026 CERTIFICATES` and stores `JULY26_CERTIFICATE_LIVE_ENABLED = true`. Cancellation and incorrect text must write no property and send no email.

- [ ] **Step 2: Write failing live-send tests**

Create Finance and Management Consulting fixtures containing:

```js
[
  ['finance@example.com', 'Finance Both', 'School of Finance', 'YES', 'attendance-url', 'YES', 'proficiency-url', 'feedback-url'],
  ['feedback@example.com', 'Feedback Only', 'School of Finance', 'NO', 'unused-attendance-url', 'NO', 'unused-proficiency-url', 'feedback-only-url'],
  ['empty@example.com', 'Empty Row', 'School of Finance', 'NO', '', 'NO', '', ''],
]
```

Assert live sending is blocked when the property is absent. With the property present and confirmation accepted, assert the live recipient is the source email, the YES/YES row sends three attachments, the NO/NO Feedback-only row sends one, the empty row is skipped, and equivalent Management Consulting content names that school. Assert status headers are appended once, SENDING precedes MailApp, SENT/timestamp follow success, FAILED is durable, protected rows do not resend, quota exhaustion stops the batch, and cancellation sends nothing.

- [ ] **Step 3: Run the live tests and verify RED**

Run: `node --test tests/july-26-feedback-matching.test.js --test-name-pattern="live certificate|enable live"`

Expected: FAIL because the approval and live handlers do not exist.

- [ ] **Step 4: Implement approval state**

Add constants:

```js
var JULY26_LIVE_PROPERTY = 'JULY26_CERTIFICATE_LIVE_ENABLED';
var JULY26_LIVE_CONFIRMATION = 'SEND JULY 2026 CERTIFICATES';
```

`approveJuly26CertificateLiveSending()` validates that the test sheet contains each allowlisted address exactly once and each status equals SENT. It prompts for the exact confirmation phrase and sets the script property only on an exact normalized match.

- [ ] **Step 5: Implement live schema and delivery**

Add `july26EnsureLiveStatusColumns_(sheet)` that locates or appends `Certificate Email Status` and `Certificate Email Sent At` without moving existing columns. Read every participant row using exact headers:

```js
{
  email: row[emailIndex],
  name: row[nameIndex],
  track: row[trackIndex],
  completion: row[completionIndex],
  attendanceUrl: row[attendanceIndex],
  proficiency: row[proficiencyIndex],
  proficiencyUrl: row[proficiencyUrlIndex],
  feedbackUrl: row[feedbackIndex]
}
```

Block the run unless the live property is true. Count eligible unprotected rows across both tabs and request YES confirmation. Reuse the Task 3 guarded row sender with real source emails, preserve quota, and return `{ sent, skipped, failed }`.

- [ ] **Step 6: Add live menu controls**

Add these items after the test-send item:

```js
.addItem('Approve Test and Enable Live Sending', 'approveJuly26CertificateLiveSending')
.addItem('Send Live Certificate Emails', 'sendJuly26CertificateLiveEmails')
```

The public live handler acquires and releases the script lock and reports sent/skipped/failed counts.

- [ ] **Step 7: Run the focused tests and verify GREEN**

Run: `node --test tests/july-26-feedback-matching.test.js`

Expected: PASS with all MailApp calls captured by fakes.

- [ ] **Step 8: Commit Task 4**

```powershell
git add projects/july-26-ap-certificate/Source/Code.js tests/july-26-feedback-matching.test.js
git commit -m "Gate live July certificate email delivery"
```

---

### Task 5: Document, deploy, and verify the gated workflow

**Files:**
- Modify: `README.md`
- Modify only if verification reveals a defect: `projects/july-26-ap-certificate/Source/Code.js`, `projects/july-26-ap-certificate/Source/appsscript.json`, `tests/july-26-feedback-matching.test.js`

**Interfaces:**
- Consumes: completed test builder and sender.
- Produces: documented test-to-live operator workflow, deployed Apps Script source, and pushed Git branch.

- [ ] **Step 1: Document the exact operator workflow**

Document this sequence:

1. apply reviewed Feedback matches;
2. build `Certificate Send Test`;
3. verify the three allowlisted addresses, schools, YES/NO decisions, and document links;
4. select `Send Certificate Test Emails` and confirm;
5. inspect the three inboxes and attachment combinations;
6. verify SENT and timestamps; and
7. rerun to prove duplicates are blocked;
8. approve the successful test with the exact phrase;
9. inspect and cancel the first live confirmation safely; and
10. run the live sender only after final operator approval.

State prominently that live sending is gated by successful controlled tests, an exact approval phrase, a confirmation prompt, and duplicate-send statuses. State that no automatic trigger exists.

- [ ] **Step 2: Run final verification**

Run:

```powershell
node --test tests/july-26-feedback-matching.test.js
node --check projects/july-26-ap-certificate/Source/Code.js
git diff --check
```

Expected: all focused tests PASS, syntax exits 0, and diff check exits 0.

- [ ] **Step 3: Commit documentation**

```powershell
git add README.md
git commit -m "Document July certificate email testing"
```

- [ ] **Step 4: Verify clasp scope and push**

Run from `projects/july-26-ap-certificate`:

```powershell
clasp.cmd status
clasp.cmd push --force
```

Expected tracked files: `Source/Code.js` and `Source/appsscript.json`; push reports exactly two files.

- [ ] **Step 5: Push Git and perform the controlled test before live approval**

Run `git push`, reload the spreadsheet, rebuild the test sheet, inspect the three controlled rows, and invoke `Send Certificate Test Emails`. Confirm the first execution sends only the three controlled messages and the second execution sends zero. Only after inspecting the received emails should the operator approve and run the separately confirmed live sender.
