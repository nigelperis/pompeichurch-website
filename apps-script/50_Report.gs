// Build a three-section A4 report directly. Google Docs HTML import drops
// the n8n template's page breaks, column widths and side-by-side cards.
/**
 * Builds the report from GA4 + month-filtered Clarity data and delivers it.
 * @return {{pdfName:string, pdfId:string, recipientCount:number}}
 */
function buildAndSendMonthlyReport_(data) {
  const period = data.period;
  if (data.claritySnapshot) throw new Error('Dashboard comparisons cannot be emailed');
  const basePdfName = reportFileName_(period);
  const pdfName = CONFIG.MODE.TEST_MODE
    ? basePdfName + ' TEST-' + istFormatDate_(new Date(), 'yyyyMMdd-HHmmss')
    : basePdfName;
  // ── Duplicate-send guards ────────────────────────────────────────────────
  const folder = getReportFolder_();
  const existing = CONFIG.MODE.TEST_MODE ? [] : findFilesInFolder_(folder, pdfName);
  if (existing.length) {
    logWarn_('report', 'PDF "' + pdfName + '" already exists in the archive folder — regeneration skipped.');
    return { pdfName, pdfId: existing[0].getId(), recipientCount: 0 };
  }

  const model = reportModel_(data);
  if (model.clarity == null || model.ga == null || !model.high.length || !model.devices.some(d => d.clarityUsers !== '—') ||
      !model.high.concat(model.low).some(p => p.clarityViews !== '—')) {
    throw new AlertableError_('Missing Clarity or GA4 data. Check daily coverage, page and device rows before sending.');
  }
  const pdf = Utilities.newBlob(renderReportPdf_(model), 'application/pdf', pdfName);
  const pdfId = folder.createFile(pdf).getId();

  // ── Email ────────────────────────────────────────────────────────────────
  let recipientCount = 0;
  if (!CONFIG.MODE.DRY_RUN) {
    recipientCount = emailReport_(pdfId, pdfName, period);
  } else {
    logInfo_('report', 'DRY_RUN — email skipped. PDF archived as "' + pdfName + '".');
  }

  return { pdfName, pdfId, recipientCount };
}

function reportModel_(data) {
  const period = data.period;
  const clarity = data.claritySnapshot || {
    pages: readTrafficRowsForReport_(period),
    devices: readDeviceRowsForReport_(period),
    average: readClarityAverageForReport_(period),
  };
  const month = period.year + '-' + period.month;
  if (data.claritySnapshot && clarity.month !== month) throw new Error('Wrong dashboard period');
  const sessions = new Map();
  for (const row of clarity.pages) {
    const path = reportPath_(row.url);
    if (path) sessions.set(path, (sessions.get(path) || 0) + row.sessions);
  }
  const views = new Map();
  for (const row of data.pages) {
    const path = reportPath_(row.path);
    if (path && row.views > 0) views.set(path, (views.get(path) || 0) + row.views);
  }
  const ranked = Array.from(views, ([path, ga4Views]) => ({
    path, ga4Views, clarityViews: sessions.get(path) ?? '—',
  })).sort((a,b) => b.ga4Views - a.ga4Views || a.path.localeCompare(b.path));
  const combinedPages = ranked.slice(0, 10);
  const leastActivePages = ranked.slice(10)
    .sort((a,b) => a.ga4Views - b.ga4Views || a.path.localeCompare(b.path)).slice(0, 10);

  const deviceAliases = {
    mobile: 'Mobile',
    desktop: 'Desktop',
    pc: 'Desktop',
    tablet: 'Tablet',
    'smart tv': 'Smart TV',
    tv: 'Smart TV',
    other: 'Other',
  };
  const canonicalDevice = (name) => {
    const key = String(name || '').trim().toLowerCase();
    return deviceAliases[key] || String(name || '').trim() || 'Other';
  };
  const deviceMap = {};
  (data.deviceBreakdown || []).forEach((d) => {
    const name = canonicalDevice(d.device);
    if (!deviceMap[name]) deviceMap[name] = {
      device: name,
      ga4Users: 0,
      clarityUsers: d.clarityUsers !== undefined ? d.clarityUsers : null,
    };
    deviceMap[name].ga4Users += Number(d.users || 0);
  });
  clarity.devices.forEach((d) => {
    const name = canonicalDevice(d.name);
    if (!deviceMap[name]) deviceMap[name] = { device: name, ga4Users: null, clarityUsers: 0 };
    deviceMap[name].clarityUsers = (deviceMap[name].clarityUsers || 0) + d.count;
  });
  const combinedDevices = Object.values(deviceMap).map((d) => ({
    device: d.device,
    ga4Users: d.ga4Users ?? '—',
    clarityUsers: d.clarityUsers ?? '—',
  }));

  return {
    generated: istFormatDate_(new Date(), 'dd/MM/yyyy'),
    high: combinedPages, low: leastActivePages, devices: combinedDevices,
    ga: data.activeUsers, clarity: clarity.average, month,
    snapshot: Boolean(data.claritySnapshot),
    monthlyUsers: data.monthlyUsers,
    monthlySessions: clarity.totalSessions,
  };
}

function formatReportNumber_(value) {
  if (value === undefined || value === null || value === '—' || value === '') return '—';
  const n = Number(value);
  return Number.isNaN(n) ? String(value) : n.toLocaleString('en-IN');
}


/** Drive folder for PDF archives (created if missing — but config is checked first). */
function getReportFolder_() {
  const id = CONFIG.REPORT.DRIVE_FOLDER_ID;
  if (!id || id === 'TODO_VERIFY') {
    throw new AlertableError_('Drive folder ID not configured (CONFIG.REPORT.DRIVE_FOLDER_ID).');
  }
  try {
    const archive = DriveApp.getFolderById(id);
    if (!CONFIG.MODE.TEST_MODE) return archive;
    const name = 'Apps Script TEST';
    const folders = archive.getFoldersByName(name);
    return folders.hasNext() ? folders.next() : archive.createFolder(name);
  } catch (e) {
    throw new AlertableError_('Cannot open Drive folder "' + id + '" — check the ID and that the script account has access.');
  }
}

/** Sends the email with the PDF attached. Returns recipient count. */
function emailReport_(pdfId, pdfName, period) {
  const recipients = getReportRecipients_();
  const valid = (recipients || []).filter((r) => r && !String(r).startsWith('TODO_VERIFY'));
  if (!valid.length) {
    throw new AlertableError_('No report recipients configured — email skipped.');
  }

  const quota = MailApp.getRemainingDailyQuota();
  if (quota < valid.length) {
    throw new AlertableError_('Gmail daily quota too low (' + quota + ' remaining, ' + valid.length + ' needed) — email skipped to avoid partial sends.');
  }

  const subject = CONFIG.REPORT.SUBJECT
    .replace('{MONTH_NAME}', period.monthName)
    .replace('{YEAR}', String(period.year));
  const body = CONFIG.REPORT.BODY
    .replace('{MONTH_NAME}', period.monthName)
    .replace('{YEAR}', String(period.year));

  const pdf = DriveApp.getFileById(pdfId);
  const to = valid.join(',');
  MailApp.sendEmail({
    to: to,
    subject: subject,
    body: body,
    attachments: [pdf.getBlob().setName(pdfName + '.pdf')],
    name: CONFIG.CHURCH_NAME + ' Analytics Automation',
  });
  logInfo_('emailReport_', 'Email sent to ' + valid.length + ' recipient(s): ' + to);
  return valid.length;
}

/** Finds files by exact name in a folder. */
function findFilesInFolder_(folder, name) {
  const it = folder.getFilesByName(name);
  const files = [];
  while (it.hasNext()) files.push(it.next());
  return files;
}

function reportFileName_(period) {
  return CONFIG.REPORT.FILE_NAME_PATTERN
    .replace('{MONTH_SHORT}', period.monthName.slice(0, 3))
    .replace('{YEAR}', String(period.year));
}
