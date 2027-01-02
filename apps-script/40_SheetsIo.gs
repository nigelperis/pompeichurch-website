/**
 * ============================================================================
 * OLPC Analytics Automation — 40_SheetsIo.gs
 * ----------------------------------------------------------------------------
 * All spreadsheet reading/writing. Two non-negotiable rules:
 *
 *   1. DailyData is APPEND-ONLY and NEVER cleared — it is the Looker Studio
 *      history since Sep 2025 (requirement 3).
 *   2. Every append is guarded against duplicates (same date / same pull
 *      stamp) so re-running a job or a double-fired trigger writes nothing.
 *
 * Writes preserve the exact column layouts documented in the n8n PDF so the
 * existing Summary formulas and Looker Studio connector keep working.
 * ============================================================================
 */

/** Opens the active spreadsheet (test or prod per TEST_MODE). */
function openSpreadsheet_() {
  const id = getSpreadsheetId_();
  if (!id || id === 'TODO_VERIFY') {
    throw new AlertableError_('Spreadsheet ID not configured (see 00_Config.gs TODO_VERIFY).');
  }
  return SpreadsheetApp.openById(id);
}

/** Gets a tab by name, creating it (with headers) if missing. */
function getTab_(ss, tabName, headersObj) {
  let sh = ss.getSheetByName(tabName);
  if (!sh) {
    sh = ss.insertSheet(tabName);
    logInfo_('getTab_', 'Created missing tab "' + tabName + '" with headers.');
    if (headersObj) writeHeaders_(sh, headersObj);
  }
  return sh;
}

function writeHeaders_(sh, headersObj) {
  const cols = Object.keys(headersObj).sort((a, b) => a - b);
  cols.forEach((c) => sh.getRange(1, Number(c)).setValue(headersObj[c]));
}

/**
 * Appends one DailyData row (Date, TotalSessionCount, DistinctUserCount)
 * — skipping if a row with the same date string already exists.
 * Column order matches the documented n8n layout exactly (G-11).
 */
function appendDailyData_(dateStr, totalSessionCount, distinctUserCount) {
  const ss = openSpreadsheet_();
  const sh = getTab_(ss, CONFIG.SHEETS.TABS.DAILY, CONFIG.SHEETS.HEADERS.DAILY);
  if (columnHasValue_(sh, 1, dateStr)) {
    return logWarn_('appendDailyData_', 'DailyData already has a row for ' + dateStr + ' — append skipped (duplicate guard).');
  }
  sh.appendRow([dateStr, totalSessionCount, distinctUserCount]);
}

/**
 * Appends device rows (Date, DeviceName, SessionCount) for one date —
 * skipping devices already recorded for that date.
 */
function appendDeviceRows_(dateStr, rows) {
  const ss = openSpreadsheet_();
  const sh = getTab_(ss, CONFIG.SHEETS.TABS.DEVICES, CONFIG.SHEETS.HEADERS.DEVICES);
  const existing = collectDeviceKeys_(sh, dateStr);
  const newRows = [];
  rows.forEach((r) => {
    const key = r.device + '\u0001' + dateStr;
    if (existing.has(key)) return;
    existing.add(key);
    newRows.push([dateStr, r.device, r.sessions]);
  });
  if (newRows.length) {
    sh.getRange(sh.getLastRow() + 1, 1, newRows.length, 3).setValues(newRows);
  } else {
    logWarn_('appendDeviceRows_', '0 new device rows for ' + dateStr + ' (all duplicates).');
  }
}

/**
 * Appends Traffic rows (Date of Pull [UTC], Url, SessionCount).
 * Keyed by the pull stamp + URL so the same pull can't be written twice.
 */
function appendTrafficRows_(stamp, rows) {
  const ss = openSpreadsheet_();
  const sh = getTab_(ss, CONFIG.SHEETS.TABS.TRAFFIC, CONFIG.SHEETS.HEADERS.TRAFFIC);
  const existing = collectTrafficKeys_(sh);
  const newRows = [];
  rows.forEach((r) => {
    const key = r.url + '\u0001' + stamp;
    if (existing.has(key)) return;
    existing.add(key);
    newRows.push([stamp, r.url, r.sessions]);
  });
  if (newRows.length) {
    sh.getRange(sh.getLastRow() + 1, 1, newRows.length, 3).setValues(newRows);
  } else {
    logWarn_('appendTrafficRows_', '0 new Traffic rows for ' + stamp + ' (all duplicates).');
  }
}

// Read only the selected month's rows. The Summary formulas span several months.
function monthlyTotals_(period, primary, archive, pages) {
  const ss = openSpreadsheet_();
  const month = period.year + '-' + String(period.month).padStart(2, '0');
  // Prefer current rows. The same pull can exist in both tabs after an interrupted cleanup.
  for (const tab of [primary, archive]) {
    const sheet = ss.getSheetByName(tab);
    if (!sheet || sheet.getLastRow() < 2) continue;
    const totals = new Map();
    const covered = new Set();
    const seen = new Set();
    for (const [date, label, count] of sheet.getRange(2, 1, sheet.getLastRow() - 1, 3).getValues()) {
      const stamp = date instanceof Date ? istFormatDate_(date, 'yyyy-MM-dd') : String(date || '');
      if (!stamp.startsWith(month)) continue;
      const dateKey = stamp.slice(0, 10);
      const day = Number(dateKey.slice(-2));
      if (pages && day % 3 !== 0 && day !== period.daysInMonth)
        throw new AlertableError_('Unexpected Clarity window ending ' + dateKey);
      const sourceKey = dateKey + '\u0001' + label;
      if (seen.has(sourceKey)) throw new AlertableError_('Duplicate Clarity row in ' + tab + ' on ' + dateKey);
      seen.add(sourceKey);
      covered.add(dateKey);
      let key = String(label || '').trim();
      if (pages) key = reportPath_(key);
      if (key) totals.set(key, (totals.get(key) || 0) + num_(count));
    }
    if (!totals.size) continue;
    for (let day = 1; day <= period.daysInMonth; day++) {
      if (pages && day % 3 !== 0 && day !== period.daysInMonth) continue;
      const expected = month + '-' + String(day).padStart(2, '0');
      if (!covered.has(expected)) throw new AlertableError_('Missing Clarity coverage: ' + tab + ' ' + expected);
    }
    return Array.from(totals);
  }
  return [];
}

function readTrafficRowsForReport_(period) {
  const t = CONFIG.SHEETS.TABS;
  return monthlyTotals_(period, t.TRAFFIC, t.TRAFFIC_ARCHIVE, true)
    .map(([url, sessions]) => ({ url, sessions }));
}

function readDeviceRowsForReport_(period) {
  const t = CONFIG.SHEETS.TABS;
  return monthlyTotals_(period, t.DEVICES, t.DEVICES_ARCHIVE, false)
    .map(([name, count]) => ({ name, count }));
}

/** Computes a Clarity-style average active-sessions/day from DailyData. */
function readClarityAverageForReport_(period) {
  const ss = openSpreadsheet_();
  const sh = ss.getSheetByName(CONFIG.SHEETS.TABS.DAILY);
  if (!sh || sh.getLastRow() < 2) return null;
  const values = sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues();
  const prefix = period.year + '-' + String(period.month).padStart(2, '0');
  let sum = 0;
  const dates = new Set();
  values.forEach((row) => {
    const dateValue = row[0] instanceof Date
      ? istFormatDate_(row[0], 'yyyy-MM-dd')
      : String(row[0] || '');
    if (dateValue.indexOf(prefix) === 0) {
      const day = dateValue.slice(0, 10);
      if (dates.has(day)) throw new AlertableError_('Duplicate Clarity date: ' + day);
      dates.add(day);
      sum += num_(row[1]);
    }
  });
  return dates.size === period.daysInMonth ? Math.round(sum / period.daysInMonth) : null;
}

/** True if column col already contains value (exact string match). */
function columnHasValue_(sh, col, value) {
  const last = sh.getLastRow();
  if (last < 1) return false;
  const vals = sh.getRange(1, col, last, 1).getValues();
  for (let i = 0; i < vals.length; i++) {
    const v = vals[i][0];
    if (v instanceof Date) {
      // Date cells match by formatted string (format-agnostic guard)
      if (Utilities.formatDate(v, 'Asia/Kolkata', CONFIG.SHEETS.DAILY_DATE_FORMAT) === value) return true;
    } else if (String(v) === String(value)) {
      return true;
    }
  }
  return false;
}

/** Collects a dedupe key set from a column, optionally only rows matching a filter value in col 1. */
function collectColumnSet_(sh, keyCol, filterValue) {
  const last = sh.getLastRow();
  const set = new Set();
  if (last < 1) return set;
  const values = sh.getRange(1, 1, last, Math.max(keyCol, 3)).getValues();
  for (let i = 0; i < values.length; i++) {
    if (filterValue !== null && String(values[i][0]) !== String(filterValue)) continue;
    const key = values[i][keyCol - 1];
    if (key !== '' && key !== null) set.add(String(key) + (filterValue !== null ? '\u0001' + filterValue : ''));
  }
  return set;
}

function collectDeviceKeys_(sh, dateStr) {
  const set = new Set();
  const last = sh.getLastRow();
  if (last < 2) return set;
  const values = sh.getRange(2, 1, last - 1, 2).getValues();
  // Sheets can parse a written string as a Date. Recover the original wall time.
  const zone = sh.getParent().getSpreadsheetTimeZone();
  values.forEach((row) => {
    const stamp = row[0] instanceof Date
      ? Utilities.formatDate(row[0], zone, CONFIG.SHEETS.DAILY_DATE_FORMAT)
      : String(row[0]);
    if (stamp === String(dateStr) && row[1] !== '' && row[1] !== null) {
      set.add(String(row[1]) + '\u0001' + dateStr);
    }
  });
  return set;
}

function collectTrafficKeys_(sh) {
  const set = new Set();
  const last = sh.getLastRow();
  if (last < 2) return set;
  const values = sh.getRange(2, 1, last - 1, 2).getValues();
  // Sheets can parse a written string as a Date. Recover the original wall time.
  const zone = sh.getParent().getSpreadsheetTimeZone();
  values.forEach((row) => {
    const stamp = row[0] instanceof Date
      ? Utilities.formatDate(row[0], zone, CONFIG.SHEETS.TRAFFIC_DATE_FORMAT)
      : String(row[0]);
    if (row[0] !== '' && row[0] !== null && row[1] !== '' && row[1] !== null) {
      set.add(String(row[1]) + '\u0001' + stamp);
      if (stamp.endsWith(' 00:00:00')) set.add(String(row[1]) + '\u0001' + stamp.slice(0, 10));
    }
  });
  return set;
}

/**
 * QUARTERLY CLEANUP — archive-then-clear (migration plan §5.7).
 * Appends all live rows to the archive tabs first, then clears the live tabs.
 * DailyData is never touched. Returns row counts for the log.
 */
function cleanupArchiveThenClear_(ss) {
  const t = CONFIG.SHEETS.TABS;
  const result = { traffic: 0, devices: 0 };

  // Traffic: archive all rows (incl. header) → clear content rows only
  const trafficSh = ss.getSheetByName(t.TRAFFIC);
  if (trafficSh && trafficSh.getLastRow() > 1) {
    result.traffic = trafficSh.getLastRow() - 1;
    if (CONFIG.CLEANUP.KEEP_ARCHIVE_TABS) {
      const arch = getTab_(ss, t.TRAFFIC_ARCHIVE, CONFIG.SHEETS.HEADERS.TRAFFIC);
      const data = trafficSh.getRange(2, 1, result.traffic, 3).getValues();
      arch.getRange(arch.getLastRow() + 1, 1, data.length, 3).setValues(data);
    }
    trafficSh.getRange(2, 1, result.traffic, 3).clearContent();
  }

  // DailyDeviceBreakdown: same pattern
  const devSh = ss.getSheetByName(t.DEVICES);
  if (devSh && devSh.getLastRow() > 1) {
    result.devices = devSh.getLastRow() - 1;
    if (CONFIG.CLEANUP.KEEP_ARCHIVE_TABS) {
      const arch = getTab_(ss, t.DEVICES_ARCHIVE, CONFIG.SHEETS.HEADERS.DEVICES);
      const data = devSh.getRange(2, 1, result.devices, 3).getValues();
      arch.getRange(arch.getLastRow() + 1, 1, data.length, 3).setValues(data);
      // ensure header exists on archive tab once
      if (arch.getLastRow() === 1 && arch.getRange(1, 1).getValue() === '') {
        writeHeaders_(arch, CONFIG.SHEETS.HEADERS.DEVICES);
      }
    }
    devSh.getRange(2, 1, result.devices, 3).clearContent();
  }

  return result;
}
