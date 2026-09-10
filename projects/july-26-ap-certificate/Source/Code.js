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

var JULY26_PROGRAM_PERIOD = 'July 2026';
var JULY26_PROGRAM_NAME = 'Analyst Program';
var JULY26_SIGNOFF = 'The Analyst Program Team';
var JULY26_CONTACT_PHONE = '07030146818';
var JULY26_REGISTRATION_SCHOOLS = [
  'School of Finance',
  'School of Management Consulting'
];
var JULY26_REGISTRATION_LINKS = {
  'School of Finance': 'https://bit.ly/3SjOT97',
  'School of Management Consulting': 'https://bit.ly/3SW3QyA'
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
  return value;
}

function july26RegistrationBlock_() {
  var text = ['Registration Links:'];
  var html = ['Registration Links:'];

  JULY26_REGISTRATION_SCHOOLS.forEach(function (school) {
    var link = JULY26_REGISTRATION_LINKS[school];
    text.push(school + ': ' + link);
    html.push(
      july26EscapeHtml_(school) + ': <a href="' + july26EscapeHtml_(link) + '">'
        + july26EscapeHtml_(link) + '</a>'
    );
  });

  text.push('Contact: ' + JULY26_CONTACT_PHONE);
  html.push('Contact: ' + july26EscapeHtml_(JULY26_CONTACT_PHONE));

  return {
    text: text.join('\n'),
    html: '<p>' + html.join('<br>') + '</p>'
  };
}

function july26CertificateSentence_(wantsAttendance, wantsProficiency, track) {
  var trackPhrase = track ? 'the ' + track + ' track' : 'the program';

  if (wantsAttendance && wantsProficiency) {
    return 'We are pleased to provide you with both your Attendance Certificate and '
      + 'Proficiency Certificate, which recognize your full participation and mastery of '
      + trackPhrase + '. These certificates reflect your dedication to professional growth '
      + "and the skills you've developed during the program.";
  }
  if (wantsAttendance) {
    return 'We are pleased to provide you with your Attendance Certificate, which recognizes '
      + 'your full participation in ' + trackPhrase + '. This certificate reflects your '
      + "dedication to professional growth and the skills you've developed during the program.";
  }
  return 'We are pleased to provide you with your Proficiency Certificate, which recognizes '
    + 'your mastery of ' + trackPhrase + '. This certificate reflects your dedication to '
    + "professional growth and the skills you've developed during the program.";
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
  var bothCertificates = wantsAttendance && wantsProficiency;
  var certificateSubject = bothCertificates
    ? 'Your Attendance and Proficiency Certificates'
    : wantsAttendance
      ? 'Your Attendance Certificate'
      : 'Your Proficiency Certificate';
  var subject = hasCertificate
    ? 'Congratulations on Completing the ' + JULY26_PROGRAM_NAME + ' - ' + certificateSubject
    : 'Your ' + JULY26_PROGRAM_PERIOD + ' ' + JULY26_PROGRAM_NAME + ' Feedback Report';

  var blocks = [];

  function pushParagraph(text) {
    blocks.push({
      text: text,
      html: '<p>' + july26EscapeHtml_(text) + '</p>'
    });
  }

  pushParagraph(
    'Congratulations on your outstanding achievement in the ' + JULY26_PROGRAM_PERIOD + ' '
      + JULY26_PROGRAM_NAME + '! We are thrilled to recognize your commitment and excellence '
      + 'throughout the program.'
  );

  if (hasCertificate) {
    pushParagraph(july26CertificateSentence_(wantsAttendance, wantsProficiency, track));
  }

  pushParagraph(
    (hasCertificate ? 'We have also prepared a ' : 'We have prepared a ')
      + 'Personalized Feedback Report for you. It reviews your performance across the program '
      + 'and highlights the areas where you performed strongly, along with practical guidance '
      + 'on where to focus next.'
  );

  pushParagraph(
    hasCertificate
      ? 'Your certificate' + (bothCertificates ? 's' : '') + ' and your feedback report are '
        + 'attached to this email. Feel free to share your certificate'
        + (bothCertificates ? 's' : '') + ' on your professional profiles and with your network.'
      : 'Your feedback report is attached to this email.'
  );

  pushParagraph(
    'Thank you for your active participation and remarkable performance. We hope the knowledge '
      + "and skills you've gained will contribute significantly to your professional journey."
  );

  pushParagraph(
    'As we prepare for the next cohort of the program, we would truly appreciate your support '
      + 'in recommending friends, colleagues, or anyone in your network who may benefit from '
      + 'the program.'
  );
  blocks.push(july26RegistrationBlock_());

  pushParagraph(
    'Thank you once again for being a part of the ' + JULY26_PROGRAM_NAME + ' community.'
  );

  var body = 'Dear ' + name + ',\n\n'
    + blocks.map(function (block) { return block.text; }).join('\n\n')
    + '\n\nBest regards,\n' + JULY26_SIGNOFF;
  var htmlBody = '<p>Dear ' + july26EscapeHtml_(name) + ',</p>'
    + blocks.map(function (block) { return block.html; }).join('')
    + '<p>Best regards,<br>' + july26EscapeHtml_(JULY26_SIGNOFF) + '</p>';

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
    .addItem(
      'Send Certificate Test Emails',
      'sendJuly26CertificateTestEmails'
    )
    .addItem(
      'Approve Test and Enable Live Sending',
      'approveJuly26CertificateLiveSending'
    )
    .addItem(
      'Send Live Certificate Emails',
      'sendJuly26CertificateLiveEmails'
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

var JULY26_TEST_ALLOWLIST = [
  'victoriaobiokwu1@gmail.com',
  'mmesomakelvin@gmail.com',
  'ogehuzezi@gmail.com'
];
var JULY26_STATUS_HEADER = 'Certificate Email Status';
var JULY26_SENT_AT_HEADER = 'Certificate Email Sent At';
var JULY26_ATTENDANCE_HEADERS = ['Certificate of Attendance', 'Attendance Certificate'];
var JULY26_PROFICIENCY_HEADERS = ['Certificate of Proficiency', 'Proficiency Certificate'];
var JULY26_LIVE_PROPERTY = 'JULY26_CERTIFICATE_LIVE_ENABLED';
var JULY26_LIVE_CONFIRMATION = 'SEND JULY 2026 CERTIFICATES';
var JULY26_QUOTA_RESERVE = 1;
var JULY26_SENDER_NAME = 'EduBridge Academy';

function july26FindHeader_(headers, names) {
  var wanted = names.map(function (name) {
    return String(name).trim().toLowerCase();
  });
  for (var index = 0; index < headers.length; index++) {
    var header = String(headers[index] == null ? '' : headers[index]).trim().toLowerCase();
    if (wanted.indexOf(header) !== -1) return index;
  }
  return -1;
}

function july26RequireHeader_(headers, names, sheetName) {
  var index = july26FindHeader_(headers, names);
  if (index === -1) {
    throw new Error('Required "' + names[0] + '" header not found in ' + sheetName + '.');
  }
  return index;
}

function july26EnsureStatusColumns_(sheet) {
  var headers = sheet
    .getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1))
    .getDisplayValues()[0];
  var statusIndex = july26FindHeader_(headers, [JULY26_STATUS_HEADER]);
  var sentAtIndex = july26FindHeader_(headers, [JULY26_SENT_AT_HEADER]);
  var nextColumn = headers.length;

  if (statusIndex === -1) {
    statusIndex = nextColumn;
    sheet.getRange(1, statusIndex + 1).setValue(JULY26_STATUS_HEADER);
    nextColumn++;
  }
  if (sentAtIndex === -1) {
    sentAtIndex = nextColumn;
    sheet.getRange(1, sentAtIndex + 1).setValue(JULY26_SENT_AT_HEADER);
  }

  return { statusColumn: statusIndex + 1, sentAtColumn: sentAtIndex + 1 };
}

function july26ExtractDriveFileId_(url) {
  var value = String(url == null ? '' : url).trim();
  if (!value) return '';
  var byPath = /\/d\/([a-zA-Z0-9_-]{10,})/.exec(value);
  if (byPath) return byPath[1];
  var byQuery = /[?&]id=([a-zA-Z0-9_-]{10,})/.exec(value);
  if (byQuery) return byQuery[1];
  return '';
}

function july26LoadPdfAttachment_(document, driveApp) {
  var fileId = july26ExtractDriveFileId_(document.url);
  if (!fileId) {
    throw new Error(document.label + ' link is not a valid Google Drive file URL.');
  }

  var file;
  try {
    file = driveApp.getFileById(fileId);
  } catch (error) {
    throw new Error(document.label + ' file could not be opened: ' + error.message);
  }

  if (file.getMimeType() !== JULY26_PDF_MIME) {
    throw new Error(document.label + ' file is not a PDF.');
  }

  var blob = file.getBlob();
  blob.setName(document.attachmentName);
  return blob;
}

function july26FormatTimestamp_(services) {
  return services.utilities.formatDate(new Date(), 'Africa/Lagos', 'yyyy-MM-dd HH:mm:ss');
}

function july26IsProtectedStatus_(value) {
  var status = String(value == null ? '' : value).trim().toUpperCase();
  return status.indexOf('SENDING') === 0
    || status.indexOf('SENT') === 0
    || status.indexOf('FAILED') === 0;
}

function july26TrackByName_(spreadsheet) {
  var tracks = Object.create(null);
  JULY26_PARTICIPANT_TABS.forEach(function (tabName) {
    var sheet = spreadsheet.getSheetByName(tabName);
    if (!sheet) return;
    var values = sheet.getDataRange().getDisplayValues();
    if (values.length < 2) return;
    var nameIndex = july26FindHeader_(values[0], ['Name']);
    var trackIndex = july26FindHeader_(values[0], ['Track']);
    if (nameIndex === -1) return;
    values.slice(1).forEach(function (row) {
      var key = july26NameKey_(row[nameIndex]);
      if (!key) return;
      var track = trackIndex === -1 ? tabName : String(row[trackIndex] || '').trim() || tabName;
      if (!tracks[key]) tracks[key] = track;
    });
  });
  return tracks;
}

function july26ReadSendRows_(sheet, options) {
  var settings = options || {};
  var values = sheet.getDataRange().getDisplayValues();
  if (values.length < 2) return [];

  var headers = values[0];
  var sheetName = sheet.getName();
  var emailIndex = july26RequireHeader_(headers, ['Email address'], sheetName);
  var nameIndex = july26RequireHeader_(headers, ['Name'], sheetName);
  var feedbackIndex = july26RequireHeader_(headers, ['Feedback'], sheetName);
  var trackIndex = july26FindHeader_(headers, ['Track']);
  var completionIndex = july26FindHeader_(headers, ['Completion']);
  var proficiencyIndex = july26FindHeader_(headers, ['Proficiency']);
  var attendanceUrlIndex = july26FindHeader_(headers, JULY26_ATTENDANCE_HEADERS);
  var proficiencyUrlIndex = july26FindHeader_(headers, JULY26_PROFICIENCY_HEADERS);
  var columns = july26EnsureStatusColumns_(sheet);
  var tracks = settings.tracks || Object.create(null);

  return values.slice(1).map(function (row, index) {
    var attendanceUrl = attendanceUrlIndex === -1
      ? ''
      : String(row[attendanceUrlIndex] || '').trim();
    var proficiencyUrl = proficiencyUrlIndex === -1
      ? ''
      : String(row[proficiencyUrlIndex] || '').trim();
    var wantsAttendance = completionIndex === -1
      ? Boolean(attendanceUrl)
      : july26IsYes_(row[completionIndex]);
    var wantsProficiency = proficiencyIndex === -1
      ? Boolean(proficiencyUrl)
      : july26IsYes_(row[proficiencyIndex]);
    var name = String(row[nameIndex] || '').trim();
    var track = trackIndex === -1 ? '' : String(row[trackIndex] || '').trim();
    if (!track) track = tracks[july26NameKey_(name)] || '';

    return {
      rowNumber: index + 2,
      statusColumn: columns.statusColumn,
      sentAtColumn: columns.sentAtColumn,
      status: String(row[columns.statusColumn - 1] || '').trim(),
      record: {
        email: String(row[emailIndex] || '').trim(),
        name: name,
        track: track,
        completion: wantsAttendance ? 'YES' : 'NO',
        attendanceUrl: wantsAttendance ? attendanceUrl : '',
        proficiency: wantsProficiency ? 'YES' : 'NO',
        proficiencyUrl: wantsProficiency ? proficiencyUrl : '',
        feedbackUrl: String(row[feedbackIndex] || '').trim()
      }
    };
  });
}

function july26DeliverRows_(sheet, rows, services, options) {
  var settings = options || {};
  var allowlist = settings.allowlist || null;
  var counts = { sent: 0, skipped: 0, failed: 0, cancelled: false };
  var remaining = services.mailApp.getRemainingDailyQuota();
  var quotaStopped = false;

  rows.forEach(function (row) {
    if (quotaStopped) {
      counts.skipped++;
      return;
    }
    if (july26IsProtectedStatus_(row.status)) {
      counts.skipped++;
      return;
    }

    var message = july26PrepareCertificateMessage_(row.record);
    if (!message.eligible) {
      counts.skipped++;
      return;
    }
    if (remaining - JULY26_QUOTA_RESERVE <= 0) {
      quotaStopped = true;
      counts.skipped++;
      return;
    }

    var statusCell = sheet.getRange(row.rowNumber, row.statusColumn);
    var sentAtCell = sheet.getRange(row.rowNumber, row.sentAtColumn);

    try {
      if (allowlist && allowlist.indexOf(row.record.email.toLowerCase()) === -1) {
        throw new Error(
          row.record.email + ' is not on the approved test list.'
        );
      }

      var attachments = message.documents.map(function (document) {
        return july26LoadPdfAttachment_(document, services.driveApp);
      });

      statusCell.setValue('SENDING');
      sentAtCell.setValue('');
      if (typeof SpreadsheetApp !== 'undefined' && SpreadsheetApp.flush) {
        SpreadsheetApp.flush();
      }

      services.mailApp.sendEmail({
        to: row.record.email,
        subject: message.subject,
        body: message.body,
        htmlBody: message.htmlBody,
        name: JULY26_SENDER_NAME,
        attachments: attachments
      });

      statusCell.setValue('SENT');
      sentAtCell.setValue(july26FormatTimestamp_(services));
      counts.sent++;
      remaining--;
    } catch (error) {
      statusCell.setValue('FAILED: ' + error.message);
      counts.failed++;
    }
  });

  return counts;
}

function july26Confirm_(services, message) {
  var ui = services.ui;
  return ui.alert('July 26 Certificates', message, ui.ButtonSet.YES_NO) === ui.Button.YES;
}

function july26CountSendable_(rows) {
  var total = 0;
  rows.forEach(function (row) {
    if (july26IsProtectedStatus_(row.status)) return;
    if (!july26PrepareCertificateMessage_(row.record).eligible) return;
    total++;
  });
  return total;
}

function july26SendCertificateTestEmails_(spreadsheet, services) {
  var sheet = spreadsheet.getSheetByName(JULY26_TEST_SHEET);
  if (!sheet) {
    throw new Error('Run "Build Certificate Send Test Sheet" before sending test emails.');
  }

  var rows = july26ReadSendRows_(sheet, { tracks: july26TrackByName_(spreadsheet) });
  var sendable = july26CountSendable_(rows);
  if (!sendable) {
    return { sent: 0, skipped: rows.length, failed: 0, cancelled: false };
  }

  if (!july26Confirm_(
    services,
    'Send ' + sendable + ' controlled test email(s) to:\n'
      + JULY26_TEST_ALLOWLIST.join('\n')
      + '\n\nNo participant will be emailed. Continue?'
  )) {
    return { sent: 0, skipped: rows.length, failed: 0, cancelled: true };
  }

  return july26DeliverRows_(sheet, rows, services, { allowlist: JULY26_TEST_ALLOWLIST });
}

function july26AssertControlledTestsPassed_(spreadsheet) {
  var sheet = spreadsheet.getSheetByName(JULY26_TEST_SHEET);
  if (!sheet) {
    throw new Error('The Certificate Send Test sheet does not exist yet.');
  }

  var values = sheet.getDataRange().getDisplayValues();
  if (values.length < 2) {
    throw new Error('The Certificate Send Test sheet has no rows to verify.');
  }

  var headers = values[0];
  var emailIndex = july26RequireHeader_(headers, ['Email address'], JULY26_TEST_SHEET);
  var statusIndex = july26FindHeader_(headers, [JULY26_STATUS_HEADER]);
  if (statusIndex === -1) {
    throw new Error('Send the controlled test emails before approving live sending.');
  }

  JULY26_TEST_ALLOWLIST.forEach(function (address) {
    var matches = values.slice(1).filter(function (row) {
      return String(row[emailIndex] || '').trim().toLowerCase() === address;
    });
    if (matches.length !== 1) {
      throw new Error(
        'Expected exactly one Certificate Send Test row for ' + address
          + ' but found ' + matches.length + '.'
      );
    }
    var status = String(matches[0][statusIndex] || '').trim().toUpperCase();
    if (status !== 'SENT') {
      throw new Error(
        'The controlled test email for ' + address + ' is "' + (status || 'blank')
          + '" instead of SENT.'
      );
    }
  });
}

function july26ApproveLiveSending_(spreadsheet, services) {
  july26AssertControlledTestsPassed_(spreadsheet);

  var ui = services.ui;
  var response = ui.prompt(
    'Enable live certificate sending',
    'All three controlled tests are SENT.\n\n'
      + 'Type exactly "' + JULY26_LIVE_CONFIRMATION + '" to unlock live sending.',
    ui.ButtonSet.OK_CANCEL
  );

  if (response.getSelectedButton() !== ui.Button.OK) {
    return { approved: false, reason: 'Approval was cancelled.' };
  }
  if (String(response.getResponseText() || '').trim() !== JULY26_LIVE_CONFIRMATION) {
    return { approved: false, reason: 'The confirmation phrase did not match exactly.' };
  }

  services.properties.setProperty(JULY26_LIVE_PROPERTY, 'true');
  return { approved: true, reason: '' };
}

function july26SendLiveCertificateEmails_(spreadsheet, services) {
  if (String(services.properties.getProperty(JULY26_LIVE_PROPERTY) || '') !== 'true') {
    throw new Error(
      'Live sending is locked. Run "Approve Test and Enable Live Sending" first.'
    );
  }

  var tabs = JULY26_PARTICIPANT_TABS.map(function (tabName) {
    var sheet = spreadsheet.getSheetByName(tabName);
    if (!sheet) throw new Error('Required tab not found: ' + tabName);
    return { sheet: sheet, rows: july26ReadSendRows_(sheet, {}) };
  });

  var sendable = tabs.reduce(function (total, tab) {
    return total + july26CountSendable_(tab.rows);
  }, 0);
  var totalRows = tabs.reduce(function (total, tab) {
    return total + tab.rows.length;
  }, 0);

  if (!sendable) {
    return { sent: 0, skipped: totalRows, failed: 0, cancelled: false };
  }

  if (!july26Confirm_(
    services,
    'LIVE SEND.\n\n' + sendable + ' participant(s) will receive their July 2026 '
      + 'certificates and feedback report.\n\nThis cannot be undone. Continue?'
  )) {
    return { sent: 0, skipped: totalRows, failed: 0, cancelled: true };
  }

  var counts = { sent: 0, skipped: 0, failed: 0, cancelled: false };
  tabs.forEach(function (tab) {
    var tabCounts = july26DeliverRows_(tab.sheet, tab.rows, services, {});
    counts.sent += tabCounts.sent;
    counts.skipped += tabCounts.skipped;
    counts.failed += tabCounts.failed;
  });
  return counts;
}

function july26Services_() {
  return {
    ui: SpreadsheetApp.getUi(),
    driveApp: DriveApp,
    mailApp: MailApp,
    utilities: Utilities,
    properties: PropertiesService.getScriptProperties()
  };
}

function july26RunSendLocked_(heading, action) {
  var ui = SpreadsheetApp.getUi();
  var lock = LockService.getScriptLock();

  if (!lock.tryLock(30000)) {
    ui.alert('Another July 26 certificate operation is active. Try again shortly.');
    return null;
  }

  try {
    var spreadsheet = SpreadsheetApp.openById(JULY26_SPREADSHEET_ID);
    var result = action(spreadsheet, july26Services_());
    if (result && result.cancelled) {
      ui.alert('Cancelled. No email was sent and no status was changed.');
    } else if (result) {
      ui.alert(
        heading + '\n'
          + 'Sent: ' + result.sent + '\n'
          + 'Skipped: ' + result.skipped + '\n'
          + 'Failed: ' + result.failed
      );
    }
    return result;
  } catch (error) {
    ui.alert('July 26 certificate sending stopped: ' + error.message);
    throw error;
  } finally {
    lock.releaseLock();
  }
}

function sendJuly26CertificateTestEmails() {
  return july26RunSendLocked_(
    'Controlled test emails processed.',
    july26SendCertificateTestEmails_
  );
}

function approveJuly26CertificateLiveSending() {
  var ui = SpreadsheetApp.getUi();
  var lock = LockService.getScriptLock();

  if (!lock.tryLock(30000)) {
    ui.alert('Another July 26 certificate operation is active. Try again shortly.');
    return null;
  }

  try {
    var result = july26ApproveLiveSending_(
      SpreadsheetApp.openById(JULY26_SPREADSHEET_ID),
      july26Services_()
    );
    ui.alert(
      result.approved
        ? 'Live sending is now enabled. Use "Send Live Certificate Emails" when ready.'
        : 'Live sending remains locked. ' + result.reason
    );
    return result;
  } catch (error) {
    ui.alert('Live approval stopped: ' + error.message);
    throw error;
  } finally {
    lock.releaseLock();
  }
}

function sendJuly26CertificateLiveEmails() {
  return july26RunSendLocked_(
    'Live certificate emails processed.',
    july26SendLiveCertificateEmails_
  );
}
