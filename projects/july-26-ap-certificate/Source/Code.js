var JULY26_PDF_MIME = 'application/pdf';

var JULY26_BOILERPLATE_WORDS = new Set([
  'academy',
  'analyst',
  'assessment',
  'certificate',
  'consulting',
  'data',
  'edubridge',
  'evaluation',
  'feedback',
  'finance',
  'july',
  'management',
  'performance',
  'program',
  'programme',
  'report',
  'school',
  'scorecard',
  'student',
  '2026',
  '26'
]);

function july26NormalizeName_(value) {
  return String(value == null ? '' : value)
    .replace(/\.pdf$/i, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(function (token) {
      return token && !JULY26_BOILERPLATE_WORDS.has(token);
    })
    .join(' ');
}

function july26NameKey_(value) {
  return july26NormalizeName_(value)
    .split(' ')
    .filter(Boolean)
    .sort()
    .join(' ');
}

function july26GroupByKey_(items, keyFunction) {
  var groups = Object.create(null);
  (items || []).forEach(function (item) {
    var key = keyFunction(item);
    if (!groups[key]) groups[key] = [];
    groups[key].push(item);
  });
  return groups;
}

function july26MatchReason_(key, participantCount, candidateCount) {
  if (!key) return 'Participant name is blank after normalization';
  if (participantCount > 1) return 'More than one participant has this normalized name';
  if (candidateCount > 1) return 'More than one PDF matches this participant name';
  if (candidateCount === 0) return 'No PDF matches this participant name';
  return 'Match is not uniquely safe';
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
    var matched = Boolean(
      key && candidates.length === 1 && sameNameParticipants.length === 1
    );
    var candidateNames = preserved
      ? ''
      : candidates.map(function (file) { return file.name; }).join('\n');
    var candidateUrls = preserved
      ? ''
      : candidates.map(function (file) { return file.url; }).join('\n');
    var value = preserved || (matched ? candidates[0].url : 'Not Sure');
    var status = preserved ? 'Preserved' : matched ? 'Matched' : 'Not Sure';
    var reason = preserved
      ? 'Existing Feedback value preserved'
      : matched
        ? 'Unique normalized name match'
        : july26MatchReason_(key, sameNameParticipants.length, candidates.length);

    if (preserved) {
      counts.preserved++;
    } else if (matched) {
      counts.matched++;
      usedFileIds.add(candidates[0].id);
    } else {
      counts.notSure++;
    }

    assignments.push({
      tabName: participant.tabName,
      rowNumber: participant.rowNumber,
      value: value,
      shouldWrite: !preserved
    });
    rows.push([
      participant.tabName,
      participant.rowNumber,
      participant.name,
      participant.email,
      candidateNames,
      candidateUrls,
      status,
      reason
    ]);
  });

  var unusedFiles = pdfs.filter(function (file) {
    return !usedFileIds.has(file.id);
  });
  counts.unused = unusedFiles.length;

  return {
    rows: rows,
    assignments: assignments,
    counts: counts,
    unusedFiles: unusedFiles
  };
}

var JULY26_SPREADSHEET_ID = '1QWSECQeRX3UriDMVue51XBbs4I_nIcU4olnheEReXug';
var JULY26_FOLDER_ID = '1zVhqM7vpqu5upmbhunnRWtCcc3AnFPua';
var JULY26_PARTICIPANT_TABS = ['Finance', 'Management Consulting'];
var JULY26_REVIEW_SHEET = 'Feedback PDF Match Review';
var JULY26_REVIEW_HEADERS = [
  'Participant Tab',
  'Participant Row',
  'Participant Name',
  'Email',
  'PDF File Name',
  'PDF URL',
  'Match Status',
  'Match Reason'
];

function july26HeaderIndex_(headers, expected) {
  var normalizedExpected = String(expected).trim().toLowerCase();
  var matches = [];

  (headers || []).forEach(function (header, index) {
    if (String(header).trim().toLowerCase() === normalizedExpected) {
      matches.push(index);
    }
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
    if (!values.length) {
      throw new Error('Required header row is missing in ' + tabName + '.');
    }

    var nameIndex = july26HeaderIndex_(values[0], 'Name');
    var emailIndex = july26HeaderIndex_(values[0], 'Email address');
    var feedbackIndex = july26HeaderIndex_(values[0], 'Feedback');

    values.slice(1).forEach(function (row, index) {
      var name = String(row[nameIndex] || '').trim();
      if (!name) return;

      participants.push({
        tabName: tabName,
        rowNumber: index + 2,
        name: name,
        email: String(row[emailIndex] || '').trim(),
        existingFeedback: String(row[feedbackIndex] || '').trim()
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
    files.push({
      id: file.getId(),
      name: file.getName(),
      url: file.getUrl(),
      mimeType: file.getMimeType()
    });
  }

  if (!files.some(function (fileRecord) {
    return fileRecord.mimeType === JULY26_PDF_MIME;
  })) {
    throw new Error('No PDF files were found in the configured Drive folder.');
  }

  return files;
}

function july26BuildReviewRows_(result) {
  var rows = result.rows.map(function (row) { return row.slice(); });

  result.unusedFiles.forEach(function (file) {
    rows.push([
      '',
      '',
      '',
      '',
      file.name,
      file.url,
      'Not Sure',
      'PDF did not receive a unique participant match'
    ]);
  });

  return rows;
}

function july26WriteReview_(spreadsheet, result) {
  var sheet = spreadsheet.getSheetByName(JULY26_REVIEW_SHEET);
  if (!sheet) sheet = spreadsheet.insertSheet(JULY26_REVIEW_SHEET);

  var reviewRows = july26BuildReviewRows_(result);
  sheet.clearContents();
  sheet
    .getRange(1, 1, 1, JULY26_REVIEW_HEADERS.length)
    .setValues([JULY26_REVIEW_HEADERS])
    .setFontWeight('bold');

  if (reviewRows.length) {
    sheet
      .getRange(2, 1, reviewRows.length, JULY26_REVIEW_HEADERS.length)
      .setValues(reviewRows);
  }

  sheet.setFrozenRows(1);
  sheet.autoResizeColumns(1, JULY26_REVIEW_HEADERS.length);
}

function july26ApplyAssignments_(spreadsheet, result) {
  var feedbackColumns = Object.create(null);

  JULY26_PARTICIPANT_TABS.forEach(function (tabName) {
    var sheet = spreadsheet.getSheetByName(tabName);
    var headers = sheet
      .getRange(1, 1, 1, sheet.getLastColumn())
      .getDisplayValues()[0];
    feedbackColumns[tabName] = july26HeaderIndex_(headers, 'Feedback') + 1;
  });

  result.assignments.forEach(function (assignment) {
    if (!assignment.shouldWrite) return;

    var sheet = spreadsheet.getSheetByName(assignment.tabName);
    var cell = sheet.getRange(
      assignment.rowNumber,
      feedbackColumns[assignment.tabName]
    );

    if (!String(cell.getDisplayValue() || '').trim()) {
      cell.setValue(assignment.value);
    }
  });
}

function july26PrepareResult_(spreadsheet, folder) {
  var participants = july26ReadParticipants_(spreadsheet);
  var files = july26ReadPdfFiles_(folder);
  return july26BuildMatches_(participants, files);
}

function july26Preview_(spreadsheet, folder) {
  var result = july26PrepareResult_(spreadsheet, folder);
  july26WriteReview_(spreadsheet, result);
  return result;
}

function july26Apply_(spreadsheet, folder) {
  var result = july26PrepareResult_(spreadsheet, folder);
  july26WriteReview_(spreadsheet, result);
  july26ApplyAssignments_(spreadsheet, result);
  return result;
}

function july26Summary_(heading, result) {
  return heading + '\n' +
    'Matched: ' + result.counts.matched + '\n' +
    'Not Sure: ' + result.counts.notSure + '\n' +
    'Existing Feedback preserved: ' + result.counts.preserved + '\n' +
    'Unused PDFs: ' + result.counts.unused;
}

function july26RunLocked_(heading, action) {
  var ui = SpreadsheetApp.getUi();
  var lock = LockService.getScriptLock();

  if (!lock.tryLock(30000)) {
    ui.alert('Another July 26 certificate matching run is active. Try again shortly.');
    return null;
  }

  try {
    var spreadsheet = SpreadsheetApp.openById(JULY26_SPREADSHEET_ID);
    var folder = DriveApp.getFolderById(JULY26_FOLDER_ID);
    var result = action(spreadsheet, folder);
    ui.alert(july26Summary_(heading, result));
    return result;
  } catch (error) {
    ui.alert('July 26 certificate matching stopped: ' + error.message);
    throw error;
  } finally {
    lock.releaseLock();
  }
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('July 26 Certificates')
    .addItem(
      'Preview Feedback PDF Matches',
      'previewJuly26FeedbackPdfMatches'
    )
    .addItem(
      'Apply Confirmed Feedback Links',
      'applyJuly26FeedbackLinks'
    )
    .addToUi();
}

function previewJuly26FeedbackPdfMatches() {
  return july26RunLocked_('Feedback PDF preview complete.', july26Preview_);
}

function applyJuly26FeedbackLinks() {
  return july26RunLocked_('Feedback links applied.', july26Apply_);
}
