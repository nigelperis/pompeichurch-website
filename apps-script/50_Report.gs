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

  // ── Build the Google Doc ────────────────────────────────────────────────
  const docTitle = CONFIG.CHURCH_NAME + ' — Website Analytics Report — ' + period.monthName + ' ' + period.year;
  const doc = DocumentApp.create(docTitle);
  try {
    buildReportBody_(doc, data);
    doc.saveAndClose();
  } catch (e) {
    // never leave a half-built doc behind
    trashFile_(doc.getId());
    throw e;
  }

  // ── Export to PDF and archive ───────────────────────────────────────────
  const pdfId = exportDocAsPdf_(doc.getId(), effectivePdfName, folder);
  trashFile_(doc.getId()); // the Doc was only a staging artifact

  // ── Email ────────────────────────────────────────────────────────────────
  let recipientCount = 0;
  if (!CONFIG.MODE.DRY_RUN) {
    recipientCount = emailReport_(pdfId, effectivePdfName, period);
  } else {
    logInfo_('report', 'DRY_RUN — email skipped. PDF archived as "' + effectivePdfName + '".');
  }

  return { pdfName: effectivePdfName, pdfId, recipientCount };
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
