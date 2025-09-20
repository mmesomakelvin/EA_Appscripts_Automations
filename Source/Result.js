/**
 * PUNCTUALITY PDF REPORTS (Weeks 2–4: 6 sessions total)
 * Sheet layout:
 *   A: Name
 *   B: Email
 *   C..H: week 2 Sat, week 2 Sun, week 3 Sat, week 3 Sun, week 4 Sat, week 4 Sun  (checkboxes TRUE/FALSE)
 *
 * Manual runners (no triggers!):
 *   - generateAndEmailAllPunctualityReports()
 *   - generateAndSaveOnly()
 *   - generateAndEmailSingle(rowNumber)   // e.g., 2
 */

const PUNCTUALITY_SHEET = 'Punctuality';
const TOTAL_SESSIONS = 6; // week2(2) + week3(2) + week4(2)

/** Send everyone a PDF + email (manual run) */
function generateAndEmailAllPunctualityReports() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(PUNCTUALITY_SHEET);
  if (!sh) throw new Error(`Sheet "${PUNCTUALITY_SHEET}" not found.`);

  const data = sh.getDataRange().getValues();
  if (data.length < 2) return;

  const headers = data[0];
  const rows = data.slice(1);
  const folder = getOrCreateReportsFolder_(ss.getName());

  rows.forEach((row, idx) => {
    const rowNumber = idx + 2;
    const name = (row[0] || '').toString().trim();
    const email = (row[1] || '').toString().trim();
    if (!name || !email) return;

    const report = buildAttendanceStats_(headers, row);
    const pdfBlob = renderPdf_(name, email, report, ss.getName());
    const fileName = `${ss.getName()} - Punctuality - ${sanitizeFileName_(name)}.pdf`;
    const file = folder.createFile(pdfBlob.setName(fileName));

    MailApp.sendEmail({
      to: email,
      subject: `Punctuality Report – ${name}`,
      body:
        `Hello ${name},\n\n` +
        `Please find attached your punctuality report for Weeks 2–4.\n` +
        `If anything looks off, kindly reply to this email.\n\n` +
        `Regards,\nEduBridge Academy`,
      attachments: [file.getAs(MimeType.PDF)]
    });
  });

  SpreadsheetApp.getActive().toast('All reports generated and emailed.', 'Done', 6);
}

/** Save PDFs only (no email) */
function generateAndSaveOnly() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(PUNCTUALITY_SHEET);
  if (!sh) throw new Error(`Sheet "${PUNCTUALITY_SHEET}" not found.`);

  const data = sh.getDataRange().getValues();
  if (data.length < 2) return;

  const headers = data[0];
  const rows = data.slice(1);
  const folder = getOrCreateReportsFolder_(ss.getName());

  rows.forEach((row) => {
    const name = (row[0] || '').toString().trim();
    const email = (row[1] || '').toString().trim();
    if (!name) return;

    const report = buildAttendanceStats_(headers, row);
    const pdfBlob = renderPdf_(name, email, report, ss.getName());
    const fileName = `${ss.getName()} - Punctuality - ${sanitizeFileName_(name)}.pdf`;
    folder.createFile(pdfBlob.setName(fileName));
  });

  SpreadsheetApp.getActive().toast('All reports generated (saved to Drive only).', 'Done', 6);
}

/** Send just one person (rowNumber = 2 for first data row) */
function generateAndEmailSingle(rowNumber) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(PUNCTUALITY_SHEET);
  if (!sh) throw new Error(`Sheet "${PUNCTUALITY_SHEET}" not found.`);
  if (rowNumber < 2) throw new Error('rowNumber must be >= 2 (data rows start at 2).');

  const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  const row = sh.getRange(rowNumber, 1, 1, sh.getLastColumn()).getValues()[0];

  const name = (row[0] || '').toString().trim();
  const email = (row[1] || '').toString().trim();
  if (!name || !email) throw new Error('Missing name or email on the selected row.');

  const folder = getOrCreateReportsFolder_(ss.getName());
  const report = buildAttendanceStats_(headers, row);
  const pdfBlob = renderPdf_(name, email, report, ss.getName());
  const fileName = `${ss.getName()} - Punctuality - ${sanitizeFileName_(name)}.pdf`;
  const file = folder.createFile(pdfBlob.setName(fileName));

  MailApp.sendEmail({
    to: email,
    subject: `Punctuality Report – ${name}`,
    body:
      `Hello ${name},\n\n` +
      `Please find attached your punctuality report for Weeks 2–4.\n` +
      `If anything looks off, kindly reply to this email.\n\n` +
      `Regards,\nEduBridge Academy`,
    attachments: [file.getAs(MimeType.PDF)]
  });

  SpreadsheetApp.getActive().toast(`Report emailed to ${name}.`, 'Done', 5);
}

/* ----------------- Helpers ----------------- */

/** Compute week-by-week and total stats from a row */
function buildAttendanceStats_(headers, row) {
  // Expecting 6 attendance columns starting at C (index 2)
  // If your headers vary in spelling/case, we’ll still show labels below as Week 2/3/4.
  const checks = row.slice(2, 8).map(v => v === true); // C..H → array of booleans
  const week2 = checks.slice(0, 2).filter(Boolean).length; // Sat+Sun
  const week3 = checks.slice(2, 4).filter(Boolean).length;
  const week4 = checks.slice(4, 6).filter(Boolean).length;
  const total = week2 + week3 + week4;
  const pct = TOTAL_SESSIONS ? Math.round((total / TOTAL_SESSIONS) * 100) : 0;

  return {
    week2, week3, week4,
    total,
    pct,
    // Keep raw checkbox list in case you want to show ticks later:
    raw: checks
  };
}

/** Build a styled HTML -> PDF blob */
function renderPdf_(name, email, stats, programTitle) {
  const generatedOn = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'EEE, d MMM yyyy h:mm a');

  const html =
`<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Punctuality Report</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 28px; }
    .card {
      border: 1px solid #e5e7eb; border-radius: 12px; padding: 24px;
      box-shadow: 0 2px 10px rgba(0,0,0,0.06);
    }
    .header {
      background: linear-gradient(90deg, #0b6b6f, #14939a);
      color: #fff; padding: 18px 22px; border-radius: 10px;
      display: flex; justify-content: space-between; align-items: center;
      margin-bottom: 18px;
    }
    .header .title { font-size: 18px; font-weight: 700; letter-spacing: 0.3px; }
    .sub { opacity: 0.9; font-size: 12px; margin-top: 2px; }
    .idbox { text-align: right; font-size: 12px; }
    h2 { margin: 8px 0 12px; font-size: 18px; }
    .summary {
      display: flex; gap: 16px; flex-wrap: wrap; margin: 14px 0 8px;
    }
    .pill {
      flex: 1 1 180px; background: #f8fafc; border: 1px solid #e5e7eb; border-radius: 10px; padding: 12px 14px;
    }
    .pill .label { font-size: 12px; color: #475569; }
    .pill .value { font-weight: 700; font-size: 16px; margin-top: 4px; }
    .progress {
      margin-top: 16px; background: #e5e7eb; border-radius: 999px; height: 12px; overflow: hidden;
      border: 1px solid #d1d5db;
    }
    .bar { height: 100%; width: ${stats.pct}%; background: #16a34a; }
    table {
      width: 100%; border-collapse: collapse; margin-top: 18px; font-size: 13px;
    }
    th, td { border: 1px solid #e2e8f0; padding: 8px 10px; }
    th { background: #f1f5f9; text-align: left; }
    tfoot td { font-weight: 700; }
    .foot {
      margin-top: 16px; font-size: 11px; color: #6b7280;
      display: flex; justify-content: space-between;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div>
        <div class="title">${programTitle} — Punctuality Report</div>
        <div class="sub">Weeks 2–4 (6 sessions total)</div>
      </div>
      <div class="idbox">
        <div><strong>${name}</strong></div>
        <div>${email}</div>
        <div>Generated: ${generatedOn}</div>
      </div>
    </div>

    <h2>Summary</h2>
    <div class="summary">
      <div class="pill">
        <div class="label">Week 2 (Sat & Sun)</div>
        <div class="value">${stats.week2} / 2</div>
      </div>
      <div class="pill">
        <div class="label">Week 3 (Sat & Sun)</div>
        <div class="value">${stats.week3} / 2</div>
      </div>
      <div class="pill">
        <div class="label">Week 4 (Sat & Sun)</div>
        <div class="value">${stats.week4} / 2</div>
      </div>
      <div class="pill">
        <div class="label">Overall Attendance</div>
        <div class="value">${stats.total} / ${TOTAL_SESSIONS} (${stats.pct}%)</div>
      </div>
    </div>

    <div class="progress"><div class="bar"></div></div>

    <table>
      <thead>
        <tr>
          <th>Week</th>
          <th>Sessions Present</th>
          <th>Sessions Total</th>
          <th>Percentage</th>
        </tr>
      </thead>
      <tbody>
        <tr><td>Week 2</td><td>${stats.week2}</td><td>2</td><td>${Math.round((stats.week2/2)*100)}%</td></tr>
        <tr><td>Week 3</td><td>${stats.week3}</td><td>2</td><td>${Math.round((stats.week3/2)*100)}%</td></tr>
        <tr><td>Week 4</td><td>${stats.week4}</td><td>2</td><td>${Math.round((stats.week4/2)*100)}%</td></tr>
      </tbody>
      <tfoot>
        <tr><td>Total</td><td>${stats.total}</td><td>${TOTAL_SESSIONS}</td><td>${stats.pct}%</td></tr>
      </tfoot>
    </table>

    <div class="foot">
      <div>Note: A checked box counts as present.</div>
      <div>EduBridge Academy</div>
    </div>
  </div>
</body>
</html>`;

  const blob = Utilities.newBlob(html, 'text/html', 'report.html').getAs('application/pdf');
  return blob;
}

/** Reports folder helper */
function getOrCreateReportsFolder_(baseName) {
  const name = `${baseName} - Reports`;
  const it = DriveApp.getFoldersByName(name);
  return it.hasNext() ? it.next() : DriveApp.createFolder(name);
}

/** Safe filename */
function sanitizeFileName_(s) {
  return String(s).replace(/[\\/:*?"<>|]/g, '_');
}
