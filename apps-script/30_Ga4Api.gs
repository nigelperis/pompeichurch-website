/**
 * ============================================================================
 * OLPC Analytics Automation — 30_Ga4Api.gs
 * ----------------------------------------------------------------------------
 * GA4 Data API v1 via the AnalyticsData advanced service (thin wrapper around
 * the public API; Apps Script handles authorization natively — no OAuth client).
 *
 * The three reports mirror the n8n "GA4 Data Collection" workflow:
 *   1. Page views per page path  → top / under-performing pages
 *   2. Active users by month      → "average users per month"
 *   3. Active users by device category
 *
 * API names (G-2) are declared as constants so they can be confirmed against
 * the n8n JSON in one place. Date ranges are interpreted in the property's
 * time zone (G-10).
 * ============================================================================
 */

/** TODO_VERIFY(G-2): confirm these against the n8n GA4 node JSON. */
const GA4_NAMES = {
  /** "Views on pages" — most likely screenPageViews (GA4 UI "Views"). */
  VIEWS_METRIC: 'screenPageViews',
  /** "Page path and screen class" dimension (n8n doc wording). */
  PAGE_DIMENSION: 'unifiedPagePathScreenClass',
  /** Month dimension for the monthly active-users report. */
  MONTH_DIMENSION: 'month',
  /** Device category dimension. */
  DEVICE_DIMENSION: 'deviceCategory',
  /** Active users metric. */
  ACTIVE_USERS: 'activeUsers',
};

/**
 * Page views per page path for the date range.
 * n8n: Get a report(x) → Code node (remove home pages, sort desc).
 * Home-page filtering is applied here exactly as configured (G-3).
 * @return {Array<{path:string, views:number}>} sorted descending by views
 */
function ga4FetchPageViews_(range) {
  const request = {
    dimensions: [{ name: GA4_NAMES.PAGE_DIMENSION }],
    metrics: [{ name: GA4_NAMES.VIEWS_METRIC }],
    dateRanges: [{ startDate: range.start, endDate: range.end }],
    limit: CONFIG.GA4.MAX_PAGE_ROWS,
    returnPropertyQuota: true,
  };
  const report = retryGa4_( () =>
    AnalyticsData.Properties.runReport(request, 'properties/' + CONFIG.GA4.PROPERTY_ID)
  );
  const rows = (report && report.rows) || [];
  const out = rows
    .map((r) => ({
      path: r.dimensionValues[0].value,
      views: Number(r.metricValues[0].value),
    }))
    .filter((p) => !isExcludedPath_(p.path)); // home pages removed (n8n parity)
  out.sort((a, b) => b.views - a.views);        // descending (n8n parity)
  return out;
}

/**
 * Total active users for the month (Month dimension, as in n8n).
 * @return {number}
 */
function ga4FetchMonthlyActiveUsers_(range) {
  const request = {
    dimensions: [{ name: GA4_NAMES.MONTH_DIMENSION }],
    metrics: [{ name: GA4_NAMES.ACTIVE_USERS }],
    dateRanges: [{ startDate: range.start, endDate: range.end }],
    returnPropertyQuota: true,
  };
  const report = retryGa4_( () =>
    AnalyticsData.Properties.runReport(request, 'properties/' + CONFIG.GA4.PROPERTY_ID)
  );
  const rows = (report && report.rows) || [];
  if (!rows.length) {
    logWarn_('ga4FetchMonthlyActiveUsers_', 'GA4 returned 0 rows for ' + range.start + '..' + range.end);
    return 0;
  }
  return rows.reduce((s, r) => s + Number(r.metricValues[0].value), 0);
}

/**
 * Device category breakdown of active users for the month.
 * @return {Array<{device:string, users:number}>} sorted descending
 */
function ga4FetchDeviceBreakdown_(range) {
  const request = {
    dimensions: [{ name: GA4_NAMES.DEVICE_DIMENSION }],
    metrics: [{ name: GA4_NAMES.ACTIVE_USERS }],
    dateRanges: [{ startDate: range.start, endDate: range.end }],
    returnPropertyQuota: true,
  };
  const report = retryGa4_( () =>
    AnalyticsData.Properties.runReport(request, 'properties/' + CONFIG.GA4.PROPERTY_ID)
  );
  const rows = (report && report.rows) || [];
  return rows
    .map((r) => ({
      device: r.dimensionValues[0].value,
      users: Number(r.metricValues[0].value),
    }))
    .sort((a, b) => b.users - a.users);
}

/** GA4 with retry + backoff per Google's 429/5xx guidance. */
function retryGa4_(fn) {
  let attempt = 0;
  while (true) {
    try {
      return fn();
    } catch (e) {
      const msg = String((e && e.message) || e);
      const retriable = /429|RESOURCE_EXHAUSTED|500|INTERNAL|502|503|UNAVAILABLE|504|DEADLINE/i.test(msg);
      if (retriable && attempt < CONFIG.RETRY.ATTEMPTS - 1) {
        attempt++;
        Utilities.sleep(jitter_(CONFIG.RETRY.BASE_DELAY_MS * Math.pow(2, attempt)));
        continue;
      }
      throw new AlertableError_('GA4 request failed: ' + msg.slice(0, 300));
    }
  }
}

/**
 * Home-page filter for GA4 page paths.
 * TODO_VERIFY(G-3): n8n's exact rule — is it exactly "/" or also "/?" variants?
 */
function isExcludedPath_(path) {
  const p = String(path || '');
  if (p === '/' || p === '') return true;
  // Home + query string only, e.g. "/?utm=..." (mirrors the URL rules)
  if (/^\/(\?.*)?$/.test(p)) return true;
  return false;
}
