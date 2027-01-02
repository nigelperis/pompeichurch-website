/**
 * ============================================================================
 * OLPC Analytics Automation — 90_Diagnostics.gs
 * ----------------------------------------------------------------------------
 * MANUAL functions — run these from the editor (▶ Run), never on a schedule.
 * They exist to make Phase 0/1 of the migration safe:
 *
 *   testClarityConnection()     — 1 Clarity API call, prints totals
 *   testGa4Connection()         — 1 GA4 API call, prints one row
 *   verifySheetCompatibility() — read-only spreadsheet audit (G-11)
 *   testAlertEmail()            — sends one alert email to test recipients
 *   generateConfigReport()      — lists every TODO_VERIFY still outstanding
 *   testMonthlyReportDryRun()   — full report build + Drive archive, NO email
 *   resetMonthFlags()            — clears report idempotency flag (re-runs)
 * ============================================================================
 */

/** One real Clarity call (counts toward the daily budget). */
function testClarityConnection() {
  const totals = clarityFetchTotals_(1);
  Logger.log('Clarity OK. Totals block keys: ' + Object.keys(totals).join(', '));
  Logger.log('totalSessionCount = ' + claritySessionCount_(totals));
  Logger.log('distinct/distant user count = ' + clarityDistinctUsers_(totals));
  Logger.log('Raw (first 500 chars): ' + JSON.stringify(totals).slice(0, 500));
}

/** One real GA4 call for yesterday. */
function testGa4Connection() {
  CONFIG.guard('SHEETS');
  const yesterday = istFormatDate_(istPreviousDay_(new Date()), 'yyyy-MM-dd');
  const report = AnalyticsData.Properties.runReport(
    {
      dimensions: [{ name: GA4_NAMES.PAGE_DIMENSION }],
      metrics: [{ name: GA4_NAMES.VIEWS_METRIC }],
      dateRanges: [{ startDate: yesterday, endDate: yesterday }],
      limit: 5,
    },
    'properties/' + CONFIG.GA4.PROPERTY_ID
  );
  const rows = (report && report.rows) || [];
  Logger.log('GA4 OK — ' + rows.length + ' sample rows for ' + yesterday + ':');
  rows.slice(0, 5).forEach((r) => Logger.log('  ' + r.dimensionValues[0].value + ' → ' + r.metricValues[0].value));
  if (report && report.propertyQuota) {
    Logger.log('GA4 quota: ' + JSON.stringify(report.propertyQuota.tokensPerDay));
  }
}

/**
 * READ-ONLY audit of the target spreadsheet — resolves G-11 without risk.
 * Reports: tabs found, header rows, last DailyData/Traffic rows (date formats!),
 * Summary formula presence, approximate row counts.
 */
function verifySheetCompatibility() {
  const id = getSpreadsheetId_();
  if (!id || id === 'TODO_VERIFY') throw new Error('Set the spreadsheet ID in 00_Config.gs first.');
  const ss = SpreadsheetApp.openById(id);
  Logger.log('Spreadsheet: "' + ss.getName() + '" (' + id + ')');

  const tabs = ss.getSheets().map((s) => s.getName());
  Logger.log('Tabs: ' + tabs.join(', '));

  const expect = ['DailyData', 'DailyDeviceBreakdown', 'Traffic', 'Summary'];
  expect.forEach((t) => Logger.log((tabs.indexOf(t) === -1 ? 'MISSING' : 'OK') + ' — ' + t));

  // Header rows + sample rows for the three data tabs
  [['DailyData', 3], ['DailyDeviceBreakdown', 3], ['Traffic', 3]].forEach(([name, cols]) => {
    const sh = ss.getSheetByName(name);
    if (!sh) return;
    if (sh.getLastRow() > 0) {
      Logger.log(name + ' headers: ' + sh.getRange(1, 1, 1, cols).getValues()[0].join(' | '));
    }
    if (sh.getLastRow() > 1) {
      const last = Math.min(sh.getLastRow(), 4);
      for (let r = 2; r <= last + 1 && r <= sh.getLastRow(); r++) {
        const row = sh.getRange(r, 1, 1, cols).getValues()[0];
        Logger.log(name + ' row ' + r + ': ' + row.map((c) => (c instanceof Date ? 'Date(' + Utilities.formatDate(c, 'Asia/Kolkata', 'yyyy-MM-dd HH:mm:ss') + ')' : String(c))).join(' | '));
      }
    }
    Logger.log(name + ' total rows: ' + sh.getLastRow());
  });

  // Summary formulas?
  const sum = ss.getSheetByName('Summary');
  if (sum) {
    const formulas = sum.getRange(1, 1, Math.min(sum.getLastRow(), 20), Math.min(sum.getLastColumn() || 1, 8)).getFormulas();
    const n = formulas.reduce((a, r) => a + r.filter((f) => f).length, 0);
    Logger.log('Summary: ' + sum.getLastRow() + ' rows × ' + sum.getLastColumn() + ' cols; formulas found in first 20 rows: ' + n);
  }
  Logger.log('DONE — compare every line above against CONFIG.SHEETS / G-11 expectations.');
}

/** Sends one alert email so you can confirm the alert path + recipients work. */
function testAlertEmail() {
  sendAlertOnce_('testAlertEmail', 'This is a TEST alert from OLPC Analytics Automation. If you received this, alerting works.');
  Logger.log('Alert email sent (or logged if no recipients configured).');
}

/** Lists every TODO_VERIFY still outstanding, across CONFIG. */
function generateConfigReport() {
  const out = [];
  const walk = (obj, path) => {
    Object.keys(obj).forEach((k) => {
      const v = obj[k];
      const p = path ? path + '.' + k : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) walk(v, p);
      else if (typeof v === 'string' && v.startsWith('TODO_VERIFY')) out.push(p + ' = ' + v);
      else if (Array.isArray(v) && v.some((x) => String(x).startsWith('TODO_VERIFY'))) out.push(p + ' contains TODO_VERIFY');
    });
  };
  walk(CONFIG, 'CONFIG');
  const msg = out.length ? 'OUTSTANDING (' + out.length + '):\n' + out.join('\n') : 'All TODO_VERIFY values are set. ✅';
  Logger.log(msg);
  return msg;
}

/** Full monthly report build + archive with NO email — mirrors DRY_RUN. */
function testMonthlyReportDryRun() {
  const savedDryRun = CONFIG.MODE.DRY_RUN;
  CONFIG.MODE.DRY_RUN = true;
  try {
    monthlyReportJob();
  } finally {
    CONFIG.MODE.DRY_RUN = savedDryRun;
  }
}

/** Clears the monthly report idempotency flag so the job can re-run (testing). */
function resetMonthFlags() {
  const period = istPreviousMonth_(toIst_(new Date()));
  const flag = 'report:' + period.year + '-' + period.month;
  clearDoneFlag_(flag);
  Logger.log('Cleared ' + flag + ' — monthlyReportJob() will run again next time.');
}
