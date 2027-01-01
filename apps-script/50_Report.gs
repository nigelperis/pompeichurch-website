/**
 * ============================================================================
 * OLPC Analytics Automation — 50_Report.gs
 * ----------------------------------------------------------------------------
 * Monthly report: builds a Google Doc, exports it to PDF via the Drive API
 * (files/export, verified route), archives the PDF in the configured Drive
 * folder, and emails it — with strict duplicate-send protection.
 *
 * This replaces n8n's "PDFMunk" HTML→PDF node (G-12). The layout will not be
 * pixel-identical to the old PDFs; the committee approves it during Phase 3
 * (dry run) of the migration plan.
 *
 * DRY_RUN = true  → PDF generated + archived, NO email sent.
 * TEST_MODE = true → test spreadsheet + test recipients (still no prod data).
 * ============================================================================
 */

/**
 * Builds the report from GA4 + Summary data and delivers it.
 * @return {{pdfName:string, pdfId:string, recipientCount:number}}
 */
function buildAndSendMonthlyReport_(data) {
  const period = data.period;
  const fileLabel = period.year + '-' + String(period.month).padStart(2, '0');
  const pdfName = CONFIG.REPORT.FILE_NAME_PATTERN
    .replace('{YEAR}', String(period.year))
    .replace('{MONTH}', String(period.month).padStart(2, '0'));
  const testPdfName = CONFIG.MODE.TEST_MODE
    ? pdfName.replace(/\.pdf$/i, '-TEST-' +
      Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyyMMdd-HHmm') + '.pdf')
    : pdfName;
  const effectivePdfName = testPdfName;

  // ── Duplicate-send guards ────────────────────────────────────────────────
  const folder = getReportFolder_();
  const existing = findFilesInFolder_(folder, effectivePdfName);
  if (existing.length) {
    logWarn_('report', 'PDF "' + effectivePdfName + '" already exists in the archive folder — regeneration skipped.');
    return { pdfName: effectivePdfName, pdfId: existing[0].getId(), recipientCount: 0 };
  }

  // ── Build the n8n-style HTML report and convert it to PDF ────────────────
  const html = buildReportHtml_(data);
  const pdfId = exportHtmlAsPdf_(html, effectivePdfName, folder);

  // ── Email ────────────────────────────────────────────────────────────────
  let recipientCount = 0;
  if (!CONFIG.MODE.DRY_RUN) {
    recipientCount = emailReport_(pdfId, effectivePdfName, period);
  } else {
    logInfo_('report', 'DRY_RUN — email skipped. PDF archived as "' + effectivePdfName + '".');
  }

  return { pdfName: effectivePdfName, pdfId, recipientCount };
}

/** Builds the same styled HTML used by the n8n monthly report. */
function buildReportHtml_(data) {
  const period = data.period;
  const clarity = parseSummaryForReport_(data.summaryRows);
  const ga4Pages = (data.pages || []).filter((p) => p.path !== '/' && p.path !== '');
  const ga4PageMap = {};
  ga4Pages.forEach((p) => {
    ga4PageMap[p.path] = {
      displayPath: p.path,
      ga4Views: Number(p.views),
      clarityViews: null,
    };
  });
  clarity.pages.forEach((p) => {
    const key = p.url;
    if (!ga4PageMap[key]) ga4PageMap[key] = { displayPath: key, ga4Views: null, clarityViews: null };
    ga4PageMap[key].clarityViews = p.count;
    if (key.endsWith('/')) ga4PageMap[key].displayPath = key;
  });

  const allSortedPages = Object.keys(ga4PageMap).map((key) => {
    const p = ga4PageMap[key];
    return {
      path: p.displayPath,
      ga4Views: p.ga4Views !== null ? p.ga4Views : '—',
      clarityViews: p.clarityViews !== null ? p.clarityViews : '—',
    };
  }).sort((a, b) => {
    const av = (a.ga4Views !== '—' ? Number(a.ga4Views) : 0) + (a.clarityViews !== '—' ? Number(a.clarityViews) : 0);
    const bv = (b.ga4Views !== '—' ? Number(b.ga4Views) : 0) + (b.clarityViews !== '—' ? Number(b.clarityViews) : 0);
    return bv - av;
  });

  const combinedPages = allSortedPages.slice(0, 10);
  const combinedPaths = new Set(combinedPages.map((p) => p.path));
  const slugRegex = /\/(obituary|events|parishioners-achievements)\/[^\/]+\/?$/;
  const hasActivity = (p) =>
    p.ga4Views !== '—' && Number(p.ga4Views) > 0 &&
    p.clarityViews !== '—' && Number(p.clarityViews) > 0;
  const leastActivePages = allSortedPages.slice().reverse()
    .filter((p) => !combinedPaths.has(p.path) && hasActivity(p) && !slugRegex.test(p.path))
    .slice(0, 10);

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
    if (!deviceMap[name]) deviceMap[name] = { device: name, ga4Users: 0, clarityUsers: null };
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

  const escapeHtml = (value) => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
  const formatNumber = (value) => {
    if (value === undefined || value === null || value === '—' || value === '') return '—';
    const parsed = Number(value);
    return Number.isNaN(parsed) ? value : parsed.toLocaleString('en-IN');
  };
  const pageRows = (items) => items.map((item) => `
    <tr>
      <td class="path-cell"><a href="${escapeHtml('https://pompeichurch.in' + item.path)}" target="_blank">${escapeHtml(item.path)}</a></td>
      <td class="text-right ga4-val">${escapeHtml(formatNumber(item.ga4Views))}</td>
      <td class="text-right clarity-val">${escapeHtml(formatNumber(item.clarityViews))}</td>
    </tr>`).join('');
  const deviceRows = combinedDevices.map((item) => `
    <tr>
      <td class="capitalize">${escapeHtml(item.device)}</td>
      <td class="text-right ga4-val">${escapeHtml(formatNumber(item.ga4Users))}</td>
      <td class="text-right clarity-val">${escapeHtml(formatNumber(item.clarityUsers))}</td>
    </tr>`).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>OLPC Performance Comparison</title>
<style>
@page { size: A4; margin: 20mm; }
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #111827; line-height: 1.6; background-color: #ffffff; }
.report-header { border-bottom: 3px solid #111827; padding-bottom: 16px; margin-bottom: 24px; }
.report-header h1 { font-size: 24px; font-weight: 700; letter-spacing: -0.5px; margin-bottom: 4px; }
.report-header p { font-size: 13px; color: #6b7280; text-transform: uppercase; letter-spacing: 1px; }
.section-title { font-size: 14px; color: #374151; text-transform: uppercase; letter-spacing: 1px; font-weight: 700; margin: 0 0 16px 0; border-left: 4px solid #3b82f6; padding-left: 12px; }
table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
th { background-color: #111827; color: #ffffff; text-align: left; padding: 12px 16px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; font-weight: 600; }
td { padding: 14px 16px; border-bottom: 1px solid #e5e7eb; font-size: 14px; }
tr:nth-child(even) { background-color: #f9fafb; }
.path-cell { word-break: break-all; }
a { color: #2563eb; text-decoration: none; font-weight: 500; }
.text-right { text-align: right; }
.capitalize { text-transform: capitalize; }
.ga4-val { font-weight: 600; color: #1f2937; }
.clarity-val { font-weight: 600; color: #4b5563; }
.kpi-container { display: flex; gap: 24px; margin-top: 16px; margin-bottom: 20px; }
.kpi-card { flex: 1; padding: 24px; background-color: #f3f4f6; border-radius: 4px; border-left: 4px solid; }
.kpi-card.ga4 { border-left-color: #3b82f6; }
.kpi-card.clarity { border-left-color: #10b981; }
.kpi-value { font-size: 32px; font-weight: 700; color: #111827; margin-bottom: 8px; }
.kpi-label { font-size: 12px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.5px; font-weight: 600; }
.page-section { padding-top: 10px; }
.page-break { page-break-after: always; break-after: page; }
.footer { margin-top: 32px; font-size: 11px; color: #9ca3af; text-align: center; }
.report-link-container { display: flex; align-items: center; justify-content: space-between; padding: 20px 24px; background-color: #f3f4f6; border-radius: 4px; border-left: 4px solid #111827; margin-top: 10px; }
.report-link-text { font-size: 14px; color: #374151; font-weight: 500; }
.report-btn { display: inline-block; background-color: #111827; color: #ffffff; padding: 10px 20px; border-radius: 4px; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; text-decoration: none; }
</style>
</head>
<body>
  <div class="report-header">
    <h1>OLPC Performance Comparison</h1>
    <p>Google Analytics vs. Microsoft Clarity</p>
    <p>Generated ${istFormatDate_(toIst_(new Date()), 'dd/MM/yyyy')}</p>
  </div>
  <div class="page-section page-break">
    <div class="section-title">1. Highest Activity Pages</div>
    <table><thead><tr><th style="width:50%;">Page Path</th><th class="text-right" style="width:25%;">GA4 Views</th><th class="text-right" style="width:25%;">Clarity Views</th></tr></thead><tbody>${pageRows(combinedPages)}</tbody></table>
  </div>
  <div class="page-section page-break">
    <div class="section-title">2. Least Activity Pages</div>
    <table><thead><tr><th style="width:50%;">Page Path</th><th class="text-right" style="width:25%;">GA4 Views</th><th class="text-right" style="width:25%;">Clarity Views</th></tr></thead><tbody>${pageRows(leastActivePages)}</tbody></table>
  </div>
  <div class="page-section" style="margin-bottom: 40px;">
    <div class="section-title">3. Average Active Users</div>
    <div class="kpi-container">
      <div class="kpi-card ga4"><div class="kpi-value">${escapeHtml(formatNumber(data.activeUsers))}</div><div class="kpi-label">Google Analytics (GA4)</div></div>
      <div class="kpi-card clarity"><div class="kpi-value">${escapeHtml(formatNumber(clarity.avgUsers))}</div><div class="kpi-label">Microsoft Clarity</div></div>
    </div>
  </div>
  <div class="page-section" style="margin-bottom: 40px;">
    <div class="section-title">4. Device Category Breakdown</div>
    <table><thead><tr><th style="width:50%;">Device Type</th><th class="text-right" style="width:25%;">GA4 Users</th><th class="text-right" style="width:25%;">Clarity Users</th></tr></thead><tbody>${deviceRows}</tbody></table>
  </div>
  <div class="page-section">
    <div class="section-title">5. Data Studio</div>
    <div class="report-link-container">
      <div class="report-link-text">View the live Data Studio dashboard tracking OLPC website growth.</div>
      <a href="https://datastudio.google.com/reporting/e28c79e3-e0be-4ca1-998f-7baa83bb936b" target="_blank" class="report-btn">View Live Report</a>
    </div>
  </div>
  <div class="footer">Automatically generated analytics report.</div>
</body>
</html>`;
}

function parseSummaryForReport_(rows) {
  const norm = (value) => String(value ?? '').trim().toLowerCase();
  const out = { pages: [], devices: [], avgUsers: '—' };
  if (!rows || !rows.length) return out;
  const labelCol = 0;
  const valueCol = 1;
  const headers = new Set(['url', 'devicename', 'avg active users/day']);
  const findHeader = (header) => rows.findIndex((row) => norm(row[labelCol]) === norm(header));
  const parseNum = (value) => {
    if (value === null || value === undefined) return null;
    const text = String(value).replace(/,/g, '').trim();
    if (!text) return null;
    const number = Number(text);
    return Number.isFinite(number) ? number : null;
  };
  const readSection = (header) => {
    const start = findHeader(header);
    if (start === -1) return [];
    const section = [];
    for (let i = start + 1; i < rows.length; i++) {
      const label = String(rows[i][labelCol] ?? '').trim();
      const value = parseNum(rows[i][valueCol]);
      if (!label) break;
      if (headers.has(norm(label))) break;
      if (value === null) break;
      section.push({ label, value });
    }
    return section;
  };
  out.pages = readSection('Url').map((r) => {
    const match = String(r.label).match(/^https?:\/\/[^\/]+(\/.*)$/);
    return { url: match ? match[1] : r.label, count: r.value };
  });
  out.devices = readSection('DeviceName').map((r) => ({ name: r.label, count: r.value }));
  const avgIndex = findHeader('Avg Active Users/Day');
  if (avgIndex !== -1 && rows[avgIndex + 1]) {
    const avg = parseNum(rows[avgIndex + 1][valueCol]);
    if (avg !== null) out.avgUsers = avg;
  }
  return out;
}

/** Converts HTML to a Google Document and exports a PDF for the same n8n layout. */
function exportHtmlAsPdf_(html, pdfName, folder) {
  const htmlBlob = Utilities.newBlob(html, 'text/html', pdfName + '.html');
  const docFile = Drive.Files.insert({
    title: pdfName,
    mimeType: 'application/vnd.google-apps.document',
  }, htmlBlob);
  const pdfBlob = Drive.Files.export(docFile.id, 'application/pdf', { alt: 'media' });
  const file = folder.createFile(pdfBlob.setName(pdfName));
  file.setDescription('OLPC monthly analytics report, generated by Google Apps Script.');
  DriveApp.getFileById(docFile.id).setTrashed(true);
  return file.getId();
}

/** Writes the full report structure into the Google Doc. */
function buildReportBody_(doc, data) {
  const b = doc.getBody();
  const period = data.period;

  // Title
  b.appendParagraph(CONFIG.CHURCH_NAME + ' — Website Analytics')
    .setHeading(DocumentApp.ParagraphHeading.HEADING1);
  b.appendParagraph('Monthly report for ' + period.monthName + ' ' + period.year)
    .setHeading(DocumentApp.ParagraphHeading.HEADING2);
  b.appendParagraph('Generated automatically on ' + istFormatDate_(toIst_(new Date()), 'dd MMMM yyyy, HH:mm') + ' IST. Sources: Google Analytics (GA4) and Microsoft Clarity.')
    .setItalic(true);

  // ── Section 1: GA4 — average active users (headline metric) ─────────────
  b.appendParagraph('1. Average Active Users (GA4)').setHeading(DocumentApp.ParagraphHeading.HEADING2);
  const daysInMonth = period.daysInMonth;
  const avgUsers = daysInMonth ? (data.activeUsers / daysInMonth).toFixed(1) : '0.0';
  b.appendParagraph('Total active users: ' + data.activeUsers);
  b.appendParagraph('Average active users per day: ' + avgUsers + ' (total ÷ ' + daysInMonth + ' days)');
  b.appendParagraph('Note: averaging method preserved from the n8n workflow (G-4 — confirm the exact formula in the n8n JSON).')
    .setItalic(true);

  // ── Section 2: GA4 — device breakdown ───────────────────────────────────
  b.appendParagraph('2. Device Breakdown (GA4)').setHeading(DocumentApp.ParagraphHeading.HEADING2);
  if (data.deviceBreakdown.length) {
    appendTable_(b, ['Device', 'Active Users'], data.deviceBreakdown.map((d) => [d.device, String(d.users)]));
  } else {
    b.appendParagraph('No device data returned.');
  }

  // ── Section 3: GA4 — top pages ─────────────────────────────────────────
  b.appendParagraph('3. Top ' + CONFIG.REPORT.TOP_PAGES_COUNT + ' Pages (GA4)').setHeading(DocumentApp.ParagraphHeading.HEADING2);
  if (data.pages.length) {
    const top = data.pages.slice(0, CONFIG.REPORT.TOP_PAGES_COUNT);
    appendTable_(b, ['#', 'Page Path', 'Views'], top.map((p, i) => [String(i + 1), p.path, String(p.views)]));
  } else {
    b.appendParagraph('No page data returned.');
  }

  // ── Section 4: GA4 — underperforming pages ──────────────────────────────
  b.appendParagraph('4. Underperforming Pages (GA4)').setHeading(DocumentApp.ParagraphHeading.HEADING2);
  if (data.pages.length) {
    const bottom = data.pages.slice(-CONFIG.REPORT.BOTTOM_PAGES_COUNT).reverse();
    appendTable_(b, ['#', 'Page Path', 'Views'], bottom.map((p, i) => [String(i + 1), p.path, String(p.views)]));
  } else {
    b.appendParagraph('No page data returned.');
  }

  // ── Section 5: Clarity Summary (formula-computed, read-only) ────────────
  b.appendParagraph('5. Clarity Summary (from Summary sheet formulas)').setHeading(DocumentApp.ParagraphHeading.HEADING2);
  if (data.summaryRows.length) {
    const header = data.summaryRows[0].map((c) => String(c));
    const bodyRows = data.summaryRows.slice(1).map((r) => r.map((c) => (c instanceof Date ? istFormatDate_(c, 'yyyy-MM-dd') : String(c))));
    appendTable_(b, header, bodyRows);
  } else {
    b.appendParagraph('Summary sheet empty or not found.');
  }

  b.appendParagraph('— End of report —').setItalic(true);
}

/** Renders a simple bordered table into the doc body. */
function appendTable_(body, headers, rows) {
  if (!rows.length) {
    body.appendParagraph('(no rows)');
    return;
  }
  const t = body.appendTable();
  const headerRow = t.appendTableRow();
  headers.forEach((h) => headerRow.appendTableCell(String(h)).setBold(true));
  rows.forEach((r) => {
    const row = t.appendTableRow();
    r.forEach((c) => row.appendTableCell(String(c)));
  });
}

/** Drive folder for PDF archives (created if missing — but config is checked first). */
function getReportFolder_() {
  const id = CONFIG.REPORT.DRIVE_FOLDER_ID;
  if (!id || id === 'TODO_VERIFY') {
    throw new AlertableError_('Drive folder ID not configured (CONFIG.REPORT.DRIVE_FOLDER_ID).');
  }
  try {
    return DriveApp.getFolderById(id);
  } catch (e) {
    throw new AlertableError_('Cannot open Drive folder "' + id + '" — check the ID and that the script account has access.');
  }
}

/**
 * Exports a Google Doc to PDF using the Drive API v3 files/export endpoint
 * (verified: DriveApp.getFileSync requires a restricted scope, so we use
 * DriveApp to locate + create the file and the advanced Drive service is NOT
 * required — DriveApp can create PDFs directly from a blob).
 */
function exportDocAsPdf_(docId, pdfName, folder) {
  const docBlob = DriveApp.getFileById(docId).getBlob();
  const pdfBlob = docBlob.getAs('application/pdf').setName(pdfName);
  const file = folder.createFile(pdfBlob);
  file.setDescription('OLPC monthly analytics report, generated by Google Apps Script.');
  return file.getId();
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
    attachments: [pdf.getAs('application/pdf')],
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

/** Moves a file to trash (used for staging docs). */
function trashFile_(fileId) {
  DriveApp.getFileById(fileId).setTrashed(true);
}
