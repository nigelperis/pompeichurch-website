/**
 * ============================================================================
 * OLPC Analytics Automation — 20_ClarityApi.gs
 * ----------------------------------------------------------------------------
 * Microsoft Clarity Data Export API client.
 *
 * Verified facts (Microsoft Learn, "Clarity Data Export API", accessed Jan 2026):
 *   • Endpoint: GET https://www.clarity.ms/export-data/api/v1/project-live-insights
 *   • Auth: Authorization: Bearer <token>  (token from project Settings → Data Export)
 *   • numOfDays: 1, 2 or 3 only (last 24/48/72 hours from call time)
 *   • Max 10 requests per project per day (HTTP 429 beyond)
 *   • Max 3 dimensions per request; response ≤ 1,000 rows, not paginated
 *   • Response is in UTC
 *   • Microsoft's documented sample response spells the distinct-user metric
 *     "distantUserCount" (A-2) — both spellings are accepted below.
 * ============================================================================
 */

/**
 * Generic fetch with retry, budget check and precise error classification.
 * NEVER retries 401/403/429 (bad token / daily cap — alerting is the fix).
 */
function clarityFetch_(params, context) {
  const token = getClarityToken_();
  const query = Object.keys(params).map((k) =>
    encodeURIComponent(k) + '=' + encodeURIComponent(params[k])
  ).join('&');
  const url = CONFIG.CLARITY.API_URL + (query ? '?' + query : '');
  let attempt = 0;

  while (true) {
    clarityCountCall_(context); // increments today's counter, may throw budget alert
    try {
      const resp = UrlFetchApp.fetch(url, {
        method: 'get',
        contentType: 'application/json',
        headers: { Authorization: 'Bearer ' + token },
        followRedirects: true,
        muteHttpExceptions: true,
      });
      const code = resp.getResponseCode();
      const body = resp.getContentText();

      if (code === 200) return JSON.parse(body);

      if (code === 401 || code === 403) {
        throw new AlertableError_(
          'Clarity token rejected (' + code + '). Rotate: Clarity → Settings → Data Export → ' +
            'Generate new API token, then update Script Property "' + CONFIG.CLARITY.TOKEN_PROP + '".'
        );
      }
      if (code === 429) {
        throw new AlertableError_(
          'Clarity daily request limit reached (429 TooManyRequests). Microsoft allows 10/project/day. ' +
            'Check the ExecutionLog; reduce CONFIG.MODE.CLARITY_DAILY_CAP if repeated.'
        );
      }
      if (code >= 500 && attempt < CONFIG.RETRY.ATTEMPTS - 1) {
        attempt++;
        const delay = jitter_(CONFIG.RETRY.BASE_DELAY_MS * Math.pow(2, attempt));
        Utilities.sleep(delay);
        continue;
      }
      throw new AlertableError_('Clarity HTTP ' + code + ' — ' + body.slice(0, 300));
    } catch (e) {
      if (e instanceof AlertableError_) throw e; // already classified
      if (attempt < CONFIG.RETRY.ATTEMPTS - 1) {
        attempt++;
        Utilities.sleep(jitter_(CONFIG.RETRY.BASE_DELAY_MS * Math.pow(2, attempt)));
        continue;
      }
      throw new AlertableError_('Clarity request failed after ' + CONFIG.RETRY.ATTEMPTS + ' attempts: ' + String(e).slice(0, 300));
    }
  }
}

/** Totals for the last numOfDays days (no dimension). */
function clarityFetchTotals_(numOfDays) {
  const data = clarityFetch_({ numOfDays: numOfDays }, 'totals');
  const traffic = findMetricBlock_(data, 'Traffic');
  const row = traffic && traffic.information && traffic.information[0];
  return row || {};
}

/** Device breakdown (dimension1=Device). */
function clarityFetchDevices_(numOfDays) {
  const data = clarityFetch_({ numOfDays: numOfDays, dimension1: 'Device' }, 'devices');
  const block = findMetricBlock_(data, 'Device');
  const info = (block && block.information) || [];
  return info
    .filter((r) => r && r.Device)
    .map((r) => ({ device: r.Device, sessions: num_(firstPresent_(r, CONFIG.CLARITY.SESSION_KEYS)) }));
}

/** Views per URL (dimension1=URL) — the 3-day Traffic pull. */
function clarityFetchPages_(numOfDays) {
  const data = clarityFetch_({ numOfDays: numOfDays, dimension1: 'URL' }, 'pages');
  const block = findMetricBlock_(data, 'Popular Pages') || findMetricBlock_(data, 'Traffic');
  const info = (block && block.information) || [];
  if (info.length >= 1000) {
    logWarn_('clarityFetchPages_', 'Response hit the 1,000-row limit — lower rows may be truncated (documented API limit).');
  }
  return info
    .filter((r) => r && (r.URL || r.Url || r.url))
    .map((r) => ({
      url: r.URL || r.Url || r.url,
      sessions: num_(firstPresent_(r, CONFIG.CLARITY.SESSION_KEYS)),
    }));
}

/** Distinct users, accepting both documented spellings (A-2). */
function clarityDistinctUsers_(row) {
  const v = firstPresent_(row, CONFIG.CLARITY.DISTINCT_KEYS);
  return v === undefined ? 0 : num_(v);
}

/** Session count ("Active users" in the church's naming — A-1). */
function claritySessionCount_(row) {
  return num_(firstPresent_(row, CONFIG.CLARITY.SESSION_KEYS));
}

/** Finds the metric block whose metricName matches (case-insensitive). */
function findMetricBlock_(data, name) {
  if (!Array.isArray(data)) return null;
  const target = name.toLowerCase();
  return (
    data.find((b) => b && b.metricName && String(b.metricName).toLowerCase().includes(target)) || null
  );
}

/** Reads the token from Script Properties. */
function getClarityToken_() {
  const token = PropertiesService.getScriptProperties().getProperty(CONFIG.CLARITY.TOKEN_PROP);
  if (!token) {
    throw new AlertableError_(
      'Clarity API token missing. Open Apps Script → Project Settings → Script Properties → add "' +
        CONFIG.CLARITY.TOKEN_PROP + '" with the token from Clarity Settings → Data Export.'
    );
  }
  return token;
}

/** ── Daily request budget (Microsoft cap: 10/project/day) ───────────────── */

function clarityCallsToday_() {
  const key = 'clarity_calls_' + istFormatDate_(toIst_(new Date()), 'yyyy-MM-dd');
  return Number(PropertiesService.getScriptProperties().getProperty(key) || 0);
}

function clarityCountCall_(context) {
  const key = 'clarity_calls_' + istFormatDate_(toIst_(new Date()), 'yyyy-MM-dd');
  const n = clarityCallsToday_() + 1;
  PropertiesService.getScriptProperties().setProperty(key, String(n));
  if (n > CONFIG.MODE.CLARITY_DAILY_CAP) {
    throw new AlertableError_(
      'Self-imposed Clarity call cap (' + CONFIG.MODE.CLARITY_DAILY_CAP + '/day) exceeded (' +
        n + ' calls; context=' + context + '). Microsoft hard-caps at 10/day. Investigate the ExecutionLog.'
    );
  }
}

/**
 * Budget pre-check used by jobs before doing any work.
 * Returns false (and alerts once) if today's budget is exhausted.
 */
function clarityBudgetOk_(job) {
  const used = clarityCallsToday_();
  const cap = CONFIG.MODE.CLARITY_DAILY_CAP;
  if (used >= cap) {
    sendAlertOnce_(job, 'Clarity daily budget already exhausted (' + used + '/' + cap + ') — job skipped to protect the API quota.');
    return false;
  }
  return true;
}

/** True if the URL matches the configured exclusion patterns (G-3). */
function isExcludedUrl_(url) {
  if (!url) return true;
  const u = String(url);
  return CONFIG.CLARITY.EXCLUDE_URL_PATTERNS.some((re) => re.test(u));
}

/** Error type that must alert a human and never be retried. */
class AlertableError_ extends Error {
  constructor(message) {
    super(message);
    this.name = 'AlertableError';
  }
}
