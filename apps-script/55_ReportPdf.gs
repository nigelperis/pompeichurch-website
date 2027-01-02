// Print geometry measured in points from the December n8n report. All PDF
// objects are ASCII, so string offsets are byte offsets in the cross-reference.
function renderReportPdf_(model) {
  const objects = ['', ''];
  const add = (value) => objects.push(value);
  const font = (name) =>
    add('<< /Type /Font /Subtype /Type1 /BaseFont /' + name + ' /Encoding /WinAnsiEncoding >>');
  const regular = font('Helvetica'),
    bold = font('Helvetica-Bold');
  const pages = [];
  let drawing = '',
    links = [];
  const widths = [
    [
      278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556,
      556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667,
      611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667,
      667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500,
      222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
    ],
    [
      278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556,
      556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667,
      611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667,
      667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556,
      278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
    ],
  ];
  const width = (s, size, strong, gap) =>
    Array.from(s).reduce(
      (w, ch) => w + (size * (widths[strong ? 1 : 0][ch.charCodeAt(0) - 32] || 1000)) / 1000 + gap,
      0,
    );
  const num = (n) => Number(n.toFixed(3));
  const rgb = (hex) =>
    hex
      .match(/../g)
      .map((v) => num(parseInt(v, 16) / 255))
      .join(' ') + ' rg ';
  const literal = (s) =>
    String(s)
      .replace(/[\\()]/g, '\\$&')
      .replace(/—/g, '\\227');
  function box(x, y, w, h, color) {
    drawing += rgb(color) + [x, num(841.92 - y - h), w, h].join(' ') + ' re f\n';
  }
  function card(x, y, w, h, color) {
    // Three-point corner radius from the original four CSS pixels.
    const b = num(841.92 - y - h),
      t = num(841.92 - y),
      r = x + w;
    drawing +=
      rgb(color) +
      [
        [x + 3, b, 'm'],
        [r - 3, b, 'l'],
        [r - 1.343, b, r, b + 1.343, r, b + 3, 'c'],
        [r, t - 3, 'l'],
        [r, t - 1.343, r - 1.343, t, r - 3, t, 'c'],
        [x + 3, t, 'l'],
        [x + 1.343, t, x, t - 1.343, x, t - 3, 'c'],
        [x, b + 3, 'l'],
        [x, b + 1.343, x + 1.343, b, x + 3, b, 'c f'],
      ]
        .map((row) => row.join(' '))
        .join(' ') +
      '\n';
  }
  function text(s, x, y, size, color, strong = false, gap = 0, right = false) {
    s = String(s);
    if (/[^ -~—]/.test(s)) throw new Error('Unsupported PDF label');
    if (right) x -= width(s, size, strong, gap);
    drawing +=
      rgb(color) +
      'BT /' +
      (strong ? 'B' : 'R') +
      ' ' +
      size +
      ' Tf ' +
      gap +
      ' Tc ' +
      num(x) +
      ' ' +
      num(841.92 - y) +
      ' Td (' +
      literal(s) +
      ') Tj ET\n';
  }
  function link(url, x, y, w, h) {
    links.push(
      add(
        '<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [' +
          [x, num(841.92 - y - h), x + w, num(841.92 - y)].join(' ') +
          '] /A << /S /URI /URI (' +
          literal(url) +
          ') >> >>',
      ),
    );
  }
  function endPage() {
    const stream = add('<< /Length ' + drawing.length + ' >>\nstream\n' + drawing + 'endstream');
    pages.push(
      add(
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 594.96 841.92] /Resources << /Font << /R ' +
          regular +
          ' 0 R /B ' +
          bold +
          ' 0 R >> >> /Contents ' +
          stream +
          ' 0 R /Annots [' +
          links.map((i) => i + ' 0 R').join(' ') +
          '] >>',
      ),
    );
    drawing = '';
    links = [];
  }
  const ink = '111827',
    grey = '374151';
  function heading(title, y) {
    box(57, y, 3, 16.5, '3b82f6');
    text(title, 69, y + 12, 10.5, grey, true, 0.75);
  }
  // Chromium aligns CSS pixel edges on a 96 dpi grid. Accumulate the fractional
  // line height before snapping so long tables do not drift.
  const snap = (v) => Math.round(v / 0.75) * 0.75;
  function table(title, rows, y, devices = false) {
    function start() {
      heading(title, y);
      box(57, y + 28.5, 482.25, devices ? 32.25 : 33, ink);
      text(devices ? 'DEVICE TYPE' : 'PAGE PATH', 69, y + 47.25, 9, 'ffffff', true, 0.375);
      const unit = devices ? ' ACTIVE USERS' : ' VIEWS';
      text('GA4' + unit, 396.75, y + 47.25, 9, 'ffffff', true, 0.375, true);
      text('CLARITY SESSIONS', 527.25, y + 47.25, 9, 'ffffff', true, 0.375, true);
      y += devices ? 60.75 : 61.125;
    }
    start();
    rows.forEach((r, i) => {
      const label = encodeURI(String(devices ? r.device : r.path)).replace(/%25([0-9a-f]{2})/gi, '%$1');
      const lines = [''];
      for (const ch of label) {
        if (width(lines[lines.length - 1] + ch, 10.5, false, 0) > 217) lines.push('');
        lines[lines.length - 1] += ch;
      }
      const h = 38.542 + 16.792 * (lines.length - 1);
      if (h > 650) throw new Error('Report path too long');
      if (y + h > 785) {
        endPage();
        y = 64.5;
        start();
      }
      if (i % 2) box(57, snap(y), 482.25, snap(y + h) - snap(y), 'f9fafb');
      box(57, snap(y + h) - 0.75, 482.25, 0.75, 'e5e7eb');
      lines.forEach((s, j) =>
        text(s, 69, snap(y + 22.56 + j * 16.792), 10.5, devices ? ink : '2563eb'),
      );
      if (!devices) link('https://pompeichurch.in' + label, 69, y, 217, h);
      text(
        formatReportNumber_(devices ? r.ga4Users : r.ga4Views),
        396.75,
        snap(y + h / 2 + 3.289),
        10.5,
        '1f2937',
        true,
        0,
        true,
      );
      text(
        formatReportNumber_(devices ? r.clarityUsers : r.clarityViews),
        527.25,
        snap(y + h / 2 + 3.289),
        10.5,
        '4b5563',
        true,
        0,
        true,
      );
      y += h;
    });
    if (!devices && y < 735) {
      text('GA4 includes repeat views. A dash means no matching Clarity figure was available.', 57, y + 26, 10, grey);
      text(model.snapshot ? 'Clarity source: Top pages, with URL parameters grouped.'
        : 'Clarity estimates sum rolling URL counts. One session can visit several URL variants.', 57, y + 43, 10, grey);
    }
    return y;
  }
  text('OLPC Performance Comparison', 57, 77.25, 18, ink, true, -0.375);
  text(model.month + '   /   RANKED BY GA4 VIEWS', 57, 99, 9.75, '6b7280', false, 0.75);
  text('GENERATED ' + model.generated, 57, 114.75, 9.75, '6b7280', false, 0.75);
  box(57, 132, 482.25, 2.25, ink);
  table('1. MOST VIEWED PAGES', model.high, 159.75);
  endPage();
  table('2. LEAST VIEWED PAGES WITH RECORDED VIEWS', model.low, 64.5);
  endPage();
  heading(model.snapshot ? '3. MONTHLY TOTALS' : '3. DAILY AVERAGES', 64.5);
  const cards = model.snapshot ? [model.monthlyUsers, model.monthlySessions] : [model.ga, model.clarity];
  cards.forEach((v, i) => {
    const x = 57 + i * 250.125;
    card(x, 93, 232.125, 95.25, 'f3f4f6');
    box(x, 93, 3, 95.25, i ? '10b981' : '3b82f6');
    text(formatReportNumber_(v), x + 21, 138, 24, ink, true);
    text(i ? 'CLARITY SESSIONS' : 'GA4 ACTIVE USERS', x + 21, 165.75, 9, '6b7280', true, 0.375);
  });
  let y = snap(table('4. DEVICE CATEGORY BREAKDOWN', model.devices, 225.75, true) + 38.125);
  if (y > 655) {
    endPage();
    y = 64.5;
  }
  heading('5. DATA STUDIO', y);
  card(57, y + 28.5, 482.25, 59.25, 'f3f4f6');
  box(57, y + 28.5, 3, 59.25, ink);
  text('View the live Data Studio dashboard tracking OLPC website growth.', 78, y + 61.5, 10.5, grey);
  card(399.75, y + 43.5, 121.5, 29.25, ink);
  text('VIEW LIVE REPORT', 414.75, y + 60.75, 9, 'ffffff', true, 0.375);
  link(
    'https://datastudio.google.com/reporting/e28c79e3-e0be-4ca1-998f-7baa83bb936b',
    399.75,
    y + 43.5,
    121.5,
    29.25,
  );
  text(model.snapshot ? 'Dashboard preview. A dash indicates unavailable data, not zero.' :
    'Clarity uses rolling collection windows. Counts can differ from calendar-day dashboard totals.',
    57, y + 120.75, 9, grey);
  if (model.snapshot && y < 515) {
    text('GA4 device counts are from the archived TEST report. Clarity device totals were not verified.', 57, y + 141, 9, grey);
    text('Clarity uses the December dashboard window in Dubai time. The GA4 property sets its own dates.', 57, y + 159, 9, grey);
  }
  endPage();
  objects[0] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[1] =
    '<< /Type /Pages /Count ' +
    pages.length +
    ' /Kids [' +
    pages.map((i) => i + ' 0 R').join(' ') +
    '] >>';
  let pdf = '%PDF-1.4\n',
    xref = 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n';
  objects.forEach((obj, i) => {
    xref += String(pdf.length).padStart(10, '0') + ' 00000 n \n';
    pdf += i + 1 + ' 0 obj\n' + obj + '\nendobj\n';
  });
  return (
    pdf +
    xref +
    'trailer\n<< /Root 1 0 R /Size ' +
    (objects.length + 1) +
    ' >>\nstartxref\n' +
    pdf.length +
    '\n%%EOF\n'
  );
}
