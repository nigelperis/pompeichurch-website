/**
 * ============================================================================
 * OLPC Analytics Automation — 00_Config.gs
 * ----------------------------------------------------------------------------
 * ALL user-configurable settings live in this file. Nothing else needs to be
 * edited for normal operation or maintenance.
 *
 * Every value marked TODO_VERIFY must be confirmed against the n8n workflow
 * JSON exports, the production spreadsheet, or GA4 Admin before going live.
 * The script intentionally fails fast on TODO_VERIFY values rather than
 * guessing (see CONFIG.guard()).
 * ============================================================================
 */

const CONFIG = {
  // ── Mode switches (see reports/olpc-setup-guide.md) ─────────────────────
  MODE: {
    /** true = write to TEST spreadsheet + email TEST recipients only. */
    TEST_MODE: true,
    /** true = generate & archive the monthly PDF but DO NOT send any email. */
    DRY_RUN: false,
    /** Hard cap of Clarity API calls per calendar day (Microsoft allows 10). */
    CLARITY_DAILY_CAP: 8,
  },

  // ── Identity ────────────────────────────────────────────────────────────
  CHURCH_NAME: 'Our Lady of Pompei Church',
  SITE_URL: 'pompeichurch.in',

  // ── Google Sheets ────────────────────────────────────────────────────────
  SHEETS: {
    // TODO_VERIFY(G-11): production spreadsheet ID (between /d/ and /edit in its URL).
    PROD_SPREADSHEET_ID: 'TODO_VERIFY',
    // TODO_VERIFY(G-11): a full copy used while TEST_MODE is on.
    TEST_SPREADSHEET_ID: 'TODO_VERIFY',

    TABS: {
      /** NEVER cleared. Looker Studio history since Sep 2025. */
      DAILY: 'DailyData',
      DEVICES: 'DailyDeviceBreakdown',
      TRAFFIC: 'Traffic',
      SUMMARY: 'Summary',
      // Created automatically by the script:
      TRAFFIC_ARCHIVE: 'Traffic_archive',
      DEVICES_ARCHIVE: 'DailyDeviceBreakdown_archive',
      LOG: 'ExecutionLog',
    },

    /** Expected headers (1-based column index → header text).
     *  TODO_VERIFY(G-11): confirm exact header text in production. */
    HEADERS: {
      DAILY: { 1: 'Date', 2: 'TotalSessionCount', 3: 'DistinctUserCount' },
      DEVICES: { 1: 'Date', 2: 'DeviceName', 3: 'SessionCount' },
      TRAFFIC: { 1: 'Date of Pull', 2: 'Url', 3: 'SessionCount' },
    },

    /** Date strings exactly as n8n wrote them. The duplicate guard matches on
     *  these strings, so they MUST match the production format.
     *  TODO_VERIFY(G-11): inspect recent rows before go-live.
     *  Options: 'yyyy-MM-dd' | 'dd/MM/yyyy' | 'auto' (inherit existing). */
    DAILY_DATE_FORMAT: 'yyyy-MM-dd',
    TRAFFIC_DATE_FORMAT: 'yyyy-MM-dd HH:mm:ss', // n8n wrote UTC pull timestamps
  },

  // ── GA4 ─────────────────────────────────────────────────────────────────
  GA4: {
    // TODO_VERIFY(G-10): GA4 property ID (numeric string, Admin → Property settings).
    PROPERTY_ID: 'TODO_VERIFY',
    // TODO_VERIFY(G-10): property time zone (date ranges are interpreted in it).
    EXPECTED_PROPERTY_TZ: 'Asia/Kolkata',
    /** Max page rows to pull for top/under-performing lists. */
    MAX_PAGE_ROWS: 200,
  },

  // ── Clarity (token stored in Script Properties — never here) ───────────
  CLARITY: {
    API_URL: 'https://www.clarity.ms/export-data/api/v1/project-live-insights',
    /** Script Properties key holding the Clarity API token. */
    TOKEN_PROP: 'CLARITY_API_TOKEN',
    /** Page filters — TODO_VERIFY(G-3): match n8n's exact rules. */
    EXCLUDE_URL_PATTERNS: [
      /^https?:\/\/localhost(:\d+)?(\/|$)/i,   // localhost, any port
      /^https?:\/\/127\.0\.0\.1(:\d+)?(\/|$)/i,
      /^https?:\/\/(www\.)?pompeichurch\.in\/?$/i, // bare home page
      /^https?:\/\/(www\.)?pompeichurch\.in\/(\?.*)?$/i, // home + query only
    ],
    /** Accepted keys for "distinct users" — Microsoft's own sample response
     *  spells it "distantUserCount" (A-2). Both are accepted. */
    DISTINCT_KEYS: ['DistinctUserCount', 'distantUserCount', 'DistantUserCount'],
    SESSION_KEYS: ['totalSessionCount', 'TotalSessionCount'],
  },

  // ── Monthly report ──────────────────────────────────────────────────────
  REPORT: {
    /** TODO_VERIFY(G-9): production recipient emails. */
    RECIPIENTS: ['TODO_VERIFY'],
    /** TODO_VERIFY(G-9): recipients used while TEST_MODE is on. */
    TEST_RECIPIENTS: ['TODO_VERIFY'],
    /** TODO_VERIFY(G-9): alert recipients (can be the same list). */
    ALERT_RECIPIENTS: ['TODO_VERIFY'],
    SUBJECT: 'Monthly Website Analytics Report — {MONTH_NAME} {YEAR}',
    BODY:
      'Dear Team,\n\nPlease find attached the website analytics report for ' +
      '{MONTH_NAME} {YEAR}, covering Google Analytics (GA4) and Microsoft ' +
      'Clarity data.\n\nThe report is also archived in Google Drive.\n\n' +
      '— Automated by OLPC Analytics (Google Apps Script)',
    /** TODO_VERIFY(G-9): Drive folder ID for PDF archive (folder URL's last part). */
    DRIVE_FOLDER_ID: 'TODO_VERIFY',
    /** PDF file naming: 'OLPC-Website-Analytics-Report-2026-01.pdf'. */
    FILE_NAME_PATTERN: 'OLPC-Website-Analytics-Report-{YEAR}-{MONTH}.pdf',
    /** Number of top and under-performing pages in the PDF (n8n showed both). */
    TOP_PAGES_COUNT: 10,
    BOTTOM_PAGES_COUNT: 10,
  },

  // ── 3-day Traffic pull schedule ──────────────────────────────────────────
  PULL3: {
    /** Pull on IST days 1, 4, 7, … (i.e. (day-1) % 3 === 0) plus the last
     *  day of every month. numOfDays is always 3 (§5.3 of the migration plan). */
    ENABLED: true,
  },

  // ── Quarterly cleanup (archive-then-clear) ───────────────────────────────
  CLEANUP: {
    ENABLED: true,
    /** Confirm with the committee — see §5.7. */
    KEEP_ARCHIVE_TABS: true,
  },

  // ── Retry policy ────────────────────────────────────────────────────────
  RETRY: {
    ATTEMPTS: 3,
    BASE_DELAY_MS: 2000, // doubled each attempt, ±20% jitter
  },

  /** Fails fast if any critical TODO_VERIFY value is still set. */
  guard(mode) {
    const critical =
      mode === 'TEST_MODE'
        ? [this.SHEETS.TEST_SPREADSHEET_ID]
        : [this.SHEETS.PROD_SPREADSHEET_ID, this.GA4.PROPERTY_ID];
    if (mode === 'REPORT') {
      critical.push(
        ...((this.MODE.TEST_MODE ? this.REPORT.TEST_RECIPIENTS : this.REPORT.RECIPIENTS)),
        this.REPORT.DRIVE_FOLDER_ID,
        this.GA4.PROPERTY_ID,
        this.SHEETS.PROD_SPREADSHEET_ID
      );
    }
    const missing = critical.filter((v) => !v || String(v).startsWith('TODO_VERIFY'));
    if (missing.length) {
      throw new Error(
        'CONFIG check failed — set these before running: ' +
          missing.join(', ') +
          '. See 00_Config.gs TODO_VERIFY items and reports/olpc-n8n-migration-plan.md §3.'
      );
    }
  },
};

/** spreadsheet ID selected by TEST_MODE (call guard() before). */
function getSpreadsheetId_() {
  return CONFIG.MODE.TEST_MODE
    ? CONFIG.SHEETS.TEST_SPREADSHEET_ID
    : CONFIG.SHEETS.PROD_SPREADSHEET_ID;
}

/** Active report recipients, honouring TEST_MODE. */
function getReportRecipients_() {
  return CONFIG.MODE.TEST_MODE
    ? CONFIG.REPORT.TEST_RECIPIENTS
    : CONFIG.REPORT.RECIPIENTS;
}

/** Active alert recipients (in TEST_MODE alerts also go to test list). */
function getAlertRecipients_() {
  return CONFIG.MODE.TEST_MODE
    ? CONFIG.REPORT.TEST_RECIPIENTS
    : CONFIG.REPORT.ALERT_RECIPIENTS;
}
