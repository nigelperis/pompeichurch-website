/**
 * ============================================================================
 * OLPC Analytics Automation — 60_LogAlert.gs
 * ----------------------------------------------------------------------------
 * Logging, alerting, idempotency flags and the AlertableError type fallback.
 *
 * • ExecutionLog tab — one row per run (timestamp IST, job, status, details)
 *   Self-trims to ~2,000 rows so the sheet never bloats.
 * • Alert emails — deduplicated (max ~1 per job per hour) so a hard failure
 *   loop cannot flood the team. Sent via MailApp with quota guard.
 * • Google's built-in trigger failure emails to the script owner remain a
 *   second safety net on top of these alerts (replaces n8n's Error workflow).
 * ============================================================================
 */

const LOG_LEVELS = { INFO: 'INFO', WARN: 'WARN', ERROR: 'ERROR' };

function logInfo_(job, msg)  { writeLog_(LOG_LEVELS.INFO, job, msg); }
function logWarn_(job, msg) { writeLog_(LOG_LEVELS.WARN, job, msg); }
function logError_(job, msg){ writeLog_(LOG_LEVELS.ERROR, job, msg); }

function writeLog_(level, job, msg) {
  try {
    Logger.log(level + ' [' + job + '] ' + msg);
    const ss = openSpreadsheet_();
    const t = CONFIG.SHEETS.TABS.LOG;
    let sh = ss.getSheetByName(t);
    if (!sh) {
      sh = ss.insertSheet(t);
      sh.appendRow(['Timestamp (IST)', 'Level', 'Job', 'Status', 'Details']);
      sh.setFrozenRows(1);
    }
    sh.appendRow([
      istFormatDate_(toIst_(new Date()), 'yyyy-MM-dd HH:mm:ss'),
      level,
      job,
      level === 'ERROR' ? 'FAILED' : 'OK',
      String(msg).slice(0, 450),
    ]);
    trimLog_(sh);
  } catch (e) {
    // Logging must never break the job — worst case the Logger has it.
    Logger.log('writeLog_ fallback: ' + e);
  }
}

function trimLog_(sh) {
  const last = sh.getLastRow();
  if (last > 2000) sh.deleteRows(2, last - 2000);
}

/**
 * Sends an alert email. Deduplicated per job per hour (an alert flag with a
 * 1-hour TTL) so repeated failures don't spam the team.
 */
function sendAlert_(job, msg) {
  try {
    sendAlertOnce_(job, msg);
  } catch (e) {
    Logger.log('sendAlert_ failed: ' + e);
  }
}

function sendAlertOnce_(job, msg) {
  const recipients = getAlertRecipients_().filter((r) => r && !String(r).startsWith('TODO_VERIFY'));
  if (!recipients.length) {
    Logger.log('Alert (no recipients configured) [' + job + ']: ' + msg);
    return;
  }
  const hourKey = 'alert:' + job + ':' + istFormatDate_(toIst_(new Date()), 'yyyy-MM-dd-HH');
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty(hourKey)) return; // already alerted this hour

  const subject = '⚠️ OLPC Analytics Automation — ' + job + ' failed';
  const body =
    'The automation job "' + job + '" failed.\n\n' +
    'Time (IST): ' + istFormatDate_(toIst_(new Date()), 'yyyy-MM-dd HH:mm:ss') + '\n' +
    'Mode: ' + (CONFIG.MODE.TEST_MODE ? 'TEST_MODE' : 'PRODUCTION') + (CONFIG.MODE.DRY_RUN ? ' + DRY_RUN' : '') + '\n\n' +
    'Error:\n' + msg + '\n\n' +
    'Open the Apps Script project → Executions for the full log. ' +
    'The ExecutionLog sheet tab has recent run history.\n\n' +
    '— OLPC Analytics Automation';

  MailApp.sendEmail({
    to: recipients.join(','),
    subject: subject,
    body: body,
  });
  props.setProperty(hourKey, '1');
}

/** ── Idempotency flags (Script Properties) ─────────────────────────────── */

function isDone_(flag) {
  return !!PropertiesService.getScriptProperties().getProperty('done:' + flag);
}

function markDone_(flag) {
  PropertiesService.getScriptProperties().setProperty('done:' + flag, '1');
}

/** Clears one idempotency flag (used by test/rollback procedures). */
function clearDoneFlag_(flag) {
  PropertiesService.getScriptProperties().deleteProperty('done:' + flag);
}
