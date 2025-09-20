/**
 * DATA REPORT (Manual) — Punctuality + Attendance
 * Layout for BOTH sheets:
 *   Col A: Name
 *   Col B: Email
 *   Col C onward: checkboxes for week 2 (Sat/Sun), week 3 (Sat/Sun), week 4 (Sat/Sun)
 *
 * Runners (pick one when you want to send):
 *   - generateAndEmailAllReports()
 *   - generateAndSaveAllReportsOnly()
 *   - generateAndEmailSingleReport(rowNumber) // e.g. 2 = first data row
 */

const SHEET_NAMES = {
  PUNCTUALITY: 'Punctuality',
  ATTENDANCE: 'Attendance',     // change if your second sheet uses a different name
};
const TOTAL_SESSIONS = 6; // Wk2-4 = 6 sessions (Sat/Sun x 3 weeks)

/* ====== RUNNERS ====== */

function generateAndEmailAllReports() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const shP = ss.getSheetByName(SHEET_NAMES.PUNCTUALITY);
  if (!shP) throw new Error(`Sheet "${SHEET_NAMES.PUNCTUALITY}" not found.`);

  const shA = ss.getSheetByName(SHEET_NAMES.ATTENDANCE); // optional; we’ll handle missing
  const dataP = shP.getDataRange().getValues();
  if (dataP.length < 2) return;

  const headersP = dataP[0];
  const rowsP = dataP.slice(1);
  const mapNameToRowA = buildNameToRowMap_(shA); // may be null if attendance sheet missing
  const headersA = shA ? shA.getRange(1,1,1,shA.getLastColumn()).getValues()[0] : null;

  const folder = getOrCreateReportsFolder_(ss.getName());

  rowsP.forEach(rowP => {
    const name = (rowP[0] || '').toString().trim();
    const email = (rowP[1] || '').toString().trim();
    if (!name || !email) return;

    // Section 1: Punctuality
    const statsP = buildWeeklyStats_(headersP, rowP);

    // Section 2: Attendance (optional)
    let statsA = null;
    if (mapNameToRowA && mapNameToRowA[name]) {
      statsA = buildWeeklyStats_(headersA, mapNameToRowA[name]);
    }

    const pdfBlob = renderCombinedPdf_(name, email, ss.getName(), statsP, statsA);
    const fileName = `${ss.getName()} - Data Report - ${sanitizeFileName_(name)}.pdf`;
    const file = folder.createFile(pdfBlob.setName(fileName));

    MailApp.sendEmail({
      to: email,
      subject: `Your Data Report – ${name}`,
      body:
        `Hello ${name},\n\n` +
        `Please find attached your Data Report (Weeks 2–4), covering Punctuality${statsA ? ' and Attendance' : ''}.\n` +
        `If anything looks off, kindly reply to this email.\n\n` +
        `Regards,\nEduBridge Academy`,
      attachments: [file.getAs(MimeType.PDF)]
    });
  });

  SpreadsheetApp.getActive().toast('All combined reports generated and emailed.', 'Done', 6);
}

function generateAndSaveAllReportsOnly() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const shP = ss.getSheetByName(SHEET_NAMES.PUNCTUALITY);
  if (!shP) throw new Error(`Sheet "${SHEET_NAMES.PUNCTUALITY}" not found.`);

  const shA = ss.getSheetByName(SHEET_NAMES.ATTENDANCE);
  const dataP = shP.getDataRange().getValues();
  if (dataP.length < 2) return;

  const headersP = dataP[0];
  const rowsP = dataP.slice(1);
  const mapNameToRowA = buildNameToRowMap_(shA);
  const headersA = shA ? shA.getRange(1,1,1,shA.getLastColumn()).getValues()[0] : null;

  const folder = getOrCreateReportsFolder_(ss.getName());

  rowsP.forEach(rowP => {
    const name = (rowP[0] || '').toString().trim();
    if (!name) return;
    const email = (rowP[1] || '').toString().trim();

    const statsP = buildWeeklyStats_(headersP, rowP);
    let statsA = null;
    if (mapNameToRowA && mapNameToRowA[name]) {
      statsA = buildWeeklyStats_(headersA, mapNameToRowA[name]);
    }

    const pdfBlob = renderCombinedPdf_(name, email, ss.getName(), statsP, statsA);
    const fileName = `${ss.getName()} - Data Report - ${sanitizeFileName_(name)}.pdf`;
    folder.createFile(pdfBlob.setName(fileName));
  });

  SpreadsheetApp.getActive().toast('All combined reports generated (Drive only).', 'Done', 6);
}

function generateAndEmailSingleReport(rowNumber) {
  if (rowNumber < 2) throw new Error('rowNumber must be >= 2');
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const shP = ss.getSheetByName(SHEET_NAMES.PUNCTUALITY);
  if (!shP) throw new Error(`Sheet "${SHEET_NAMES.PUNCTUALITY}" not found.`);
  const shA = ss.getSheetByName(SHEET_NAMES.ATTENDANCE);

  const headersP = shP.getRange(1,1,1,shP.getLastColumn()).getValues()[0];
  const rowP = shP.getRange(rowNumber,1,1,shP.getLastColumn()).getValues()[0];
  const name = (rowP[0] || '').toString().trim();
  const email = (rowP[1] || '').toString().trim();
  if (!name || !email) throw new Error('Missing name or email on the selected row.');

  const mapNameToRowA = buildNameToRowMap_(shA);
  const headersA = shA ? shA.getRange(1,1,1,shA.getLastColumn()).getValues()[0] : null;

  const statsP = buildWeeklyStats_(headersP, rowP);
  let statsA = null;
  if (mapNameToRowA && mapNameToRowA[name]) {
    statsA = buildWeeklyStats_(headersA, mapNameToRowA[name]);
  }

  const folder = getOrCreateReportsFolder_(ss.getName());
  const pdfBlob = renderCombinedPdf_(name, email, ss.getName(), statsP, statsA);
  const fileName = `${ss.getName()} - Data Report - ${sanitizeFileName_(name)}.pdf`;
  const file = folder.createFile(pdfBlob.setName(fileName));

  MailApp.sendEmail({
    to: email,
    subject: `Your Data Report – ${name}`,
    body:
      `Hello ${name},\n\n` +
      `Please find attached your Data Report (Weeks 2–4), covering Punctuality${statsA ? ' and Attendance' : ''}.\n` +
      `If anything looks off, kindly reply to this email.\n\n` +
      `Regards,\nEduBridge Academy`,
    attachments: [file.getAs(MimeType.PDF)]
  });

  SpreadsheetApp.getActive().toast(`Combined report emailed to ${name}.`, 'Done', 5);
}

/* ====== HELPERS ====== */

/**
 * Build a fast lookup from Name → row array for Attendance sheet.
 * Returns null if sheet missing.
 */
function buildNameToRowMap_(sheet) {
  if (!sheet) return null;
  const vals = sheet.getDataRange().getValues();
  if (vals.length < 2) return {};
  const map = {};
  for (let i = 1; i < vals.length; i++) {
    const r = vals[i];
    const name = (r[0] || '').toString().trim();
    if (name) map[name] = r;
  }
  return map;
}

/**
 * Derive Week 2/3/4 buckets and counts from a row.
 * We try to be robust to header spelling by looking for 'week 2', 'week 3', 'week 4' in headers.
 * If not found, we fall back to C..H as 6 sessions in order.
 */
function buildWeeklyStats_(headers, row) {
  const labels = headers.map(h => (h || '').toString().toLowerCase());
  const idxsW2 = [];
  const idxsW3 = [];
  const idxsW4 = [];
  for (let i = 2; i < headers.length; i++) {
    const h = labels[i];
    if (h.includes('week 2')) idxsW2.push(i);
    else if (h.includes('week 3')) idxsW3.push(i);
    else if (h.includes('week 4')) idxsW4.push(i);
  }

  // Fallback if no header matches found: assume C..H (6 cells = W2,W2,W3,W3,W4,W4)
  let w2 = 0, w3 = 0, w4 = 0;
  if (idxsW2.length + idxsW3.length + idxsW4.length === 0) {
    const checks = row.slice(2, 8).map(v => v === true);
    w2 = checks.slice(0,2).filter(Boolean).length;
    w3 = checks.slice(2,4).filter(Boolean).length;
    w4 = checks.slice(4,6).filter(Boolean).length;
  } else {
    w2 = idxsW2.reduce((acc,i)=>acc + (row[i]===true?1:0), 0);
    w3 = idxsW3.reduce((acc,i)=>acc + (row[i]===true?1:0), 0);
    w4 = idxsW4.reduce((acc,i)=>acc + (row[i]===true?1:0), 0);
  }

  const total = w2 + w3 + w4;
  const pct = TOTAL_SESSIONS ? Math.round((total / TOTAL_SESSIONS) * 100) : 0;

  return { week2: w2, week3: w3, week4: w4, total, pct };
}

/** HTML → combined PDF (Punctuality + optional Attendance) */
function renderCombinedPdf_(name, email, programTitle, statsP, statsA) {
  const generatedOn = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'EEE, d MMM yyyy h:mm a');

  function sectionHtml(title, s) {
    if (!s) return '';
    return `
      <h2>${title}</h2>
      <div class="summary">
        <div class="pill"><div class="label">Week 2</div><div class="value">${s.week2} / 2</div></div>
        <div class="pill"><div class="label">Week 3</div><div class="value">${s.week3} / 2</div></div>
        <div class="pill"><div class="label">Week 4</div><div class="value">${s.week4} / 2</div></div>
        <div class="pill"><div class="label">Overall</div><div class="value">${s.total} / ${TOTAL_SESSIONS} (${s.pct}%)</div></div>
      </div>
      <div class="progress"><div class="bar" style="width:${s.pct}%"></div></div>
      <table>
        <thead><tr><th>Week</th><th>Sessions Present</th><th>Sessions Total</th><th>Percentage</th></tr></thead>
        <tbody>
          <tr><td>Week 2</td><td>${s.week2}</td><td>2</td><td>${Math.round((s.week2/2)*100)}%</td></tr>
          <tr><td>Week 3</td><td>${s.week3}</td><td>2</td><td>${Math.round((s.week3/2)*100)}%</td></tr>
          <tr><td>Week 4</td><td>${s.week4}</td><td>2</td><td>${Math.round((s.week4/2)*100)}%</td></tr>
        </tbody>
        <tfoot><tr><td>Total</td><td>${s.total}</td><td>${TOTAL_SESSIONS}</td><td>${s.pct}%</td></tr></tfoot>
      </table>
    `;
  }

  const html =
`<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Data Report</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 28px; }
    .card { border: 1px solid #e5e7eb; border-radius: 12px; padding: 24px; box-shadow: 0 2px 10px rgba(0,0,0,0.06); }
    .header { background: linear-gradient(90deg, #0b6b6f, #14939a); color: #fff; padding: 18px 22px; border-radius: 10px;
              display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; }
    .title { font-size: 18px; font-weight: 700; letter-spacing: 0.3px; }
    .sub { opacity: 0.9; font-size: 12px; margin-top: 2px; }
    .idbox { text-align: right; font-size: 12px; }
    h2 { margin: 12px 0 10px; font-size: 18px; }
    .summary { display: flex; gap: 16px; flex-wrap: wrap; margin: 12px 0 10px; }
    .pill { flex: 1 1 180px; background: #f8fafc; border: 1px solid #e5e7eb; border-radius: 10px; padding: 12px 14px; }
    .pill .label { font-size: 12px; color: #475569; }
    .pill .value { font-weight: 700; font-size: 16px; margin-top: 4px; }
    .progress { margin: 12px 0 6px; background: #e5e7eb; border-radius: 999px; height: 12px; overflow: hidden; border: 1px solid #d1d5db; }
    .bar { height: 100%; background: #16a34a; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px; }
    th, td { border: 1px solid #e2e8f0; padding: 8px 10px; }
    th { background: #f1f5f9; text-align: left; }
    tfoot td { font-weight: 700; }
    .foot { margin-top: 16px; font-size: 11px; color: #6b7280; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div>
        <div class="title">${programTitle} — Data Report</div>
        <div class="sub">Weeks 2–4 (6 sessions total) • Punctuality${statsA ? ' + Attendance' : ''}</div>
      </div>
      <div class="idbox">
        <div><strong>${name}</strong></div>
        <div>${email || ''}</div>
        <div>Generated: ${generatedOn}</div>
      </div>
    </div>

    ${sectionHtml('Punctuality', statsP)}
    ${statsA ? sectionHtml('Attendance', statsA) : ''}

    <div class="foot">
      <div>Note: A checked box counts as present.</div>
      <div>EduBridge Academy</div>
    </div>
  </div>
</body>
</html>`;

  return Utilities.newBlob(html, 'text/html', 'report.html').getAs('application/pdf');
}

/** Create or get “<Spreadsheet Name> - Reports” folder */
function getOrCreateReportsFolder_(baseName) {
  const name = `${baseName} - Reports`;
  const it = DriveApp.getFoldersByName(name);
  return it.hasNext() ? it.next() : DriveApp.createFolder(name);
}

/** Safe filename helper */
function sanitizeFileName_(s) {
  return String(s).replace(/[\\/:*?"<>|]/g, '_');
}
