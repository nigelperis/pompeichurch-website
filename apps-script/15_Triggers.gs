/**
 * ============================================================================
 * OLPC Analytics Automation — 15_Triggers.gs
 * ----------------------------------------------------------------------------
 * Creates / removes the four time-driven triggers. Run setupTriggers() ONCE
 * from the editor after authorizing; never call it on a schedule.
 *
 * Important Google behaviour (verified): a time-driven trigger's exact minute
 * within the chosen hour is randomized once by Google and then stays
 * consistent. The Clarity API window is relative to call time, so ≤1 h drift
 * on a 24/72-hour window is immaterial (migration plan §5.3).
 * ============================================================================
 */

/** Idempotent: creates exactly one trigger per job, removes legacy duplicates. */
function setupTriggers() {
  removeAllTriggers();

  const specs = [
    { fn: 'dailyClarityJob', frequency: 'daily', hour: 0, title: 'Daily Clarity (12 AM IST window)' },
    { fn: 'threeDayClarityJob', frequency: 'daily', hour: 0, title: '3-Day Clarity (pull days, 12 AM IST window)' },
    { fn: 'monthlyReportJob', frequency: 'monthly', hour: 8, title: 'Monthly report (8 AM IST window, 1st of month)' },
    { fn: 'quarterlyCleanupJob', frequency: 'monthly', hour: 9, title: 'Quarterly cleanup (9 AM IST window, quarter start)' },
  ];

  for (const s of specs) {
    let builder = ScriptApp.newTrigger(s.fn).timeBased();
    if (s.frequency === 'monthly') {
      builder = builder.onMonthDay(1);
    } else {
      builder = builder.everyDays(1);
    }
    builder.atHour(s.hour).nearMinute(15).create();
  }
  const list = ScriptApp.getProjectTriggers().map((t) => t.getHandlerFunction()).join(', ');
  logInfo_('setupTriggers', 'Triggers created: ' + list);
  Logger.log('Triggers created: ' + list);
}

/** Removes every trigger owned by this script (full rollback of scheduling). */
function removeAllTriggers() {
  const ts = ScriptApp.getProjectTriggers();
  ts.forEach((t) => ScriptApp.deleteTrigger(t));
  logInfo_('removeAllTriggers', 'Removed ' + ts.length + ' trigger(s).');
}

/**
 * MANUAL CHECK — answers "did today's/this month's jobs run and succeed?"
 * Safe to run any time; read-only.
 */
function checkStatus() {
  const nowIst = toIst_(new Date());
  const yesterday = istPreviousDay_(new Date());
  const msgs = [];

  const dailyKey = 'daily:' + istFormatDate_(yesterday, CONFIG.SHEETS.DAILY_DATE_FORMAT);
  msgs.push('Daily Clarity (' + dailyKey + '): ' + (isDone_(dailyKey) ? 'DONE' : 'NOT DONE'));

  const period = istPreviousMonth_(nowIst);
  const reportKey = 'report:' + period.year + '-' + period.month;
  msgs.push('Monthly report (' + reportKey + '): ' + (isDone_(reportKey) ? 'DONE' : 'NOT DONE'));

  msgs.push('Clarity API calls today: ' + clarityCallsToday_() + ' / cap ' + CONFIG.MODE.CLARITY_DAILY_CAP);

  for (const m of msgs) Logger.log(m);
  return msgs.join('\n');
}
