function consolidatePortfolioSubmissions() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  
  // Define source sheets
  const sqlSheet = ss.getSheetByName('SQL');
  const excelSheet = ss.getSheetByName('EXCEL');
  const powerBiSheet = ss.getSheetByName('Power BI');
  const countSheet = ss.getSheetByName('Portfolio Submission count');
  
  // Check if all sheets exist
  if (!sqlSheet || !excelSheet || !powerBiSheet || !countSheet) {
    SpreadsheetApp.getUi().alert('Error: One or more sheets not found. Please check sheet names.');
    return;
  }
  
  // Get data from each sheet (assuming headers are in row 1)
  const sqlData = sqlSheet.getDataRange().getValues();
  const excelData = excelSheet.getDataRange().getValues();
  const powerBiData = powerBiSheet.getDataRange().getValues();
  
  // Find column indices (assuming row 1 has headers)
  const sqlHeaders = sqlData[0];
  const excelHeaders = excelData[0];
  const powerBiHeaders = powerBiData[0];
  
  // Helper function to find column index
  function findColumnIndex(headers, columnName) {
    return headers.findIndex(h => h.toString().toLowerCase().includes(columnName.toLowerCase()));
  }
  
  // Get column indices for each sheet
  const sqlNameCol = findColumnIndex(sqlHeaders, 'name');
  const sqlEmailCol = findColumnIndex(sqlHeaders, 'email');
  const sqlStatusCol = findColumnIndex(sqlHeaders, 'status');
  
  const excelNameCol = findColumnIndex(excelHeaders, 'name');
  const excelEmailCol = findColumnIndex(excelHeaders, 'email');
  const excelStatusCol = findColumnIndex(excelHeaders, 'status');
  
  const powerBiNameCol = findColumnIndex(powerBiHeaders, 'name');
  const powerBiEmailCol = findColumnIndex(powerBiHeaders, 'email');
  const powerBiStatusCol = findColumnIndex(powerBiHeaders, 'status');
  
  // Create a map to store consolidated data by email
  const dataMap = new Map();
  
  // Helper function to process sheet data
  function processSheetData(data, nameCol, emailCol, statusCol, sheetName) {
    for (let i = 1; i < data.length; i++) { // Skip header row
      const email = data[i][emailCol]?.toString().trim().toLowerCase();
      const name = data[i][nameCol]?.toString().trim();
      const status = data[i][statusCol]?.toString().trim();
      
      if (email) { // Only process if email exists
        if (!dataMap.has(email)) {
          dataMap.set(email, {
            name: name,
            email: data[i][emailCol]?.toString().trim(), // Original case
            sqlStatus: '',
            excelStatus: '',
            powerBiStatus: ''
          });
        }
        
        // Update status for the specific sheet
        const entry = dataMap.get(email);
        if (sheetName === 'SQL') entry.sqlStatus = status;
        if (sheetName === 'EXCEL') entry.excelStatus = status;
        if (sheetName === 'Power BI') entry.powerBiStatus = status;
      }
    }
  }
  
  // Process all three sheets
  processSheetData(sqlData, sqlNameCol, sqlEmailCol, sqlStatusCol, 'SQL');
  processSheetData(excelData, excelNameCol, excelEmailCol, excelStatusCol, 'EXCEL');
  processSheetData(powerBiData, powerBiNameCol, powerBiEmailCol, powerBiStatusCol, 'Power BI');
  
  // Prepare output data
  const outputData = [['Name', 'Email', 'Status for SQL', 'Status for EXCEL', 'Status for Power BI', 'Number of Cleared']];
  
  let totalCleared = 0;
  
  // Convert map to array and calculate cleared count
  dataMap.forEach((entry) => {
    let clearedCount = 0;
    if (entry.sqlStatus.toLowerCase() === 'cleared') clearedCount++;
    if (entry.excelStatus.toLowerCase() === 'cleared') clearedCount++;
    if (entry.powerBiStatus.toLowerCase() === 'cleared') clearedCount++;
    
    totalCleared += clearedCount;
    
    outputData.push([
      entry.name,
      entry.email,
      entry.sqlStatus,
      entry.excelStatus,
      entry.powerBiStatus,
      clearedCount
    ]);
  });
  
  // Clear existing data in count sheet
  countSheet.clear();
  
  // Write consolidated data
  countSheet.getRange(1, 1, outputData.length, outputData[0].length).setValues(outputData);
  
  // Format headers
  countSheet.getRange(1, 1, 1, outputData[0].length)
    .setFontWeight('bold')
    .setBackground('#4a86e8')
    .setFontColor('white');
  
  // Add summary section
  const summaryStartRow = outputData.length + 3;
  countSheet.getRange(summaryStartRow, 1).setValue('SUMMARY');
  countSheet.getRange(summaryStartRow, 1).setFontWeight('bold').setFontSize(12);
  
  countSheet.getRange(summaryStartRow + 1, 1).setValue('Total Cleared Submissions:');
  countSheet.getRange(summaryStartRow + 1, 2).setValue(totalCleared);
  countSheet.getRange(summaryStartRow + 1, 2).setFontWeight('bold').setBackground('#b6d7a8');
  
  countSheet.getRange(summaryStartRow + 2, 1).setValue('Total Students:');
  countSheet.getRange(summaryStartRow + 2, 2).setValue(dataMap.size);
  
  // Auto-resize columns
  countSheet.autoResizeColumns(1, outputData[0].length);
  
  SpreadsheetApp.getUi().alert('Success! Portfolio submissions consolidated.\n\nTotal Cleared: ' + totalCleared + '\nTotal Students: ' + dataMap.size);
}