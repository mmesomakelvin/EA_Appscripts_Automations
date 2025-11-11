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
 * Generates a PDF report for a student
 */
function generatePDF(name, sqlStatus, excelStatus, powerBiStatus, numCleared) {
  // Create a new Google Doc temporarily
  const doc = DocumentApp.create(`Submission_Report_${name}_${new Date().getTime()}`);
  const body = doc.getBody();
  
  // Clear any default content
  body.clear();
  
  // Add title
  const title = body.appendParagraph("Data School Submission Status Report");
  title.setHeading(DocumentApp.ParagraphHeading.HEADING1);
  title.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  
  body.appendParagraph(""); // Spacing
  
  // Add student name
  const namePara = body.appendParagraph(`Student Name: ${name}`);
  namePara.setBold(true);
  namePara.setFontSize(14);
  
  body.appendParagraph(""); // Spacing
  
  // Add submission status section
  const statusHeader = body.appendParagraph("Submission Status:");
  statusHeader.setHeading(DocumentApp.ParagraphHeading.HEADING2);
  
  // SQL Status
  const sqlPara = body.appendParagraph(`• SQL: ${sqlStatus}`);
  sqlPara.setFontSize(12);
  if (sqlStatus !== "Cleared") {
    sqlPara.setForegroundColor("#CC0000"); // Red for non-cleared
  } else {
    sqlPara.setForegroundColor("#008000"); // Green for cleared
  }
  
  // Excel Status
  const excelPara = body.appendParagraph(`• Excel: ${excelStatus}`);
  excelPara.setFontSize(12);
  if (excelStatus !== "Cleared") {
    excelPara.setForegroundColor("#CC0000");
  } else {
    excelPara.setForegroundColor("#008000");
  }
  
  // Power BI Status
  const powerBiPara = body.appendParagraph(`• Power BI: ${powerBiStatus}`);
  powerBiPara.setFontSize(12);
  if (powerBiStatus !== "Cleared") {
    powerBiPara.setForegroundColor("#CC0000");
  } else {
    powerBiPara.setForegroundColor("#008000");
  }
  
  body.appendParagraph(""); // Spacing
  
  // Add overall summary
  const summaryPara = body.appendParagraph(`Overall Number of Cleared Submissions: ${numCleared} out of 3`);
  summaryPara.setBold(true);
  summaryPara.setFontSize(13);
  
  body.appendParagraph(""); // Spacing
  
  // Add footer note
  const footerPara = body.appendParagraph("If you believe any status is incorrect, please reply to the email with supporting details.");
  footerPara.setFontSize(10);
  footerPara.setItalic(true);
  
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
 * Sends email with PDF attachment
 */
function sendEmail(email, name, pdfBlob) {
  const subject = "Your Data School Submission Status – PDF Report Attached";
  
  const body = `Hi ${name},

Please find attached your Submission Status Report for SQL, Excel, and Power BI. The PDF shows your current status for each track and the overall number cleared. Any blank status appears as "Submission missing."

What to do next:
• If any item shows "Submission missing" or any other status outside of "Cleared," kindly submit or resubmit so we can update your record and issue the certificates.
• If everything is cleared, no action is required—well done!

If you believe any status is incorrect, reply to this email with details (e.g., submission link/date), and we'll review and update.

Thank you for your prompt attention.

Warm regards,
Data School Team`;
  
  // Send the email with PDF attachment
  MailApp.sendEmail({
    to: email,
    subject: subject,
    body: body,
    attachments: [pdfBlob]
  });
}

/**
 * Creates a menu in Google Sheets for easy access
 */
function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu('📧 Email Reports')
      .addItem('Send Submission Reports', 'sendSubmissionReports')
      .addToUi();
}