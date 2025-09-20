/**
 * STUDENT PROGRESS REPORT (Manual) — Punctuality + Attendance + Assignments
 * No triggers. You run it when ready.
 *
 * Sheet layout assumptions:
 *   Col A: Name
 *   Col B: Email
 *   Col C..: checkboxes (Weeks or Assignments)
 *
 * Runners:
 *   - generateAndEmailAllReports()
 *   - generateAndSaveAllReportsOnly()
 *   - generateAndEmailSingleReport(rowNumber)  // e.g., 2
 */

const SHEET_NAMES = {
  PUNCTUALITY: 'Punctuality',
  ATTENDANCE: 'Attendance',   // change if your attendance sheet has a different name
  ASSIGNMENTS: 'Assignments'  // if absent, we’ll auto-detect any sheet containing "assign"
};

const TOTAL_SESSIONS = 6; // Weeks 2–4 (Sat+Sun each)

/* ================= RUNNERS ================= */

function generateAndEmailAllReports() {
  try {
    const ctx = prepare_();
    const folder = getOrCreateReportsFolder_(ctx.ss.getName());

    ctx.rowsP.forEach(rowP => {
      const name  = (rowP[0] || '').toString().trim();
      const email = (rowP[1] || '').toString().trim();
      if (!name || !email) return;

      const statsP = buildWeeklyStats_(ctx.headersP, rowP);
      let statsA = null;
      if (ctx.mapNameToRowA && ctx.mapNameToRowA[name]) {
        statsA = buildWeeklyStats_(ctx.headersA, ctx.mapNameToRowA[name]);
      }

      let statsAssign = null;
      if (ctx.mapNameToRowAssign && ctx.mapNameToRowAssign[name]) {
        statsAssign = buildAssignmentStats_(ctx.headersAssign, ctx.mapNameToRowAssign[name]);
      }

      const pdfBlob = renderCombinedPdf_(name, email, ctx.ss.getName(), statsP, statsA, statsAssign);
      const fileName = `${ctx.ss.getName()} - Student Progress Report - ${sanitizeFileName_(name)}.pdf`;
      const file = folder.createFile(pdfBlob.setName(fileName));

      MailApp.sendEmail({
        to: email,
        subject: `Your Student Progress Report – ${name}`,
        body:
          `Hello ${name},\n\n` +
          `Please find attached your Student Progress Report (Weeks 2–4).\n` +
          `Note: Classwork given by Mmesoma in class is not yet included—only the two Malik classworks are reflected.\n\n` +
          `If anything looks off, kindly reply to this email.\n\n` +
          `Regards,\nEduBridge Academy`,
        attachments: [file.getAs(MimeType.PDF)]
      });
    });

    SpreadsheetApp.getActive().toast('All reports generated and emailed.', 'Done', 6);
  } catch (err) {
    console.error(err);
    SpreadsheetApp.getActive().toast(`Error: ${err.message}`, 'Failed', 8);
    throw err;
  }
}

function generateAndSaveAllReportsOnly() {
  try {
    const ctx = prepare_();
    const folder = getOrCreateReportsFolder_(ctx.ss.getName());

    ctx.rowsP.forEach(rowP => {
      const name  = (rowP[0] || '').toString().trim();
      if (!name) return;
      const email = (rowP[1] || '').toString().trim();

      const statsP = buildWeeklyStats_(ctx.headersP, rowP);
      let statsA = null;
      if (ctx.mapNameToRowA && ctx.mapNameToRowA[name]) {
        statsA = buildWeeklyStats_(ctx.headersA, ctx.mapNameToRowA[name]);
      }

      let statsAssign = null;
      if (ctx.mapNameToRowAssign && ctx.mapNameToRowAssign[name]) {
        statsAssign = buildAssignmentStats_(ctx.headersAssign, ctx.mapNameToRowAssign[name]);
      }

      const pdfBlob = renderCombinedPdf_(name, email, ctx.ss.getName(), statsP, statsA, statsAssign);
      const fileName = `${ctx.ss.getName()} - Student Progress Report - ${sanitizeFileName_(name)}.pdf`;
      folder.createFile(pdfBlob.setName(fileName));
    });

    SpreadsheetApp.getActive().toast('All reports generated (saved to Drive only).', 'Done', 6);
  } catch (err) {
    console.error(err);
    SpreadsheetApp.getActive().toast(`Error: ${err.message}`, 'Failed', 8);
    throw err;
  }
}

function generateAndEmailSingleReport(rowNumber) {
  if (rowNumber < 2) throw new Error('rowNumber must be >= 2');
  try {
    const ctx = prepare_();
    const rowP = ctx.shP.getRange(rowNumber, 1, 1, ctx.shP.getLastColumn()).getValues()[0];

    const name  = (rowP[0] || '').toString().trim();
    const email = (rowP[1] || '').toString().trim();
    if (!name || !email) throw new Error('Missing name or email on the selected row.');

    const statsP = buildWeeklyStats_(ctx.headersP, rowP);
    let statsA = null;
    if (ctx.mapNameToRowA && ctx.mapNameToRowA[name]) {
      statsA = buildWeeklyStats_(ctx.headersA, ctx.mapNameToRowA[name]);
    }

    let statsAssign = null;
    if (ctx.mapNameToRowAssign && ctx.mapNameToRowAssign[name]) {
      statsAssign = buildAssignmentStats_(ctx.headersAssign, ctx.mapNameToRowAssign[name]);
    }

    const folder = getOrCreateReportsFolder_(ctx.ss.getName());
    const pdfBlob = renderCombinedPdf_(name, email, ctx.ss.getName(), statsP, statsA, statsAssign);
    const fileName = `${ctx.ss.getName()} - Student Progress Report - ${sanitizeFileName_(name)}.pdf`;
    const file = folder.createFile(pdfBlob.setName(fileName));

    MailApp.sendEmail({
      to: email,
      subject: `Your Student Progress Report – ${name}`,
      body:
        `Hello ${name},\n\n` +
        `Please find attached your Student Progress Report (Weeks 2–4).\n` +
        `Note: Classwork given by Mmesoma in class is not yet included—only the two Malik classworks are reflected.\n\n` +
        `Regards,\nEduBridge Academy`,
      attachments: [file.getAs(MimeType.PDF)]
    });

    SpreadsheetApp.getActive().toast(`Report emailed to ${name}.`, 'Done', 5);
  } catch (err) {
    console.error(err);
    SpreadsheetApp.getActive().toast(`Error: ${err.message}`, 'Failed', 8);
    throw err;
  }
}

/* ================= HELPERS ================= */

function prepare_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // Punctuality (required)
  const shP = ss.getSheetByName(SHEET_NAMES.PUNCTUALITY);
  if (!shP) throw new Error(`Sheet "${SHEET_NAMES.PUNCTUALITY}" not found.`);
  const headersP = getHeaderRow_(shP);
  const rowsP = shP.getRange(2, 1, Math.max(0, shP.getLastRow()-1), shP.getLastColumn()).getValues();

  if (rowsP.length === 0) throw new Error('No data rows in Punctuality sheet.');

  // Attendance (optional)
  const shA = ss.getSheetByName(SHEET_NAMES.ATTENDANCE);
  const headersA = shA ? getHeaderRow_(shA) : null;
  const mapNameToRowA = shA ? buildNameToRowMap_(shA) : null;

  // Assignments (optional; auto-detect if needed)
  let shAssign = ss.getSheetByName(SHEET_NAMES.ASSIGNMENTS);
  if (!shAssign) shAssign = ss.getSheets().find(s => /assign/i.test(s.getName()));
  const headersAssign = shAssign ? getHeaderRow_(shAssign) : null;
  const mapNameToRowAssign = shAssign ? buildNameToRowMap_(shAssign) : null;

  return { ss, shP, headersP, rowsP, shA, headersA, mapNameToRowA, shAssign, headersAssign, mapNameToRowAssign };
}

function getHeaderRow_(sheet) {
  // Use display values for reliability (captures what you see in the UI)
  return sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0].map(v => (v || '').toString().trim());
}

function buildNameToRowMap_(sheet) {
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

/** Weekly stats (detect 'week 2/3/4' in headers; fallback to C..H) */
function buildWeeklyStats_(headers, row) {
  const labels = headers.map(h => h.toLowerCase());
  const idxsW2 = [], idxsW3 = [], idxsW4 = [];
  for (let i = 2; i < headers.length; i++) {
    const h = labels[i];
    if (h.includes('week 2')) idxsW2.push(i);
    else if (h.includes('week 3')) idxsW3.push(i);
    else if (h.includes('week 4')) idxsW4.push(i);
  }

  let w2=0, w3=0, w4=0;
  if (idxsW2.length + idxsW3.length + idxsW4.length === 0) {
    const checks = row.slice(2, 8).map(v => v === true);
    w2 = checks.slice(0,2).filter(Boolean).length;
    w3 = checks.slice(2,4).filter(Boolean).length;
    w4 = checks.slice(4,6).filter(Boolean).length;
  } else {
    w2 = idxsW2.reduce((a,i)=>a+(row[i]===true?1:0),0);
    w3 = idxsW3.reduce((a,i)=>a+(row[i]===true?1:0),0);
    w4 = idxsW4.reduce((a,i)=>a+(row[i]===true?1:0),0);
  }

  const total = w2 + w3 + w4;
  const pct = TOTAL_SESSIONS ? Math.round((total / TOTAL_SESSIONS) * 100) : 0;
  return { week2: w2, week3: w3, week4: w4, total, pct };
}

/** Assignments: use header names; show ONLY submitted ones (✓) */
function buildAssignmentStats_(headers, row) {
  // Column headers (C..last) are assignment names as seen in the UI
  const rawTitles = headers.slice(2).map(h => (h ?? '').toString());
  // Normalize whitespace; fallback to SQL (WEEK 1/2) for first two if blank, else "Assignment n"
  const titles = rawTitles.map((t, i) => {
    const cleaned = t.replace(/\s+/g, ' ').trim();
    if (cleaned) return cleaned;
    if (i === 0) return 'SQL (WEEK 1)';
    if (i === 1) return 'SQL (WEEK 2)';
    return `Assignment ${i + 1}`;
  });

  const values = row.slice(2);
  let done = 0;
  const items = titles.map((title, i) => {
    const ok = values[i] === true;
    if (ok) done++;
    return { title, ok };
  });
  const total = titles.length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  return { done, total, pct, items };
}

/** Render full PDF (HtmlService -> PDF, reliable) */
function renderCombinedPdf_(name, email, programTitle, statsP, statsA, statsAssign) {
  const generatedOn = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'EEE, d MMM yyyy h:mm a');

  function sectionAttendanceHtml(title, s) {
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

  // 2-column Assignment table: Assignment Name (from headers) | Submitted ✓
  function sectionAssignmentsHtml(s) {
    if (!s) return '';
    const submitted = s.items.filter(it => it.ok);
    const rows = submitted.length
      ? submitted.map(it =>
          `<tr>
             <td>${escapeHtml_(it.title)}</td>
             <td style="text-align:center">✓</td>
           </tr>`
        ).join('')
      : `<tr><td colspan="2" style="text-align:center;color:#64748b">No submissions yet</td></tr>`;

    return `
      <h2>Assignments</h2>
      <div class="summary">
        <div class="pill">
          <div class="label">Total submitted so far</div>
          <div class="value">${s.pct}%</div>
        </div>
      </div>
      <div class="note">
        Note: Classwork given by <strong>Mmesoma</strong> in class has not been added yet — only the two <strong>Malik</strong> classworks are reflected.
      </div>
      <table>
        <thead>
          <tr>
            <th>Assignment</th>
            <th style="width:110px;text-align:center">Submitted</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  }

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Student Progress Report</title>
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
    .note { margin: 8px 0 2px; font-size: 12px; color: #334155; }
    .foot { margin-top: 16px; font-size: 11px; color: #6b7280; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div>
        <div class="title">${escapeHtml_(programTitle)} — Student Progress Report</div>
        <div class="sub">Weeks 2–4 (6 sessions total)</div>
      </div>
      <div class="idbox">
        <div><strong>${escapeHtml_(name)}</strong></div>
        <div>${escapeHtml_(email || '')}</div>
        <div>Generated: ${escapeHtml_(generatedOn)}</div>
      </div>
    </div>

    ${sectionAttendanceHtml('Punctuality', statsP)}
    ${statsA ? sectionAttendanceHtml('Attendance', statsA) : ''}
    ${sectionAssignmentsHtml(statsAssign)}

    <div class="foot">
      <div>Note: A checked box counts as present / submitted.</div>
      <div>EduBridge Academy</div>
    </div>
  </div>
</body>
</html>`;

  const out = HtmlService.createHtmlOutput(html).setWidth(1122).setHeight(793);
  return out.getAs(MimeType.PDF);
}

/* ================ UTILITIES ================ */

function getOrCreateReportsFolder_(baseName) {
  const name = `${baseName} - Reports`;
  const it = DriveApp.getFoldersByName(name);
  return it.hasNext() ? it.next() : DriveApp.createFolder(name);
}

function sanitizeFileName_(s) {
  return String(s).replace(/[\\/:*?"<>|]/g, '_');
}

function escapeHtml_(s) {
  return String(s)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
