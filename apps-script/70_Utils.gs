/**
 * ============================================================================
 * OLPC Analytics Automation — 70_Utils.gs
 * ----------------------------------------------------------------------------
 * Date/timezone helpers (IST is authoritative for scheduling, matching n8n),
 * plus small shared utilities.
 * ============================================================================
 */

/** Converts a Date to IST (Asia/Kolkata) by formatting — script TZ is IST. */
function toIst_(d) {
  // The manifest sets the script time zone to Asia/Kolkata, so Date methods
  // already behave as IST. This helper exists to make the intent explicit
  // and to centralize any future change.
  return d;
}

/** Previous IST calendar day. */
function istPreviousDay_(d) {
  const prev = new Date(d.getTime() - 24 * 60 * 60 * 1000);
  return prev;
}

/** Formats a Date using the given pattern in IST. */
function istFormatDate_(d, pattern) {
  return Utilities.formatDate(d, 'Asia/Kolkata', pattern);
}

// Use the existing daily trigger. End each block on the last completed IST
// date. On the first of a month fetch only the remaining 1-3 days.
function clarityPullDays_(today) {
  const end = istPreviousDay_(today);
  const day = Number(istFormatDate_(end, 'd'));
  if (day % 3 === 0) return 3;
  return Number(istFormatDate_(today, 'd')) === 1 ? day % 3 : 0;
}

/** Last day of the month (1-based) for a Date, IST. */
function lastDayOfMonth_(d) {
  const y = Number(istFormatDate_(d, 'yyyy'));
  const m = Number(istFormatDate_(d, 'M'));
  return new Date(y, m, 0).getDate();
}

/**
 * Previous month info for a Date (IST):
 * {year, month (1-based, zero-padded string), monthName, lastDay (yyyy-MM-dd), daysInMonth}
 */
function istPreviousMonth_(d) {
  const y = Number(istFormatDate_(d, 'yyyy'));
  const m = Number(istFormatDate_(d, 'M'));
  const prevY = m === 1 ? y - 1 : y;
  const prevM = m === 1 ? 12 : m - 1;
  const daysInMonth = new Date(prevY, prevM, 0).getDate();
  const monthName = Utilities.formatDate(new Date(prevY, prevM - 1, 1), 'Asia/Kolkata', 'MMMM');
  return {
    year: prevY,
    month: String(prevM).padStart(2, '0'),
    monthName,
    lastDay: prevY + '-' + String(prevM).padStart(2, '0') + '-' + daysInMonth,
    daysInMonth,
  };
}

/** True if the date is the 1st of Jan/Apr/Jul/Oct (quarter start, IST). */
function isQuarterStart_(istDate) {
  const day = istFormatDate_(istDate, 'd');
  const month = istFormatDate_(istDate, 'M');
  return Number(day) === 1 && [1, 4, 7, 10].indexOf(Number(month)) !== -1;
}

/** Retry delay with ±20% jitter so parallel retriers don't synchronize. */
function jitter_(ms) {
  const f = 0.8 + Math.random() * 0.4;
  return Math.round(ms * f);
}

/** Safe number coercion ('9,554' → 9554; undefined → 0). */
function num_(v) {
  if (v === undefined || v === null || v === '') return 0;
  const n = Number(String(v).replace(/,/g, ''));
  return isNaN(n) ? 0 : n;
}

/** First present key from a list (case variations handled by config lists). */
function firstPresent_(obj, keys) {
  for (const k of keys) {
    if (obj && obj[k] !== undefined && obj[k] !== null) return obj[k];
  }
  return undefined;
}
