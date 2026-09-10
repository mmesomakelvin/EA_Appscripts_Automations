# July 2026 Certificate Email Test Design

## Purpose

Add a gated certificate-delivery workflow to the July 26 AP Certificate Apps Script project. It will first send personalized July 2026 Global Analyst Program emails from `Certificate Send Test`, attach the eligible certificate PDFs and Feedback PDF, and record a durable delivery result. Only after all controlled test rows are successfully sent and the operator explicitly enables live delivery may a separate command send to participant addresses in `Finance` and `Management Consulting`.

## Source workbook and Apps Script project

- Spreadsheet: `JULY 26 AP CERTIFICATE LIST`
- Spreadsheet ID: `1QWSECQeRX3UriDMVue51XBbs4I_nIcU4olnheEReXug`
- Apps Script ID: `16vf2drSsi3semwAvZE5pPqvnDOfX3mV8yozWdq6iqoHjp8QFJdMXMip6`
- Test tab: `Certificate Send Test`
- Participant tabs: `Finance` and `Management Consulting`
- Program: EduBridge Academy Global Analyst Program
- Cohort: July 2026

## Test audience and scenarios

`Build Certificate Send Test Sheet` will rebuild three controlled rows from real qualifying participant records while replacing only the recipient email:

| Controlled recipient | Required scenario | Required track coverage |
| --- | --- | --- |
| `victoriaobiokwu1@gmail.com` | Certificate of Attendance plus Feedback | School of Management Consulting |
| `mmesomakelvin@gmail.com` | Certificate of Proficiency plus Feedback | School of Finance |
| `ogehuzezi@gmail.com` | Certificate of Attendance, Certificate of Proficiency, and Feedback | Either available track; prefer School of Finance |

The selected participant name and document URLs remain real so the test exercises Drive access and attachment assembly. No participant's real email address is copied to the test tab.

## Test-sheet schema

The test tab will contain these columns in order:

1. `Email address`
2. `Name`
3. `Track`
4. `Completion`
5. `Certificate of Attendance`
6. `Proficiency`
7. `Certificate of Proficiency`
8. `Feedback`
9. `Test Scenario`
10. `Certificate Email Status`
11. `Certificate Email Sent At`

Rebuilding the test tab intentionally clears its previous test-delivery status. It does not change either participant tab.

## Eligibility and attachment rules

The YES/NO decision columns are authoritative:

- The participant-sheet `Attendance Certificate` URL column supplies the document called **Certificate of Attendance** in the test sheet and email.
- The participant-sheet `Proficiency Certificate` URL column supplies the document called **Certificate of Proficiency** in the test sheet and email.
- `Completion = YES`: attach the Certificate of Attendance URL from the same row. A missing Certificate of Attendance URL makes that test row invalid and it is not sent.
- `Completion = NO`: do not attach a Certificate of Attendance, even if a URL is accidentally present.
- `Proficiency = YES`: attach the Certificate of Proficiency URL from the same row. A missing Certificate of Proficiency URL makes that test row invalid and it is not sent.
- `Proficiency = NO`: do not attach a Certificate of Proficiency, even if a URL is accidentally present.
- Values other than an explicit case-insensitive `YES` are not treated as certificate eligibility.
- A nonblank Feedback URL other than `Not Sure` is attached to every eligible test message.
- A Feedback-only row is eligible when it has no earned certificate but has a valid Feedback URL.
- A row with no eligible certificate and no valid Feedback URL is skipped.

Every attachment URL must contain a readable Google Drive file ID. The script loads the file with `DriveApp`, converts it to a PDF blob when needed, and uses a clear attachment filename. A missing, malformed, inaccessible, or non-PDF document stops that row before `MailApp` is called and records a failure.

## Track-specific email content

The email will use the participant's exact `Track` value and normalize the two supported labels for display:

- Finance rows: `School of Finance`
- Management Consulting rows: `School of Management Consulting`

Certificate-recipient subject:

`Your July 2026 Global Analyst Program Certificate(s) and Feedback`

Feedback-only subject:

`Your July 2026 Global Analyst Program Feedback`

The plain-text and HTML versions will:

1. greet the participant by name;
2. congratulate them on the July 2026 cohort of the EduBridge Academy Global Analyst Program;
3. state their school explicitly;
4. list only the documents actually attached:
   - Certificate of Attendance;
   - Certificate of Proficiency;
   - Personalized Feedback Report;
5. explain that the documents are attached to the message;
6. invite the recipient to reply if any detail is incorrect; and
7. close as the EduBridge Academy Team.

A recipient receiving both certificates will see both certificate names. A recipient receiving only one certificate will see only that certificate. A Feedback-only recipient will receive a feedback-focused variation that does not claim they earned a certificate.

## Test-send control

The `July 26 Certificates` menu will add `Send Certificate Test Emails`.

When selected, the command will:

1. acquire a document/script lock;
2. validate the complete test-sheet schema before changing any row;
3. verify every nonblank recipient is one of the three approved test addresses;
4. show a confirmation dialog stating the number of eligible unsent test rows;
5. stop with no changes if the user cancels;
6. check remaining MailApp quota;
7. process each eligible unsent row independently; and
8. show a final summary of sent, skipped, and failed rows.

The command must never read a recipient address from `Finance` or `Management Consulting` during sending.

## Test approval and live-send gate

The menu will also contain:

- `Approve Test and Enable Live Sending`
- `Send Live Certificate Emails`

The approval command will refuse to enable live sending unless the test tab contains exactly the three approved test recipients and all three rows show `SENT`. It will require the operator to type the exact phrase `SEND JULY 2026 CERTIFICATES`. On success it stores the live-enabled state in Script Properties.

The live command remains blocked until that property exists. It reads real recipient addresses only from `Finance` and `Management Consulting`, validates all required headers, and appends `Certificate Email Status` and `Certificate Email Sent At` headers when they are absent. Before each batch it displays the count of eligible unsent participant rows and requires a YES confirmation. There is no scheduled trigger.

Live eligibility uses the same Completion, Proficiency, Feedback, attachment, and track-specific message rules as the test sender. A participant with Feedback but no earned certificate receives a Feedback-only message. A participant with no eligible certificate and no Feedback is skipped. A participant with a YES certificate decision but missing Feedback fails validation and is not sent.

## Delivery state and duplicate prevention

Before each MailApp call:

- write `SENDING` to `Certificate Email Status`;
- clear `Certificate Email Sent At`;
- call `SpreadsheetApp.flush()`.

After a successful call:

- write `SENT` to `Certificate Email Status`;
- write the current Africa/Lagos timestamp to `Certificate Email Sent At`.

After a failed call:

- write `FAILED: <concise error>` to `Certificate Email Status`;
- leave `Certificate Email Sent At` blank.

Rows whose status begins with `SENDING`, `SENT`, or `FAILED` are not sent automatically again. This prevents duplicate delivery when the result is uncertain or requires review. Rebuilding the test sheet is the deliberate way to reset the controlled test. A live row may be retried only after an operator reviews the issue and deliberately clears its status.

## Error handling and safety

- Invalid or unapproved test email: fail that row before sending.
- Live sending before successful test approval: block the entire live run.
- Invalid participant email in a live row: fail that row before Drive or Mail services are called.
- Missing required certificate for a YES decision: fail that row before sending.
- Missing all attachments: skip the row.
- Missing Feedback on a row with an eligible certificate: fail that row before sending, because every test email must include the Feedback PDF.
- Invalid Drive URL, inaccessible file, or attachment conversion failure: fail that row before sending.
- Insufficient MailApp quota: stop before starting additional rows and report the remaining rows as skipped.
- MailApp exception: record `FAILED` and continue to the next row.
- Existing nonblank statuses on participant tabs are outside scope and remain untouched.

## Verification

Automated tests will prove:

- the test builder selects the three approved scenarios and covers both tracks;
- real participant emails never appear in the test output;
- Completion and Proficiency YES/NO values govern attachments;
- the message identifies July 2026, Global Analyst Program, and the correct school;
- one-certificate, two-certificate, and Feedback-only content is accurate;
- only approved test recipients can be sent;
- a row with no eligible certificate and no Feedback is skipped;
- attachments are loaded as PDFs;
- SENDING is persisted before MailApp;
- SENT and the timestamp are written after success;
- FAILED is durable after an exception;
- repeated execution does not resend protected rows;
- cancellation sends nothing and changes nothing; and
- the existing Feedback matching workflow remains functional.
- live sending remains blocked before all three test rows are SENT;
- the exact approval phrase enables live sending;
- the live sender reads both participant tabs and never substitutes test addresses;
- live status columns are added without disturbing existing columns; and
- repeated live runs do not resend protected rows.

Manual verification will:

1. rebuild `Certificate Send Test`;
2. inspect all three controlled rows and their track/scenario assignments;
3. run `Send Certificate Test Emails` and confirm the dialog;
4. receive and open all three controlled messages;
5. verify the school wording and exact attachment combination in each message;
6. verify `SENT` and the timestamp on each successful row; and
7. run the command again to confirm zero duplicate messages;
8. run `Approve Test and Enable Live Sending` and type the exact phrase;
9. inspect the eligible live-send count and cancel the first live confirmation to prove cancellation is safe; and
10. after the operator is satisfied, run `Send Live Certificate Emails`, confirm, and verify both participant tabs record results.

## Out of scope

- Adding an automatic or scheduled certificate-email trigger.
- Retrying `SENDING` or `FAILED` rows automatically.
- Changing certificate eligibility decisions in Finance or Management Consulting.
- Modifying certificate or Feedback PDF contents.
