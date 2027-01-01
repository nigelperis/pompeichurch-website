# OLPC Analytics Automation — Maintenance Guide (for the Website Committee)

Written for non-developers. If you can use Google Sheets and Gmail, you can
run this system. Nothing here needs a server, a VPS, or n8n.

---

## What the system does (one page)

Every day, automatically:

1. **~midnight IST** — downloads yesterday's Microsoft Clarity numbers
   (sessions + distinct users per day, and a device breakdown) into the
   Google Sheet, and (on pull days) the per-page view counts into the
   Traffic tab.
2. **1st of each month, ~8 AM IST** — fetches last month's Google Analytics
   (GA4) numbers, reads the Summary tab's formulas, builds a PDF report,
   saves it in Google Drive and emails it to the team.
3. **1st of each quarter, ~9 AM IST** — moves the quarter's Traffic and
   DailyDeviceBreakdown rows to archive tabs and clears the live tabs
   (DailyData — the Looker Studio history — is never touched).

If anything fails, it emails an alert automatically.

## Where things live

| Thing | Where |
|---|---|
| The program | <https://script.google.com> → **OLPC Analytics Automation** (only when signed in as the church account) |
| The data | The same Google Sheets spreadsheet as before (tabs: DailyData, DailyDeviceBreakdown, Traffic, Summary + new archive/log tabs) |
| The PDF archive | The same Drive folder as before |
| The dashboard | Looker Studio — unchanged |
| The settings | In the script project: file `00_Config.gs` (recipients, IDs, switches) |
| The Clarity key | Script project → Project Settings → Script Properties → `CLARITY_API_TOKEN` |
| Run history | Script project → **Executions**, and the **ExecutionLog** sheet tab |

## Monthly health check (5 minutes, recommended after each monthly report)

1. Open the Drive folder → confirm the new PDF exists and opens.
2. Script project → **Executions** → confirm the month's runs are green.
3. Open the spreadsheet → ExecutionLog tab → no red ERROR rows recently.
4. Run `checkStatus()` in the editor (safe) → all lines say DONE.

## Common situations

### "I got an alert email / Executions shows red"
1. Read the error line in the email or Executions page.
2. Most common: Clarity token expired/revoked → the alert email says exactly
   what to do (rotate at Clarity → Settings → Data Export, then update the
   Script Property — 30 seconds).
3. Sheet renamed or moved? IDs in `00_Config.gs` may need updating.
4. If a single day failed: Clarity only serves the **last 3 days** of data —
   fix the issue and ask the technical volunteer to re-run within 3 days, or
   the day is lost (this was equally true under n8n).

### "We need to add/remove a report recipient"
`00_Config.gs` → `REPORT.RECIPIENTS` (comma-separated list in brackets) →
Save. No other change needed.

### "The report went out but we need to re-send it (e.g. correction)"
In the script editor run, in order: `resetMonthFlags()`, then
`monthlyReportJob()`. Delete the old PDF from Drive first if it must be
replaced (the script will not overwrite an existing PDF — by design).

### "Google sent me a 'Summary of failures for Apps Script' email"
That is Google's automatic safety net (in addition to our own alerts).
Open the linked execution, read the error, treat like any alert above.
It means a scheduled run threw an exception — check Executions.

### "Someone with Clarity access left the team"
Rotate the token (Microsoft's documented recommendation): Clarity →
Settings → Data Export → Generate new API token → update the Script Property
`CLARITY_API_TOKEN`. The old token stops working immediately.

### "We want to pause everything" (e.g. during a website rebuild)
Run `removeAllTriggers()`. To resume: `setupTriggers()`. Data and history
stay safe; you just stop collecting.

## Quarterly cleanup — what it does now

Exactly what n8n did (clears Traffic + DailyDeviceBreakdown at quarter start)
**plus** a safety improvement: before clearing, it copies every row to
`Traffic_archive` / `DailyDeviceBreakdown_archive` tabs. Nothing is ever
lost anymore; the Summary formulas only reference the live tabs, so nothing
changes in the reports. If the committee ever prefers to stop clearing
entirely: `00_Config.gs` → `CLEANUP.ENABLED = false`.

## Yearly / rare tasks

| When | Task |
|---|---|
| Yearly | Glance at quota headroom (see "Free quotas" below) — if the site grows 50×, revisit |
| If Clarity changes its API | The technical volunteer updates `20_ClarityApi.gs`; alert emails will surface this as repeated Clarity failures |
| If GA4 property ID changes | Update `GA4.PROPERTY_ID` |
| When the person who set it up changes | The new person signs in as the church account, opens the script, runs `setupTriggers()` from their session if triggers were removed; keep an access doc with the church records |
| Every code change | Save a version first (Project Settings → Versions → Archive new version) |

## Free quotas (verified Jan 2026 — nothing to pay)

| Service | Limit | We use |
|---|---|---|
| Clarity API | 10 requests/day (hard) | ~2–3/day (self-capped at 8) |
| Apps Script triggers | 90 min/day total runtime | ~2–5 min/day |
| Apps Script emails | 100 recipients/day (free Gmail) | ~3–6 |
| GA4 API | 200,000 tokens/day | ~3 calls/month |
| Google Sheets | 10M cells | ~2k rows/month |

**Monthly cost: $0.** (The VPS line item goes away after decommission.)

## When something needs a developer

The system is ~1,200 lines of plain Apps Script in 10 files. Any volunteer
comfortable with JavaScript can maintain it; everything else is configuration.
The three documents accompanying this guide (migration plan, setup guide,
testing/rollback) contain the full operational knowledge. Keep them with the
church's records.

## Quick reference — the 4 switches (00_Config.gs)

| Switch | Meaning |
|---|---|
| `TEST_MODE` | `true` = write to the test spreadsheet copy + test recipients only |
| `DRY_RUN` | `true` = build & archive the monthly PDF but never email |
| `CLEANUP.ENABLED` | `false` = stop the quarterly clear (tabs just grow) |
| `PULL3.ENABLED` | `false` = stop the 3-day Traffic pull |

## Document history

- v1.0 — 1 Jan 2027 — initial maintenance documentation (n8n → Apps Script migration package)
