import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ctx = vm.createContext({ Date });
for (const f of ['20_ClarityApi', '30_Ga4Api', '40_SheetsIo', '50_Report', '55_ReportPdf', '70_Utils'])
  vm.runInContext(readFileSync(new URL('../apps-script/' + f + '.gs', import.meta.url), 'utf8'), ctx);
const tabs = {
  TRAFFIC: 'Traffic',
  DEVICES: 'Devices',
  TRAFFIC_ARCHIVE: 'TA',
  DEVICES_ARCHIVE: 'DA',
  DAILY: 'Daily',
};
const pages = Array.from({ length: 20 }, (_, i) => ({ path: '/page-' + i + '/', views: 20 - i }));
const rows = {
  TA: pages.map((p) => [new Date('2026-12-03'), 'https://pompeichurch.in' + p.path, 5]),
  DA: [
    ['2026-12-01', 'PC', 12],
    ['2026-11-30', 'Mobile', 900],
  ],
  Daily: [['2026-11-30', 35]],
};
const days = Array.from({length:31},(_,i)=>'2026-12-'+String(i+1).padStart(2,'0'));
rows.Daily.push(...days.map(day=>[day,45]));
rows.DA.push(...days.slice(1).map(day=>[day,'Mobile',1]));
rows.TA.push(...days.filter((_,i)=>i%3===2||i===30).map(day=>[day,'/page-1/',1]));
rows.TA.push(['2026-12-03', '/page-0/?p=3', 4]);
Object.assign(ctx, {
  CONFIG: {
    SHEETS: { TABS: tabs },
    REPORT: { FILE_NAME_PATTERN: 'OLPC {MONTH_SHORT} {YEAR} Performance Report' },
    MODE: { TEST_MODE: false, DRY_RUN: true },
  },
  AlertableError_: Error,
  istFormatDate_: (d) => d.toISOString().slice(0, 10),
  openSpreadsheet_: () => ({
    getSheetByName: (n) =>
      rows[n] && {
        getLastRow: () => rows[n].length + 1,
        getRange: () => ({ getValues: () => rows[n] }),
      },
  }),
  getReportFolder_: () => ({ getFilesByName: () => ({ hasNext: () => false }) }),
});
const input = {
  period: { year: 2026, month: '12', monthName: 'December', daysInMonth: 31 },
  summaryRows: [['DeviceName', 'Sessions'], ['Avg Active Users/Day'], ['', 45], ['#VALUE!']],
  pages,
  activeUsers: 20,
  deviceBreakdown: [{ device: 'Desktop', users: 5 }],
};
const m = ctx.reportModel_(input);
assert.equal(m.high[0].clarityViews, 9);
assert.equal(m.low.length, 10);
assert.equal(m.clarity, 45);
assert.equal(m.devices[0].clarityUsers, 12);
const pdf = ctx.renderReportPdf_(m);
assert.equal(pdf.match(/\/Type \/Page /g).length, 3);
assert.equal(pdf.match(/\/Subtype \/Link/g).length, 21);
assert.equal(pdf.indexOf('xref'), Number(pdf.match(/startxref\n(\d+)/)[1]));
rows.Devices = [['2026-12-02', 'Desktop', 4]];
assert.throws(() => ctx.reportModel_(input), /Missing Clarity coverage/);
rows.Devices.push(...days.filter(d=>!d.endsWith('02')).map(day=>[day,'Mobile',2]));
assert.equal(ctx.reportModel_(input).devices[0].clarityUsers, 4);
assert.equal(ctx.reportFileName_(input.period), 'OLPC Dec 2026 Performance Report');
rows.TA.push(rows.TA[0]);
assert.throws(() => ctx.reportModel_(input), /Duplicate Clarity row/);
rows.TA.pop();
rows.TA.push(['2026-12-04','/events/',2]);
assert.throws(() => ctx.reportModel_(input), /Unexpected Clarity window/);
delete rows.TA;
assert.throws(() => ctx.buildAndSendMonthlyReport_(input), /Missing Clarity/);
console.log(
  'Passed archive fallback, period filters, totals, live precedence, PDF structure and incomplete-data guard',
);

const stamp = new Date('2027-01-09T13:05:00Z');
const sheet = {
  getLastRow: () => 3,
  getParent: () => ({ getSpreadsheetTimeZone: () => 'Asia/Kolkata' }),
  getRange: () => ({ getValues: () => [[stamp, 'first'], ['2027-01-09', 'second']] }),
};
ctx.CONFIG.SHEETS.DAILY_DATE_FORMAT = 'yyyy-MM-dd';
ctx.CONFIG.SHEETS.TRAFFIC_DATE_FORMAT = 'yyyy-MM-dd HH:mm:ss';
ctx.Utilities = {
  formatDate(date, zone, pattern) {
    assert.equal(date, stamp);
    assert.equal(zone, 'Asia/Kolkata');
    return pattern === 'yyyy-MM-dd' ? '2027-01-09' : '2027-01-09 18:35:00';
  },
};
assert.deepEqual([...ctx.collectDeviceKeys_(sheet, '2027-01-09')], [
  'first\u00012027-01-09', 'second\u00012027-01-09',
]);
assert(ctx.collectTrafficKeys_(sheet).has('first\u00012027-01-09 18:35:00'));
assert.equal(ctx.collectDeviceKeys_(sheet, '2027-01-10').size, 0);
console.log('Passed date-cell and text duplicate checks');

ctx.CONFIG.CLARITY = { SESSION_KEYS: ['totalSessionCount'] };
ctx.clarityFetch_ = () => [{metricName:'Traffic',information:[
  {Url:'https://pompeichurch.in/events/',totalSessionCount:'7'},
  {Url:'https://www.pompeichurch.in/events/?p=2#test',totalSessionCount:'3'},
  {Url:'https://other.example/events/',totalSessionCount:'40'},
  {Url:'https://pompeichurch.in/kok/events/',totalSessionCount:'6'},
]}];
assert.deepEqual(JSON.parse(JSON.stringify(ctx.clarityFetchPages_(3))),[
  {url:'https://pompeichurch.in/events/',sessions:10},
  {url:'https://pompeichurch.in/kok/events/',sessions:6}
]);
ctx.clarityFetch_=()=>[{metricName:'Device',information:[{name:'PC',sessionsCount:'23'}]}];
assert.equal(ctx.clarityFetchDevices_(1)[0].sessions,23);
ctx.clarityFetch_=()=>[{metricName:'Traffic',information:Array(1000).fill({})}];
assert.throws(()=>ctx.clarityFetchPages_(3),/1,000/);
assert.throws(()=>ctx.claritySessions_({}),/missing/);
ctx.istFormatDate_=(d,fmt)=>fmt==='d'?String(d.getUTCDate()):d.toISOString().slice(0,10);
for (const len of [28,29,30,31]){
 const month=len<=29?1:len===30?3:11;
 const year=len===29?2028:2026;
 const covered=[];
 for(let day=1;day<=len;day++){
   const n=ctx.clarityPullDays_(new Date(Date.UTC(year,month,day+1)));
   for(let j=0;j<n;j++)covered.push(day-n+1+j);
 }
 assert.deepEqual(covered,Array.from({length:len},(_,i)=>i+1));
}
ctx.CONFIG.GA4={PROPERTY_ID:'test',MAX_PAGE_ROWS:200};
ctx.AnalyticsData={Properties:{runReport(q){
 if(q.dimensions[0].name==='date')return {rows:[3,5,7].map(v=>({metricValues:[{value:String(v)}]}))};
 return {rowCount:222,rows:Array.from({length:Math.min(222-Number(q.offset),q.limit)},(_,i)=>({
   dimensionValues:[{value:'/p/'+(Number(q.offset)+i)}],metricValues:[{value:'1'}]
 }))};
}}};
assert.equal(ctx.ga4FetchPageViews_({}).length,222);
assert.equal(ctx.ga4DailyAverage_({},3),5);
console.log('Passed URL aggregation, API limits, month boundaries, GA4 pagination and daily users');
