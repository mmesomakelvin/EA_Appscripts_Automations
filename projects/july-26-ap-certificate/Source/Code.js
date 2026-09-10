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
    var candidateNames = candidates.map(function (file) { return file.name; }).join('\n');
    var candidateUrls = candidates.map(function (file) { return file.url; }).join('\n');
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

