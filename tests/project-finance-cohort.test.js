const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadAppsScript } = require('./apps-script-loader');

const sourcePath = path.join(
  __dirname,
  '..',
  'projects',
  'project-finance-automations',
  'Source',
  'Code.js'
);

const { exports: api } = loadAppsScript(sourcePath, `({
  PROJECT_FINANCE_OUTPUT_HEADERS:
    typeof PROJECT_FINANCE_OUTPUT_HEADERS === 'undefined' ? undefined : PROJECT_FINANCE_OUTPUT_HEADERS,
  projectFinanceNormalizeEmail_:
    typeof projectFinanceNormalizeEmail_ === 'undefined' ? undefined : projectFinanceNormalizeEmail_,
  projectFinanceIsRedBackground_:
    typeof projectFinanceIsRedBackground_ === 'undefined' ? undefined : projectFinanceIsRedBackground_,
  projectFinanceBuildCohort2Rows_:
    typeof projectFinanceBuildCohort2Rows_ === 'undefined' ? undefined : projectFinanceBuildCohort2Rows_,
  projectFinanceSetupSheets_:
    typeof projectFinanceSetupSheets_ === 'undefined' ? undefined : projectFinanceSetupSheets_,
  projectFinanceRefresh_:
    typeof projectFinanceRefresh_ === 'undefined' ? undefined : projectFinanceRefresh_
})`);

test('normalizes email case and whitespace for reliable identity matching', () => {
  assert.equal(
    api.projectFinanceNormalizeEmail_(' Student@Example.COM '),
    'student@example.com'
  );
});

test('recognizes red shades without treating yellow blue or white as red', () => {
  assert.equal(api.projectFinanceIsRedBackground_('#ff0000'), true);
  assert.equal(api.projectFinanceIsRedBackground_('#e06666'), true);
  assert.equal(api.projectFinanceIsRedBackground_('#ffff00'), false);
  assert.equal(api.projectFinanceIsRedBackground_('#c9daf8'), false);
  assert.equal(api.projectFinanceIsRedBackground_('#ffffff'), false);
});

test('copies four approved columns while excluding red paid duplicate and missing-email rows', () => {
  const values = [
    ['t1', 'eligible@example.com', 'Eligible', 'other@example.com', '+2341'],
    ['t2', 'red@example.com', 'Red', 'red2@example.com', '+2342'],
    ['t3', 'paid-alt@example.com', 'Paid', 'paid@example.com', '+2343'],
    ['t4', ' ELIGIBLE@example.com ', 'Duplicate', '', '+2344'],
    ['t5', '', 'Missing', '', '+2345'],
  ];
  const backgrounds = [
    Array(5).fill('#ffffff'),
    Array(5).fill('#e06666'),
    Array(5).fill('#ffff00'),
    Array(5).fill('#c9daf8'),
    Array(5).fill('#ffffff'),
  ];

  const result = api.projectFinanceBuildCohort2Rows_(
    values,
    backgrounds,
    [' PAID@example.com ']
  );

  assert.deepEqual(
    Array.from(result.rows, (row) => Array.from(row)),
    [['eligible@example.com', 'Eligible', 'other@example.com', '+2341']]
  );
  assert.deepEqual({ ...result.counts }, {
    imported: 1,
    red: 1,
    paid: 1,
    duplicate: 1,
    missingEmail: 1,
  });
});
