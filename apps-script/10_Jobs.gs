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

/**
 * 3-DAY — Clarity views per URL for the last ~72 hours → Traffic tab.
 * n8n equivalent: "Clarity Data Collection" bottom workflow (numOfDays=3).
 * Runs daily but only acts on pull days (day 1,4,7… + last day of month).
 */
function threeDayClarityJob() {
  runGuarded_('threeDayClarity', () => {
    if (!CONFIG.PULL3.ENABLED) return logInfo_('threeDayClarity', 'PULL3 disabled — skip.');
    CONFIG.guard('SHEETS');
    const nowIst = toIst_(new Date());
    if (!isPullDay_(nowIst)) {
      return logInfo_('threeDayClarity', 'Not a pull day — skipping (rule: (day-1)%3==0, or last day of month).');
    }

    const stamp = istFormatDate_(nowIst, CONFIG.SHEETS.TRAFFIC_DATE_FORMAT);
    const flag = 'threeday:' + stamp.slice(0, 10); // one pull per IST calendar day
    if (isDone_(flag)) return logInfo_('threeDayClarity', 'Already pulled for ' + stamp.slice(0, 10) + ' — skipping.');

    if (!clarityBudgetOk_('threeDayClarity')) return;

    const pages = clarityFetchPages_(3);
    const rows = pages
      .filter((p) => !isExcludedUrl_(p.url))
      .map((p) => ({ stamp, url: p.url, sessions: p.sessions }));

    if (!rows.length) {
      logWarn_('threeDayClarity', 'Clarity returned 0 usable page rows (numOfDays=3, after filters) — nothing written.');
      markDone_(flag); // don't hammer the API retrying an empty (not failed) response
      return;
    }

    appendTrafficRows_(stamp, rows);
    markDone_(flag);
    logInfo_('threeDayClarity', 'Appended ' + rows.length + ' Traffic rows for pull ' + stamp + ' (UTC).');
  });
}

/**
 * MONTHLY — GA4 + Summary → PDF → Drive archive → email.
 * n8n equivalent: "Monthly Orchestrator" + "GA4 Data Collection".
 */
function monthlyReportJob() {
  runGuarded_('monthlyReport', () => {
    CONFIG.guard('REPORT');
    const nowIst = toIst_(new Date());
    const period = istPreviousMonth_(nowIst); // {year, month, monthName}

    const flag = 'report:' + period.year + '-' + period.month;
    if (isDone_(flag)) return logInfo_('monthlyReport', 'Report ' + flag + ' already sent/generated — skipping.');

    // ── 1. GA4 data for the whole previous month (3 calls) ────────────────
    const range = { start: period.year + '-' + period.month + '-01', end: period.lastDay };
    const pages = ga4FetchPageViews_(range);            // top/under-performing pages
    const monthlyActiveUsers = ga4FetchMonthlyActiveUsers_(range);
    const activeUsers = period.daysInMonth
      ? Math.round(monthlyActiveUsers / period.daysInMonth)
      : 0;
    const deviceBreakdown = ga4FetchDeviceBreakdown_(range);

    // ── 2. Formula-computed Summary rows (read-only, same as n8n) ────────
    const summaryRows = readSummaryRows_();

    // ── 10. Build PDF, archive in Drive, email it ────────────────────────
    const result = buildAndSendMonthlyReport_({
      period,
      pages,
      activeUsers,
      deviceBreakdown,
      summaryRows,
    });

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
