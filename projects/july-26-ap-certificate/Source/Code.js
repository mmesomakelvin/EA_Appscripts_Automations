var JULY26_PDF_MIME = 'application/pdf';

var JULY26_BOILERPLATE_WORDS = new Set([
  'academy',
  'analyst',
  'assessment',
  'candidate',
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
  'review',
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

function july26LevenshteinDistance_(left, right) {
  var a = String(left || '');
  var b = String(right || '');
  var matrix = [];
  var i;
  var j;

  for (i = 0; i <= a.length; i++) {
    matrix[i] = [];
    matrix[i][0] = i;
  }
  for (j = 0; j <= b.length; j++) matrix[0][j] = j;

  for (i = 1; i <= a.length; i++) {
    for (j = 1; j <= b.length; j++) {
      matrix[i][j] = Math.min(
        matrix[i][j - 1] + 1,
        matrix[i - 1][j] + 1,
        matrix[i - 1][j - 1] +
          (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1)
      );
      if (
        i > 1 &&
        j > 1 &&
        a.charAt(i - 1) === b.charAt(j - 2) &&
        a.charAt(i - 2) === b.charAt(j - 1)
      ) {
        matrix[i][j] = Math.min(matrix[i][j], matrix[i - 2][j - 2] + 1);
      }
    }
  }

  return matrix[a.length][b.length];
}

function july26TokenSimilarity_(left, right) {
  var longest = Math.max(left.length, right.length);
  if (!longest) return 1;
  return 1 - july26LevenshteinDistance_(left, right) / longest;
}

function july26NameSimilarity_(participantName, fileName) {
  var participantTokens = july26NormalizeName_(participantName).split(' ').filter(Boolean);
  var fileTokens = july26NormalizeName_(fileName).split(' ').filter(Boolean);
  if (participantTokens.length < 2 || fileTokens.length < 2) return 0;
  if (july26NameKey_(participantName) === july26NameKey_(fileName)) return 1;

  var shorter = participantTokens.length <= fileTokens.length
    ? participantTokens.slice()
    : fileTokens.slice();
  var available = participantTokens.length <= fileTokens.length
    ? fileTokens.slice()
    : participantTokens.slice();
  var total = 0;

  for (var i = 0; i < shorter.length; i++) {
    var bestIndex = -1;
    var bestScore = 0;
    for (var j = 0; j < available.length; j++) {
      var score = july26TokenSimilarity_(shorter[i], available[j]);
      if (score > bestScore) {
        bestScore = score;
        bestIndex = j;
      }
    }
    if (bestIndex < 0 || bestScore < 0.78) return 0;
    total += bestScore;
    available.splice(bestIndex, 1);
  }

  var average = total / shorter.length;
  var coverage = shorter.length /
    Math.max(participantTokens.length, fileTokens.length);
  if (average < 0.88) return 0;
  return average * (0.92 + 0.08 * coverage);
}

function july26BestTwo_(scores) {
  var ranked = scores
    .map(function (score, index) { return { index: index, score: score }; })
    .sort(function (left, right) {
      if (right.score !== left.score) return right.score - left.score;
      return left.index - right.index;
    });
  return {
    first: ranked[0] || { index: -1, score: 0 },
    second: ranked[1] || { index: -1, score: 0 }
  };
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
  var participantList = participants || [];
  var participantGroups = july26GroupByKey_(participantList, function (item) {
    return july26NameKey_(item.name);
  });
  var fileGroups = july26GroupByKey_(pdfs, function (item) {
    return july26NameKey_(item.name);
  });
  var matchedFilesByParticipant = Object.create(null);
  var usedFileIds = new Set();
  var counts = { matched: 0, notSure: 0, preserved: 0, unused: 0 };
  var rows = [];
  var assignments = [];

  participantList.forEach(function (participant, participantIndex) {
    if (String(participant.existingFeedback || '').trim()) return;
    var key = july26NameKey_(participant.name);
    var sameNameParticipants = participantGroups[key] || [];
    var sameNameFiles = fileGroups[key] || [];
    if (key && sameNameParticipants.length === 1 && sameNameFiles.length === 1) {
      matchedFilesByParticipant[participantIndex] = {
        file: sameNameFiles[0],
        score: 1,
        reason: 'Unique normalized name match'
      };
      usedFileIds.add(sameNameFiles[0].id);
    }
  });

  var remainingFiles = pdfs.filter(function (file) {
    return !usedFileIds.has(file.id);
  });
  var remainingParticipantIndexes = [];
  participantList.forEach(function (participant, participantIndex) {
    if (!matchedFilesByParticipant[participantIndex]) {
      remainingParticipantIndexes.push(participantIndex);
    }
  });

  var fuzzyScores = remainingParticipantIndexes.map(function (participantIndex) {
    return remainingFiles.map(function (file) {
      return july26NameSimilarity_(participantList[participantIndex].name, file.name);
    });
  });
  var participantBest = fuzzyScores.map(july26BestTwo_);
  var fileBest = remainingFiles.map(function (file, fileIndex) {
    return july26BestTwo_(fuzzyScores.map(function (scores) {
      return scores[fileIndex];
    }));
  });

  remainingParticipantIndexes.forEach(function (participantIndex, matrixRow) {
    var participant = participantList[participantIndex];
    if (String(participant.existingFeedback || '').trim()) return;

    var best = participantBest[matrixRow];
    if (best.first.index < 0 || best.first.score < 0.90) return;

    var reverse = fileBest[best.first.index];
    var participantMargin = best.first.score - best.second.score;
    var fileMargin = reverse.first.score - reverse.second.score;
    if (
      reverse.first.index !== matrixRow ||
      participantMargin < 0.04 ||
      fileMargin < 0.04
    ) {
      return;
    }

    var file = remainingFiles[best.first.index];
    matchedFilesByParticipant[participantIndex] = {
      file: file,
      score: best.first.score,
      reason: 'Unique fuzzy name match (' + Math.round(best.first.score * 100) + '%)'
    };
    usedFileIds.add(file.id);
  });

  participantList.forEach(function (participant, participantIndex) {
    var key = july26NameKey_(participant.name);
    var preserved = String(participant.existingFeedback || '').trim();
    var match = matchedFilesByParticipant[participantIndex];
    var matched = Boolean(match);
    var candidates = matched ? [match.file] : [];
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
        ? match.reason
        : july26MatchReason_(
          key,
          (participantGroups[key] || []).length,
          (fileGroups[key] || []).length
        );

    if (preserved) {
      counts.preserved++;
    } else if (matched) {
      counts.matched++;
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
var JULY26_TEST_SHEET = 'Certificate Send Test';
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
var JULY26_TEST_EMAILS = {
  attendanceOnly: 'victoriaobiokwu1@gmail.com',
  proficiencyOnly: 'mmesomakelvin@gmail.com',
  both: 'ogehuzezi@gmail.com'
};

function july26IsYes_(value) {
  return String(value || '').trim().toUpperCase() === 'YES';
}

function july26EscapeHtml_(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function july26DisplayTrack_(track) {
  var value = String(track || '').trim();
  if (/finance/i.test(value)) return 'School of Finance';
  if (/management|consult/i.test(value)) return 'School of Management Consulting';
  return value || 'Global Analyst Program';
}

function july26PrepareCertificateMessage_(record) {
  record = record || {};
  var name = String(record.name || '').trim() || 'Participant';
  var track = july26DisplayTrack_(record.track);
  var documents = [];
  var wantsAttendance = july26IsYes_(record.completion);
  var wantsProficiency = july26IsYes_(record.proficiency);
  var attendanceUrl = String(record.attendanceUrl || '').trim();
  var proficiencyUrl = String(record.proficiencyUrl || '').trim();
  var feedbackUrl = String(record.feedbackUrl || '').trim();

  if (wantsAttendance && !attendanceUrl) {
    return { eligible: false, skipReason: 'Certificate of Attendance PDF is missing.', documents: [] };
  }
  if (wantsProficiency && !proficiencyUrl) {
    return { eligible: false, skipReason: 'Certificate of Proficiency PDF is missing.', documents: [] };
  }
  if ((wantsAttendance || wantsProficiency) && !feedbackUrl) {
    return { eligible: false, skipReason: 'Personalized Feedback Report PDF is missing.', documents: [] };
  }
  if (!wantsAttendance && !wantsProficiency && !feedbackUrl) {
    return { eligible: false, skipReason: 'No certificate or Feedback PDF is available.', documents: [] };
  }

  if (wantsAttendance) {
    documents.push({
      label: 'Certificate of Attendance',
      url: attendanceUrl,
      attachmentName: name + ' - Certificate of Attendance.pdf'
    });
  }
  if (wantsProficiency) {
    documents.push({
      label: 'Certificate of Proficiency',
      url: proficiencyUrl,
      attachmentName: name + ' - Certificate of Proficiency.pdf'
    });
  }
  if (feedbackUrl) {
    documents.push({
      label: 'Personalized Feedback Report',
      url: feedbackUrl,
      attachmentName: name + ' - Personalized Feedback Report.pdf'
    });
  }

  var hasCertificate = wantsAttendance || wantsProficiency;
  var subject = hasCertificate
    ? 'Your July 2026 Global Analyst Program Certificate' + (wantsAttendance && wantsProficiency ? 's' : '')
    : 'Your July 2026 Global Analyst Program Feedback Report';
  var labels = documents.map(function (document) { return document.label; });
  var listText = labels.map(function (label) { return '- ' + label; }).join('\n');
  var listHtml = labels.map(function (label) {
    return '<li>' + july26EscapeHtml_(label) + '</li>';
  }).join('');
  var body = 'Dear ' + name + ',\n\n' +
    'Congratulations on completing your learning journey in the July 2026 EduBridge Academy Global Analyst Program. ' +
    'Your school is ' + track + '.\n\n' +
    'Attached to this email:\n' + listText + '\n\n' +
    'Please reply to this email if your name or any document detail needs correction.\n\n' +
    'Kind regards,\nEduBridge Academy Team';
  var htmlBody = '<p>Dear ' + july26EscapeHtml_(name) + ',</p>' +
    '<p>Congratulations on completing your learning journey in the <strong>July 2026 EduBridge Academy Global Analyst Program</strong>. ' +
    'Your school is <strong>' + july26EscapeHtml_(track) + '</strong>.</p>' +
    '<p>Attached to this email:</p><ul>' + listHtml + '</ul>' +
    '<p>Please reply to this email if your name or any document detail needs correction.</p>' +
    '<p>Kind regards,<br>EduBridge Academy Team</p>';

  return {
    eligible: true,
    skipReason: '',
    subject: subject,
    body: body,
    htmlBody: htmlBody,
    documents: documents
  };
}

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

function july26ApplyReviewSheet_(spreadsheet) {
  var review = spreadsheet.getSheetByName(JULY26_REVIEW_SHEET);
  if (!review) throw new Error('Run Preview Feedback PDF Matches first.');

  var values = review.getDataRange().getDisplayValues();
  var headers = values[0] || [];
  var tabIndex = july26HeaderIndex_(headers, 'Participant Tab');
  var rowIndex = july26HeaderIndex_(headers, 'Participant Row');
  var urlIndex = july26HeaderIndex_(headers, 'PDF URL');
  var statusIndex = july26HeaderIndex_(headers, 'Match Status');
  var feedbackColumns = Object.create(null);
  var counts = { matched: 0, notSure: 0, preserved: 0, unused: 0 };

  JULY26_PARTICIPANT_TABS.forEach(function (tabName) {
    var participantSheet = spreadsheet.getSheetByName(tabName);
    var participantHeaders = participantSheet
      .getRange(1, 1, 1, participantSheet.getLastColumn())
      .getDisplayValues()[0];
    feedbackColumns[tabName] = july26HeaderIndex_(participantHeaders, 'Feedback') + 1;
  });

  values.slice(1).forEach(function (row) {
    var tabName = String(row[tabIndex] || '').trim();
    var participantRow = Number(row[rowIndex]);
    var pdfUrl = String(row[urlIndex] || '').trim();
    var status = String(row[statusIndex] || '').trim().toLowerCase();

    if (!tabName || !participantRow) {
      if (pdfUrl) counts.unused++;
      return;
    }
    if (JULY26_PARTICIPANT_TABS.indexOf(tabName) < 0) return;
    if (status === 'preserved') {
      counts.preserved++;
      return;
    }

    var value = '';
    if (status === 'matched' || status === 'manual match') {
      if (!pdfUrl || /[\r\n]/.test(pdfUrl)) {
        throw new Error(
          'A ' + (status === 'manual match' ? 'Manual Match' : 'Matched') +
          ' row must contain exactly one PDF URL.'
        );
      }
      value = pdfUrl;
      counts.matched++;
    } else if (status === 'not sure') {
      value = 'Not Sure';
      counts.notSure++;
    } else {
      return;
    }

    var participantSheet = spreadsheet.getSheetByName(tabName);
    var feedbackCell = participantSheet.getRange(
      participantRow,
      feedbackColumns[tabName]
    );
    if (!String(feedbackCell.getDisplayValue() || '').trim()) {
      feedbackCell.setValue(value);
    }
  });

  return { counts: counts };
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
  if (!spreadsheet.getSheetByName(JULY26_REVIEW_SHEET)) {
    july26WriteReview_(spreadsheet, july26PrepareResult_(spreadsheet, folder));
  }
  return july26ApplyReviewSheet_(spreadsheet);
}

function july26BuildCertificateTestSheet_(spreadsheet, folder) {
  var matchedFeedbackByRow = Object.create(null);
  if (folder) {
    july26PrepareResult_(spreadsheet, folder).assignments.forEach(function (assignment) {
      var value = String(assignment.value || '').trim();
      if (value && value.toLowerCase() !== 'not sure') {
        matchedFeedbackByRow[assignment.tabName + ':' + assignment.rowNumber] = value;
      }
    });
  }

  var candidates = [];
  JULY26_PARTICIPANT_TABS.forEach(function (tabName) {
    var source = spreadsheet.getSheetByName(tabName);
    if (!source) throw new Error('Required tab not found: ' + tabName);
    var values = source.getDataRange().getDisplayValues();
    if (!values.length) throw new Error('Required header row is missing in ' + tabName + '.');
    var headers = values[0];
    var nameIndex = july26HeaderIndex_(headers, 'Name');
    var trackIndex = july26HeaderIndex_(headers, 'Track');
    var attendanceIndex = july26HeaderIndex_(headers, 'Attendance Certificate');
    var completionIndex = july26HeaderIndex_(headers, 'Completion');
    var proficiencyStatusIndex = july26HeaderIndex_(headers, 'Proficiency');
    var proficiencyIndex = july26HeaderIndex_(headers, 'Proficiency Certificate');
    var feedbackIndex = july26HeaderIndex_(headers, 'Feedback');

    values.slice(1).forEach(function (row, index) {
      var rowNumber = index + 2;
      var completion = String(row[completionIndex] || '').trim().toUpperCase();
      var proficiency = String(row[proficiencyStatusIndex] || '').trim().toUpperCase();
      var attendanceUrl = completion === 'YES' ? String(row[attendanceIndex] || '').trim() : '';
      var proficiencyUrl = proficiency === 'YES' ? String(row[proficiencyIndex] || '').trim() : '';
      var feedbackUrl = String(row[feedbackIndex] || '').trim() ||
        matchedFeedbackByRow[tabName + ':' + rowNumber] || '';
      if (!feedbackUrl || feedbackUrl.toLowerCase() === 'not sure') return;
      if (completion === 'YES' && !attendanceUrl) return;
      if (proficiency === 'YES' && !proficiencyUrl) return;
      candidates.push({
        tabName: tabName,
        name: String(row[nameIndex] || '').trim(),
        track: String(row[trackIndex] || '').trim() ||
          (tabName === 'Finance' ? 'School of Finance' : 'School of Management Consulting'),
        completion: completion,
        attendanceUrl: attendanceUrl,
        proficiency: proficiency,
        proficiencyUrl: proficiencyUrl,
        feedbackUrl: feedbackUrl
      });
    });
  });

  function selectCandidate(tabName, completion, proficiency) {
    return candidates.find(function (candidate) {
      return candidate.tabName === tabName &&
        candidate.completion === completion &&
        candidate.proficiency === proficiency;
    }) || null;
  }

  var selected = {
    attendanceOnly: selectCandidate('Management Consulting', 'YES', 'NO'),
    proficiencyOnly: selectCandidate('Finance', 'NO', 'YES'),
    both: selectCandidate('Finance', 'YES', 'YES')
  };

  function makeTestRow(scenarioKey, scenarioLabel) {
    var candidate = selected[scenarioKey];
    if (!candidate) return null;
    return [
      JULY26_TEST_EMAILS[scenarioKey],
      candidate.name,
      candidate.track,
      candidate.completion,
      candidate.attendanceUrl,
      candidate.proficiency,
      candidate.proficiencyUrl,
      candidate.feedbackUrl,
      scenarioLabel,
      '',
      ''
    ];
  }

  var outputRows = [
    makeTestRow('attendanceOnly', 'Certificate of Attendance + Feedback'),
    makeTestRow('proficiencyOnly', 'Certificate of Proficiency + Feedback'),
    makeTestRow('both', 'Both certificates + Feedback')
  ].filter(Boolean);
  var sheet = spreadsheet.getSheetByName(JULY26_TEST_SHEET);
  if (!sheet) sheet = spreadsheet.insertSheet(JULY26_TEST_SHEET);

  sheet.clearContents();
  sheet
    .getRange(1, 1, 1, JULY26_TEST_HEADERS.length)
    .setValues([JULY26_TEST_HEADERS])
    .setFontWeight('bold');
  if (outputRows.length) {
    sheet
      .getRange(2, 1, outputRows.length, JULY26_TEST_HEADERS.length)
      .setValues(outputRows);
  }
  sheet.setFrozenRows(1);
  sheet.autoResizeColumns(1, JULY26_TEST_HEADERS.length);

  return {
    counts: {
      attendanceOnly: selected.attendanceOnly ? 1 : 0,
      proficiencyOnly: selected.proficiencyOnly ? 1 : 0,
      both: selected.both ? 1 : 0,
      total: outputRows.length
    }
  };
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
    .addItem(
      'Build Certificate Send Test Sheet',
      'buildJuly26CertificateTestSheet'
    )
    .addToUi();
}

function previewJuly26FeedbackPdfMatches() {
  return july26RunLocked_('Feedback PDF preview complete.', july26Preview_);
}

function applyJuly26FeedbackLinks() {
  return july26RunLocked_('Feedback links applied.', july26Apply_);
}

function buildJuly26CertificateTestSheet() {
  var ui = SpreadsheetApp.getUi();
  var lock = LockService.getScriptLock();

  if (!lock.tryLock(30000)) {
    ui.alert('Another July 26 certificate operation is active. Try again shortly.');
    return null;
  }

  try {
    var spreadsheet = SpreadsheetApp.openById(JULY26_SPREADSHEET_ID);
    var folder = DriveApp.getFolderById(JULY26_FOLDER_ID);
    var result = july26BuildCertificateTestSheet_(spreadsheet, folder);
    ui.alert(
      'Certificate Send Test sheet rebuilt from Finance.\n' +
      'Attendance only: ' + result.counts.attendanceOnly + '\n' +
      'Proficiency only: ' + result.counts.proficiencyOnly + '\n' +
      'Both certificates: ' + result.counts.both + '\n' +
      'Total test participants: ' + result.counts.total
    );
    return result;
  } catch (error) {
    ui.alert('Certificate test-sheet setup stopped: ' + error.message);
    throw error;
  } finally {
    lock.releaseLock();
  }
}
