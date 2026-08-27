var PROJECT_FINANCE_FORM_SHEET = 'Form Responses 1';
var PROJECT_FINANCE_PAID_SHEET = 'Paid';
var PROJECT_FINANCE_COHORT_1_SHEET = 'Cohort 1';
var PROJECT_FINANCE_COHORT_2_SHEET = 'Cohort 2';

var PROJECT_FINANCE_OUTPUT_HEADERS = [
  'Email Address',
  'Full Name',
  'Email Address',
  'Phone Number (WhatsApp Enabled - Please include country code, e.g., +234XXXXXXXXXX)'
];

function projectFinanceNormalizeEmail_(value) {
  return String(value == null ? '' : value).trim().toLowerCase();
}

function projectFinanceIsRedBackground_(hex) {
  var match = /^#([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!match) return false;

  var number = parseInt(match[1], 16);
  var red = ((number >> 16) & 255) / 255;
  var green = ((number >> 8) & 255) / 255;
  var blue = (number & 255) / 255;
  var max = Math.max(red, green, blue);
  var min = Math.min(red, green, blue);
  var delta = max - min;

  if (max < 0.6 || delta === 0 || delta / max < 0.25) return false;

  var hue;
  if (max === red) {
    hue = 60 * (((green - blue) / delta) % 6);
  } else if (max === green) {
    hue = 60 * (((blue - red) / delta) + 2);
  } else {
    hue = 60 * (((red - green) / delta) + 4);
  }

  if (hue < 0) hue += 360;
  return hue <= 15 || hue >= 345;
}

function projectFinanceBuildCohort2Rows_(values, backgrounds, paidEmails) {
  var paid = new Set(
    (paidEmails || []).map(projectFinanceNormalizeEmail_).filter(Boolean)
  );
  var seen = new Set();
  var rows = [];
  var counts = {
    imported: 0,
    red: 0,
    paid: 0,
    duplicate: 0,
    missingEmail: 0
  };

  (values || []).forEach(function (row, index) {
    var rowBackgrounds = backgrounds && backgrounds[index]
      ? backgrounds[index]
      : [];

    if (rowBackgrounds.some(projectFinanceIsRedBackground_)) {
      counts.red++;
      return;
    }

    var firstEmail = projectFinanceNormalizeEmail_(row[1]);
    var secondEmail = projectFinanceNormalizeEmail_(row[3]);
    var identities = [secondEmail, firstEmail].filter(Boolean);

    if (!identities.length) {
      counts.missingEmail++;
      return;
    }

    if (identities.some(function (email) { return paid.has(email); })) {
      counts.paid++;
      return;
    }

    if (identities.some(function (email) { return seen.has(email); })) {
      counts.duplicate++;
      return;
    }

    rows.push([row[1], row[2], row[3], row[4]]);
    identities.forEach(function (email) { seen.add(email); });
    counts.imported++;
  });

  return { rows: rows, counts: counts };
}
