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
  if (!row || firstPresent_(row, CONFIG.CLARITY.DISTINCT_KEYS) == null)
    throw new AlertableError_('Clarity Traffic totals missing');
  claritySessions_(row);
  return row;
}

function claritySessions_(r) {
  const v = firstPresent_(r, [...CONFIG.CLARITY.SESSION_KEYS, 'sessionsCount', 'SessionsCount', 'sessionCount', 'SessionCount']);
  if (v == null || !/^\d+$/.test(String(v).replace(/,/g, '')))
    throw new AlertableError_('Clarity session count missing or invalid');
  return num_(v);
}

/** Device breakdown (dimension1=Device). */
function clarityFetchDevices_(numOfDays) {
  const data = clarityFetch_({ numOfDays: numOfDays, dimension1: 'Device' }, 'devices');
  const device = findMetricBlock_(data, 'Device');
  const traffic = findMetricBlock_(data, 'Traffic');
  const info = [device, traffic].map(b => b && b.information)
    .find(rows => rows && rows.some(r => r.Device || r.name || r.device));
  if (!info) throw new AlertableError_('Missing Clarity device breakdown');
  return info.map(r => {
    const name = r.Device || r.name || r.device;
    if (!name) throw new AlertableError_('Missing Clarity device name');
    return { device: name, sessions: claritySessions_(r) };
  });
}

// Keep pagination and campaign visits while discarding query values before storage.
function reportPath_(url) {
  const path = String(url || '').trim().replace(/^https?:\/\/(?:www\.)?pompeichurch\.in(?=\/)/i, '').split(/[?#]/)[0];
  if (!/^\/(?!\/)/.test(path) || /^\/(kok\/?)?$/.test(path) ||
      /\.(js|css|json|xml|png|jpg|jpeg|gif|svg|ico)$/i.test(path)) return '';
  return path;
}

function clarityFetchPages_(numOfDays) {
  const data = clarityFetch_({ numOfDays, dimension1: 'URL' }, 'pages');
  // Use the Traffic block, not Popular Pages (different fields and scope).
  const traffic = findMetricBlock_(data, 'Traffic');
  const info = traffic && traffic.information;
  if (!info || !info.length) throw new AlertableError_('Clarity Traffic URL data missing');
  if (info.length >= 1000) throw new AlertableError_('Clarity URL export reached its 1,000-row limit. Check coverage before reporting.');
  const totals = new Map();
  for (const r of info) {
    const path = reportPath_(r.URL || r.Url || r.url);
    if (path) totals.set(path, (totals.get(path) || 0) + claritySessions_(r));
  }
  return Array.from(totals, ([path, sessions]) => ({ url: 'https://pompeichurch.in' + path, sessions }));
}

function clarityDistinctUsers_(row) {
  const v = firstPresent_(row, CONFIG.CLARITY.DISTINCT_KEYS);
  return v === undefined ? 0 : num_(v);
}

/** Session count ("Active users" in the church's naming — A-1). */
function claritySessionCount_(row) {
  return claritySessions_(row);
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
  if (n > CONFIG.MODE.CLARITY_DAILY_CAP) {
    throw new AlertableError_(
      'Self-imposed Clarity call cap (' + CONFIG.MODE.CLARITY_DAILY_CAP + '/day) exceeded (' +
        n + ' calls; context=' + context + '). Microsoft hard-caps at 10/day. Investigate the ExecutionLog.'
    );
  }
  PropertiesService.getScriptProperties().setProperty(key, String(n));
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
/** Error type that must alert a human and never be retried. */
class AlertableError_ extends Error {
  constructor(message) {
    super(message);
    this.name = 'AlertableError';
  }
}
