# July 26 Analyst Feedback PDF Matching Design

## Purpose

Create a separate Google Apps Script automation for the **JULY 26 AP CERTIFICATE LIST** spreadsheet. The first phase will inventory PDF feedback files from the supplied Google Drive folder, match each file to one participant, and write the PDF URL into the participant's `Feedback` column for review.

This phase will not send email.

## Google resources

- Spreadsheet ID: `1QWSECQeRX3UriDMVue51XBbs4I_nIcU4olnheEReXug`
- Spreadsheet title: `JULY 26 AP CERTIFICATE LIST`
- Certificate folder ID: `1zVhqM7vpqu5upmbhunnRWtCcc3AnFPua`
- Apps Script ID: `16vf2drSsi3semwAvZE5pPqvnDOfX3mV8yozWdq6iqoHjp8QFJdMXMip6`
- Participant tabs: `Finance` and `Management Consulting`

The project will live in `projects/july-26-ap-certificate` with its own source directory and `.clasp.json` configuration so that clasp pushes only this certificate automation to the supplied Apps Script project.

## Spreadsheet structure

Both participant tabs use the same relevant columns:

| Column | Heading | Use |
| --- | --- | --- |
| B | Email address | Reserved for a later sending phase |
| C | Name | Participant identity used for matching |
| I | Feedback | Destination for the matched PDF URL or `Not Sure` |

The automation will locate these columns by normalized header text instead of relying only on fixed positions. This prevents a harmless column move from silently writing into the wrong column.

## User controls

The spreadsheet will receive a **July 26 Certificates** custom menu when it opens.

The first phase will contain:

1. **Preview Feedback PDF Matches**
   - Read PDFs from the configured Drive folder.
   - Compare filenames with participant names across both tabs.
   - Create or refresh a review tab without changing either participant tab.

2. **Apply Confirmed Feedback Links**
   - Apply the current review tab without rebuilding it, preserving reviewer edits.
   - Write automatic `Matched` rows and reviewer-confirmed `Manual Match` rows to the `Feedback` column.
   - Ignore surplus PDF-only rows that have no participant tab and row.
   - Mark unresolved participant rows as `Not Sure` when their existing Feedback cell is blank.
   - Preserve every existing nonblank Feedback value.

3. **Build Certificate Send Test Sheet**
   - Rebuild a non-sending `Certificate Send Test` tab from real `Finance` rows.
   - Use the `Completion` and `Proficiency` YES/NO columns to select up to one attendance-only participant, one proficiency-only participant, and one participant with both certificates.
   - Include only participants whose existing or freshly matched Feedback value is present and is not `Not Sure`; building the test sheet must not require the Finance Feedback column to be populated first.
   - Keep each selected participant's name, certificate URLs and Feedback URL, but substitute the recipient emails as follows: attendance-only → `victoriaobiokwu1@gmail.com`; proficiency-only → `mmesomakelvin@gmail.com`; both certificates → `ogehuzezi@gmail.com`.

No function in this phase will call Gmail or send messages.

## Matching strategy

### Normalization

Participant names and PDF filenames will be normalized by:

- removing the `.pdf` extension;
- converting to lowercase;
- replacing punctuation, underscores and repeated whitespace with single spaces;
- removing configurable certificate/report boilerplate words;
- comparing meaningful name tokens without depending on name order.

### Match levels

1. **Exact normalized match**: all meaningful participant-name tokens and filename-name tokens agree.
2. **Safe reordered match**: the same meaningful tokens appear in a different order.
3. **Safe fuzzy match**: a strong unique two-way match where a filename omits a middle name or contains a small spelling/transposition difference. Boilerplate such as `Candidate Review` is ignored.
4. **Not Sure**: ambiguous, duplicated or weak matches; close competing candidates; more than one plausible participant; more than one plausible PDF; or no suitable PDF.

The script will not use aggressive fuzzy matching to force a result. A false `Not Sure` is safer than assigning another participant's confidential feedback PDF.

### Cross-tab matching

All participants from `Finance` and `Management Consulting` will be considered together. If the same normalized name appears more than once across either tab, the affected rows will be `Not Sure` unless one unique file-to-row match can be established safely.

## Review tab

The script will create or refresh a tab named `Feedback PDF Match Review` with one row per participant and these columns:

| Column | Meaning |
| --- | --- |
| Participant Tab | `Finance` or `Management Consulting` |
| Participant Row | Source row number |
| Participant Name | Name from column C |
| Email | Email from column B |
| PDF File Name | Candidate Drive filename, when available |
| PDF URL | Candidate Drive URL, when available |
| Match Status | `Matched` or `Not Sure` |
| Match Reason | Short explanation of the decision |

The preview is an audit trail. It lets the user inspect every proposed assignment before applying links.

## Write safety

- Existing nonblank `Feedback` cells will never be overwritten.
- The script will validate both tab names and required headers before any write.
- A script lock will prevent simultaneous runs from this standalone Apps Script project.
- The script will prepare the complete result before modifying the review tab or participant tabs.
- Only files with PDF MIME type will be considered.
- Each PDF can be assigned to at most one participant.
- Each participant can receive at most one PDF URL.
- Files that match nobody will appear in the review tab with their filenames and URLs, and in the execution summary as unused PDFs.
- A result dialog will show matched, uncertain, preserved, missing and unused counts.

## Error handling

The script will stop with a clear message when:

- the spreadsheet cannot be opened;
- the Drive folder cannot be accessed;
- either participant tab is missing;
- a required `Name` or `Feedback` header is missing or duplicated;
- no PDF files are found; or
- another matching run currently holds the script lock.

No partial participant-link write will occur after a validation failure.

## Testing

Automated tests will cover:

- punctuation, capitalization, spacing and name-order normalization;
- exact and safe reordered matches;
- ambiguous participant names and duplicate PDFs;
- unmatched participants and unused PDFs;
- exclusion of non-PDF files;
- preservation of existing Feedback values;
- correct routing to both participant tabs;
- header validation and error messages;
- review rows and summary counts;
- confirmation that no Gmail service is used.

Manual verification will cover:

1. Push the isolated source directory to the supplied Apps Script ID.
2. Reload the spreadsheet and confirm the **July 26 Certificates** menu appears.
3. Run **Preview Feedback PDF Matches** and inspect the review tab.
4. Confirm uncertain rows show `Not Sure` and no participant tab changed during preview.
5. Run **Apply Confirmed Feedback Links** and verify only blank Feedback cells changed.
6. Run **Build Certificate Send Test Sheet** and verify real Finance rows cover available attendance-only, proficiency-only and both-certificate cases, all with Feedback and the three controlled recipient emails.
7. Run the commands again to confirm repeat runs do not duplicate or overwrite results.

## Later email phase

Certificate email sending is explicitly outside this phase. It can be designed later using the reviewed Feedback URLs, separate preview controls, duplicate-send prevention and send-status tracking.
