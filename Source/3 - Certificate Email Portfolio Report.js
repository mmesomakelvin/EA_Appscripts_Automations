/**
 * Portfolio Submission Status Email Script
 * Reads student data, generates PDF reports, and emails them
 */

function sendSubmissionReports() {
  // Get the active spreadsheet and sheet
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("Portfolio Submission count");
  
  if (!sheet) {
    SpreadsheetApp.getUi().alert('Error: Sheet "Portfolio Submission count" not found!');
    return;
  }
  
  // Get all data from the sheet
  const data = sheet.getDataRange().getValues();
  
  // Assuming row 1 is headers - find column indices
  const headers = data[0];
  const emailCol = headers.indexOf("Email");
  const nameCol = headers.indexOf("Name");
  const sqlCol = headers.indexOf("Status for SQL");
  const excelCol = headers.indexOf("Status for EXCEL");
  const powerBiCol = headers.indexOf("Status for Power BI");
  const clearedCol = headers.indexOf("Number of Cleared");
  
  // Validate that all columns were found
  if (emailCol === -1 || nameCol === -1 || sqlCol === -1 || 
      excelCol === -1 || powerBiCol === -1 || clearedCol === -1) {
    SpreadsheetApp.getUi().alert('Error: Could not find all required columns. Please check column names.');
    return;
  }
  
  let successCount = 0;
  let errorCount = 0;
  const errors = [];
  
  // Process each student (skip header row)
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    
    const email = row[emailCol];
    const name = row[nameCol];
    const sqlStatus = row[sqlCol] || "Submission missing";
    const excelStatus = row[excelCol] || "Submission missing";
    const powerBiStatus = row[powerBiCol] || "Submission missing";
    const numCleared = row[clearedCol] || 0;
    
    // Skip rows with no email
    if (!email || email.toString().trim() === "") {
      continue;
    }
    
    try {
      // Generate PDF
      const pdfBlob = generatePDF(name, sqlStatus, excelStatus, powerBiStatus, numCleared);
      
      // Send email
      sendEmail(email, name, pdfBlob);
      
      successCount++;
      Logger.log(`Successfully sent email to ${name} (${email})`);
      
    } catch (error) {
      errorCount++;
      errors.push(`${name} (${email}): ${error.toString()}`);
      Logger.log(`Error sending to ${name}: ${error}`);
    }
  }
  
  // Show summary
  const ui = SpreadsheetApp.getUi();
  let message = `Process completed!\n\nSuccessfully sent: ${successCount}\nErrors: ${errorCount}`;
  
  if (errors.length > 0) {
    message += "\n\nErrors:\n" + errors.join("\n");
  }
  
  ui.alert('Email Send Summary', message, ui.ButtonSet.OK);
}

/**
 * Generates a professional PDF report for a student
 */
function generatePDF(name, sqlStatus, excelStatus, powerBiStatus, numCleared) {
  // Create a new Google Doc temporarily
  const doc = DocumentApp.create(`Submission_Report_${name}_${new Date().getTime()}`);
  const body = doc.getBody();
  
  // Set document margins for professional look
  body.setMarginTop(50);
  body.setMarginBottom(50);
  body.setMarginLeft(72);
  body.setMarginRight(72);
  
  // Clear any default content
  body.clear();
  
  // Add header section with styling
  const header = body.appendParagraph("DATA SCHOOL");
  header.setHeading(DocumentApp.ParagraphHeading.HEADING1);
  header.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  header.setFontFamily("Arial");
  header.setFontSize(20);
  header.setForegroundColor("#1a1a1a");
  
  const subtitle = body.appendParagraph("Portfolio Submission Status Report");
  subtitle.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  subtitle.setFontFamily("Arial");
  subtitle.setFontSize(14);
  subtitle.setForegroundColor("#666666");
  
  body.appendParagraph(""); // Spacing
  
  // Add horizontal line
  const line1 = body.appendHorizontalRule();
  
  body.appendParagraph(""); // Spacing
  
  // Student information section
  const studentInfo = body.appendParagraph(`Student Name: ${name}`);
  studentInfo.setFontFamily("Arial");
  studentInfo.setFontSize(12);
  studentInfo.setBold(true);
  
  const dateInfo = body.appendParagraph(`Report Date: ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`);
  dateInfo.setFontFamily("Arial");
  dateInfo.setFontSize(10);
  dateInfo.setForegroundColor("#666666");
  
  body.appendParagraph(""); // Spacing
  body.appendParagraph(""); // Spacing
  
  // Create professional table
  const table = body.appendTable();
  
  // Header row with background color
  const headerRow = table.appendTableRow();
  const headerCell1 = headerRow.appendTableCell("Course/Track");
  const headerCell2 = headerRow.appendTableCell("Submission Status");
  
  // Style header cells
  [headerCell1, headerCell2].forEach(cell => {
    cell.setBackgroundColor("#4a86e8");
    cell.setPaddingTop(10);
    cell.setPaddingBottom(10);
    cell.setPaddingLeft(15);
    cell.setPaddingRight(15);
    const para = cell.getChild(0).asParagraph();
    para.setFontFamily("Arial");
    para.setFontSize(11);
    para.setBold(true);
    para.setForegroundColor("#ffffff");
  });
  
  // Add data rows
  const courses = [
    { name: "SQL", status: sqlStatus },
    { name: "Excel", status: excelStatus },
    { name: "Power BI", status: powerBiStatus }
  ];
  
  courses.forEach((course, index) => {
    const row = table.appendTableRow();
    const cell1 = row.appendTableCell(course.name);
    const cell2 = row.appendTableCell(course.status);
    
    // Alternate row colors
    const bgColor = index % 2 === 0 ? "#f3f3f3" : "#ffffff";
    cell1.setBackgroundColor(bgColor);
    cell2.setBackgroundColor(bgColor);
    
    // Style cells
    [cell1, cell2].forEach(cell => {
      cell.setPaddingTop(8);
      cell.setPaddingBottom(8);
      cell.setPaddingLeft(15);
      cell.setPaddingRight(15);
      const para = cell.getChild(0).asParagraph();
      para.setFontFamily("Arial");
      para.setFontSize(11);
    });
    
    // Course/Track column - black text, bold
    const coursePara = cell1.getChild(0).asParagraph();
    coursePara.setForegroundColor("#1a1a1a");
    coursePara.setBold(true);
    
    // Status column - color coded
    const statusPara = cell2.getChild(0).asParagraph();
    if (course.status === "Cleared") {
      statusPara.setForegroundColor("#0b8043"); // Green
      statusPara.setBold(true);
    } else {
      statusPara.setForegroundColor("#cc0000"); // Red
      statusPara.setBold(true);
    }
  });
  
  // Set table border
  table.setBorderWidth(1);
  table.setBorderColor("#cccccc");
  
  body.appendParagraph(""); // Spacing
  body.appendParagraph(""); // Spacing
  
  // Summary section with box
  const summaryTable = body.appendTable();
  const summaryRow = summaryTable.appendTableRow();
  const summaryCell = summaryRow.appendTableCell();
  summaryCell.setBackgroundColor("#e8f0fe");
  summaryCell.setPaddingTop(15);
  summaryCell.setPaddingBottom(15);
  summaryCell.setPaddingLeft(20);
  summaryCell.setPaddingRight(20);
  
  const summaryTitle = summaryCell.appendParagraph("OVERALL PROGRESS");
  summaryTitle.setFontFamily("Arial");
  summaryTitle.setFontSize(10);
  summaryTitle.setBold(true);
  summaryTitle.setForegroundColor("#1a73e8");
  summaryTitle.setSpacingAfter(5);
  
  const summaryText = summaryCell.appendParagraph(`Cleared: ${numCleared} out of 3 submissions`);
  summaryText.setFontFamily("Arial");
  summaryText.setFontSize(13);
  summaryText.setBold(true);
  summaryText.setForegroundColor("#1a1a1a");
  
  summaryTable.setBorderWidth(0);
  
  body.appendParagraph(""); // Spacing
  body.appendParagraph(""); // Spacing
  
  // Add horizontal line
  body.appendHorizontalRule();
  
  body.appendParagraph(""); // Spacing
  
  // Footer note
  const footerTitle = body.appendParagraph("Next Steps:");
  footerTitle.setFontFamily("Arial");
  footerTitle.setFontSize(11);
  footerTitle.setBold(true);
  footerTitle.setForegroundColor("#1a1a1a");
  
  const footer1 = body.appendParagraph("• If any submission shows 'Submission missing' or is not marked as 'Cleared', please submit or resubmit your work.");
  footer1.setFontFamily("Arial");
  footer1.setFontSize(10);
  footer1.setForegroundColor("#333333");
  footer1.setSpacingBefore(3);
  
  const footer2 = body.appendParagraph("• If all submissions are cleared, congratulations! No further action required.");
  footer2.setFontFamily("Arial");
  footer2.setFontSize(10);
  footer2.setForegroundColor("#333333");
  footer2.setSpacingBefore(3);
  
  const footer3 = body.appendParagraph("• If you believe any status is incorrect, please reply to the email with supporting details.");
  footer3.setFontFamily("Arial");
  footer3.setFontSize(10);
  footer3.setForegroundColor("#333333");
  footer3.setSpacingBefore(3);
  
  // Save and close the document
  doc.saveAndClose();
  
  // Convert to PDF
  const docFile = DriveApp.getFileById(doc.getId());
  const pdfBlob = docFile.getAs('application/pdf');
  pdfBlob.setName(`Submission_Status_${name}.pdf`);
  
  // Delete the temporary Google Doc
  DriveApp.getFileById(doc.getId()).setTrashed(true);
  
  return pdfBlob;
}

/**
 * Sends email with PDF attachment (clean plain text + HTML)
 */
function sendEmail(email, name, pdfBlob) {
  const subject = "Your Data School Submission Status – PDF Report Attached";

  // Plain-text body: short lines and simple hyphen bullets to avoid odd wrapping
  const body = `Hi ${name},

Attached is your Submission Status Report for SQL, Excel and Power BI.

It shows your status for each track and how many items you have cleared
(out of 3). Any blank cell in our records appears as "Submission missing".

What you should do
- If any item shows "Submission missing" or is not "Cleared", please submit
  or resubmit, then reply with the link or date so we can update your record
  and prepare certificates.
- If everything is "Cleared", no action is required. Well done!

If you think any status is incorrect, reply with details and we will review
and update.

Warm regards,
Data School Team`;

  // HTML body for better formatting in modern clients
  const htmlBody = `
    <p>Hi ${name},</p>
    <p>Attached is your Submission Status Report for
       <strong>SQL</strong>, <strong>Excel</strong> and <strong>Power BI</strong>.</p>
    <p>It shows your status for each track and how many items you have cleared
       (out of 3). Any blank cell in our records appears as
       <strong>"Submission missing"</strong>.</p>
    <p><strong>What you should do</strong></p>
    <ul>
      <li>If any item shows "Submission missing" or is not "Cleared", please submit or
          resubmit, then reply with the link or date so we can update your record and
          prepare certificates.</li>
      <li>If everything is "Cleared", no action is required. Well done!</li>
    </ul>
    <p>If you think any status is incorrect, reply with details and we will review and update.</p>
    <p>Warm regards,<br>Data School Team</p>
  `;

  MailApp.sendEmail({
    to: email,
    subject: subject,
    body: body,         // plain-text fallback
    htmlBody: htmlBody, // rich version for clients that support HTML
    attachments: [pdfBlob]
  });
}

/**
 * Creates a menu in Google Sheets for easy access
 */
function onOpenCertificateLegacy_() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu('📧 Email Reports')
      .addItem('Send Submission Reports', 'sendSubmissionReports')
      .addToUi();
}

