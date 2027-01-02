/**
 * ============================================================================
 * OLPC Analytics Automation — 10_Jobs.gs
 * ----------------------------------------------------------------------------
 * The four scheduled jobs. Each is wrapped so that:
 *   • a script-wide lock prevents overlapping runs (trigger + manual Run)
 *   • duplicates are impossible (idempotency flags in Script Properties)
 *   • failures alert the team and are logged, never silently swallowed
 *
 * Jobs (mirroring the n8n workflows):
 *   dailyClarityJob()      – daily, 12 AM IST window  (DailyData + DailyDeviceBreakdown)
 *   threeDayClarityJob()   – pull days, 12 AM IST window (Traffic)
 *   monthlyReportJob()     – 1st of month, 8 AM IST window
 *   quarterlyCleanupJob()  – 1st of quarter, 9 AM IST window (after report)
 * ============================================================================
 */

/**
 * DAILY — Clarity totals + device breakdown for the previous day.
 * n8n equivalent: "Clarity Data Collection" top workflow (numOfDays=1).
 */
function dailyClarityJob() {
  runGuarded_('dailyClarity', () => {
    CONFIG.guard('SHEETS');
    const yesterday = istPreviousDay_(new Date());
    const dateStr = istFormatDate_(yesterday, CONFIG.SHEETS.DAILY_DATE_FORMAT);

    const flag = 'daily:' + dateStr;
    if (isDone_(flag)) return logInfo_('dailyClarity', 'Already collected for ' + dateStr + ' — skipping.');

    if (!clarityBudgetOk_('dailyClarity')) return; // alerts on its own

    // Two documented data points from one numOfDays=1 export, matching n8n's
    // separate HTTP requests: (a) totals, (b) device breakdown.
    const totals = clarityFetchTotals_(1);
    const devices = clarityFetchDevices_(1);

    const dd = {
      date: dateStr,
      totalUsers: clarityDistinctUsers_(totals),
      activeUsers: claritySessionCount_(totals),
    };
    const deviceRows = devices.map((d) => ({
      date: dateStr,
      device: d.device,
      sessions: d.sessions,
    }));

    // Duplicate guard: never append a second row for the same date.
    appendDailyData_(dd.date, dd.activeUsers, dd.totalUsers);
    appendDeviceRows_(dd.date, deviceRows);

    markDone_(flag);
    logInfo_(
      'dailyClarity',
      'Collected ' +
        dateStr +
        ' — sessions=' + dd.activeUsers +
        ', distinctUsers=' + dd.totalUsers +
        ', deviceRows=' + deviceRows.length
    );
  });
}

// Traffic dates identify the last covered day, not the midnight trigger time.
function threeDayClarityJob() {
  runGuarded_('threeDayClarity', () => {
    if (!CONFIG.PULL3.ENABLED) return logInfo_('threeDayClarity', 'PULL3 disabled — skip.');
    CONFIG.guard('SHEETS');
    const nowIst = toIst_(new Date());
    const days = clarityPullDays_(nowIst);
    if (!days) return;
    const stamp = istFormatDate_(istPreviousDay_(nowIst), CONFIG.SHEETS.DAILY_DATE_FORMAT);
    const flag = 'threeday:' + stamp.slice(0, 10); // one pull per IST calendar day
    if (isDone_(flag)) return logInfo_('threeDayClarity', 'Already pulled for ' + stamp.slice(0, 10) + ' — skipping.');

    if (!clarityBudgetOk_('threeDayClarity')) return;

    const rows = clarityFetchPages_(days);
    if (!rows.length) throw new AlertableError_('No usable Clarity page sessions for ' + stamp);
    appendTrafficRows_(stamp, rows);
    markDone_(flag);
    logInfo_('threeDayClarity', 'Appended ' + rows.length + ' Traffic rows for pull ' + stamp + ' (' + days + ' rolling days).');
  });
}

/**
 * MONTHLY — GA4 + dated Clarity rows → PDF → Drive archive → email.
 * n8n equivalent: "Monthly Orchestrator" + "GA4 Data Collection".
 */
function monthlyReportJob() {
  runGuarded_('monthlyReport', () => {
    CONFIG.guard('REPORT');
    const nowIst = toIst_(new Date());
    const period = istPreviousMonth_(nowIst); // {year, month, monthName}

    const flag = 'report:' + period.year + '-' + period.month;
    if (isDone_(flag)) return logInfo_('monthlyReport', 'Report ' + flag + ' already sent/generated — skipping.');

    const result = buildAndSendMonthlyReport_(monthlyInputs_(period));

    markDone_(flag);
    logInfo_('monthlyReport', 'Report done — pdf=' + result.pdfName + ', archived, emailed=' + !CONFIG.MODE.DRY_RUN + ', recipients=' + result.recipientCount);
  });
}

/**
 * QUARTERLY — archive-then-clear Traffic + DailyDeviceBreakdown.
 * n8n equivalent: the orchestrator's 8:30 AM IST quarterly branch.
 * DailyData is NEVER touched (Looker Studio history).
 */
function quarterlyCleanupJob() {
  runGuarded_('quarterlyCleanup', () => {
    CONFIG.guard('SHEETS');
    if (!CONFIG.CLEANUP.ENABLED) return logInfo_('quarterlyCleanup', 'CLEANUP disabled — skipping.');

    const nowIst = toIst_(new Date());
    if (!isQuarterStart_(nowIst)) {
      return logInfo_('quarterlyCleanup', 'Not the 1st of a quarter — skipping.');
    }

    const ss = openSpreadsheet_();
    const counts = cleanupArchiveThenClear_(ss);
    logInfo_('quarterlyCleanup', 'Archived & cleared — Traffic: ' + counts.traffic + ' rows, DailyDeviceBreakdown: ' + counts.devices + ' rows. DailyData untouched.');
  });
}

/**
 * Shared wrapper: lock, dedupe check, error alert, log.
 */
function runGuarded_(job, fn) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000); // one run at a time, script-wide
  } catch (e) {
    return logWarn_(job, 'Could not acquire lock (another run in progress) — skipping this run.');
  }

  try {
    fn();
    return null;
  } catch (err) {
    const msg = String(err && err.message ? err.message : err);
    logError_(job, msg);
    sendAlert_(job, msg);
    return msg;
  } finally {
    lock.releaseLock();
  }
}

function monthlyInputs_(period) {
  const range = { start: period.year + '-' + period.month + '-01', end: period.lastDay };
  return {
    period,
    pages: ga4FetchPageViews_(range),
    activeUsers: ga4DailyAverage_(range, period.daysInMonth),
    deviceBreakdown: ga4FetchDeviceBreakdown_(range),
  };
}
