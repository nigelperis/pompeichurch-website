# OLPC Analytics Automation — n8n → Google Apps Script Migration Plan

**Status:** Draft for review — v1.0
**Date:** 1 January 2027
**Prepared from:** *OLPC n8n Documentation* (27 pp.) and *OLPC Data Studio Documentation* (13 pp.), plus verified platform documentation (Microsoft Clarity Data Export API, Google Apps Script quotas, GA4 Data API v1).

---

## 1. Executive summary

The church's analytics reporting currently runs on **self-hosted n8n on a VPS** (n8n.pompeichurch.in) using four workflows: a monthly orchestrator, GA4 collection, Clarity collection (daily + 3-day), and error monitoring. Everything it touches is already Google: Google Sheets, GA4, Gmail, Google Drive and Looker Studio.

**Recommendation:** replace all four n8n workflows with **one standalone Google Apps Script project** running on a church-controlled Google account. Apps Script has first-class, built-in access to every Google service the system uses, needs no server, no OAuth client, no webhooks, and costs **$0/month** — allowing the VPS to be decommissioned entirely.

The complete implementation, setup guide, testing/rollback strategy, quota assessment and maintenance documentation are included in this package. **Before go-live, ~12 documentation gaps must be verified against the n8n workflow JSON exports** (Section 3). The code ships with every unverified value marked `TODO_VERIFY` so nothing unverified is silently assumed.

---

## 2. Current system, as documented

### 2.1 Workflows and schedules (from the n8n PDF)

| Workflow | Schedule (docs) | What it does |
|---|---|---|
| **Monthly Orchestrator** | 1st of month, 8:00 AM IST (02:30 UTC) | Calls GA4 workflow; reads formula-computed rows from the **Summary** sheet; combines everything into HTML; converts to PDF ("PDFMunk"); emails PDF to the team; in parallel uploads the PDF to Google Drive. |
| **Quarterly cleanup** (branch of orchestrator) | 1st of quarter, 8:30 AM IST (03:00 UTC) | Clears **Traffic** and **DailyDeviceBreakdown** sheets only; Summary resets "dynamically" (it is formula-driven); **DailyData is never cleared** — it is the Looker Studio database. |
| **GA4 Data Collection** | Called by orchestrator | Pulls previous-month reports: page views per page path ("Page path and screen class" dimension), monthly active users (Month dimension), device category breakdown. Code node removes home pages and sorts descending. "Edit Fields" computes the average users for the month. A Merge node waits for all data. |
| **Clarity Data Collection — daily** | Daily 12:00 AM IST (18:30 UTC) | Clarity Export API, `numOfDays=1`. Filters out home pages. Appends to **DailyData** (Date, TotalSessionCount = "Active users", DistinctUserCount = "Total users") and **DailyDeviceBreakdown** (Date, DeviceName, SessionCount). |
| **Clarity Data Collection — 3-day** | Every 3 days, 12:05 AM IST (18:35 UTC) | Clarity Export API, `numOfDays=3`, `dimension1=URL`. Filters home pages **and localhost**. Appends to **Traffic** (Date of Pull in UTC, Url, SessionCount). A branch on the 28th–31st adjusts `numOfDays` ("1 for months with 31 days and 2 for leap years" — see A-4). |
| **Error Monitoring** | Fallback for all workflows | Any node failure emails the team with when/which/why. |

### 2.2 Data stores

| Store | Contents | Consumers |
|---|---|---|
| Google Sheets — `DailyData` | Date, TotalSessionCount, DistinctUserCount (daily, since 1 Sep 2025) | Looker Studio (Sheets connector); the permanent history — **never cleared** |
| Google Sheets — `DailyDeviceBreakdown` | Date, DeviceName, SessionCount | Summary formulas; cleared quarterly |
| Google Sheets — `Traffic` | Date of Pull (UTC), Url, SessionCount | Summary formulas; cleared quarterly |
| Google Sheets — `Summary` | Formula-computed aggregates | Monthly report PDF |
| Google Drive | Archived monthly PDFs | Team |
| Looker Studio | Blends GA4 connector (Date × Total/Active users) with the Sheets connector (DailyData), full outer join on Date | Website growth graph from 1 Sep 2025 |
| GA4 | Native Looker Studio connector + Data API calls | Unaffected by migration |

Clarity data only exists from **1 Sep 2025** because Clarity retains ~1 year of dashboard data — which is exactly why `DailyData` is collected daily and must never be lost.

### 2.3 Credentials and infrastructure today

- Google OAuth client + consent screen in a Cloud Console project (Analytics, Sheets, Drive, Gmail APIs), published to Production, with the n8n redirect URI. Used only so n8n could call Google APIs.
- Clarity API token (Bearer) stored in n8n.
- A paid VPS running n8n (the only hard recurring cost in this system).

**Key insight:** Apps Script authenticates to Google services natively as the account that owns the script. The OAuth client, consent screen, redirect URI and token-expiry management disappear entirely. Only the Clarity token remains, stored in Script Properties.

---

## 3. Documentation gaps — what must be verified before go-live

These cannot be derived from the PDFs. Each is marked `TODO_VERIFY` in the code. The **n8n workflow JSON exports** (n8n → open workflow → ⋮ menu → *Download*) resolve most of them in one step; the rest come from the production spreadsheet and GA4 property settings.

| ID | Gap | Why it matters | How to verify |
|---|---|---|---|
| G-1 | **n8n workflow JSONs not provided** — exact node parameters, filters, expressions | Everything below | Attach all 4 JSON exports |
| G-2 | Exact GA4 API names: metric "Views" (likely `screenPageViews`), dimension "Page path and screen class" (likely `unifiedPagePathScreenClass`), "Month" (`month`), limit/row counts | Wrong API name = wrong or empty report | JSON: GA4 node bodies |
| G-3 | **Exact home-page / localhost filter rules** (is it exactly `/`? with/without query strings? full URL vs path?) | Different filter = different top/underperforming pages | JSON: Code/Filter nodes |
| G-4 | **Average users formula** — the docs say "computes the average users for the month" without the formula (likely total active users ÷ days in month) | Wrong formula changes a headline metric silently | JSON: Edit Fields node |
| G-5 | **Summary sheet formulas and location** — same spreadsheet or separate? Which tabs do the formulas reference? Exact range read by the orchestrator | The monthly PDF's Clarity section depends on it; cleanup ordering depends on it | Open the sheet; or JSON |
| G-6 | **Month-end `numOfDays` logic** as described is not coherent (see A-4) | 3-day coverage gaps/duplicates at month boundaries | JSON: the 28th–31st branch |
| G-7 | **Clarity field name**: Microsoft's own sample response shows `distantUserCount` (sic — Microsoft's apparent typo of "distinct"); the n8n doc says `DistinctUserCount` | Parser must accept the real key or Total users breaks | JSON: Clarity node + a raw response |
| G-8 | Which Clarity `metricName` block carries per-URL session counts, and the exact daily call structure (1 or 2 HTTP calls; is the device breakdown a separate call?) | Affects parsing and daily request budget | JSON + raw response |
| G-9 | **Email recipients list, subject line, sender name**; Drive folder ID and PDF naming convention | Can't email or archive correctly | JSON: email/Drive nodes; Drive folder URL |
| G-10 | **GA4 property ID** and its **timezone setting** (date ranges are interpreted in the property timezone) | Wrong property = empty report; timezone mismatch shifts month boundaries | GA4 Admin → Property settings |
| G-11 | **Exact spreadsheet ID(s), tab names, header texts and date formats** as written by n8n (e.g. is DailyData `Date` a string `yyyy-MM-dd`, a Date object, or `dd/MM/yyyy`?) | Looker Studio continuity + duplicate guards match on these values | Open the sheet; compatibility check script included |
| G-12 | **PDF generation method** — "the inbuilt PDFMunk module in n8n" does not exist as an n8n built-in; it is presumably a community node or external service. Exact HTML/template unknown | The replacement (Google Doc → PDF export) will not look pixel-identical; committee should approve the new layout | JSON: PDF node; sample existing PDF |

---

## 4. Metric inaccuracies and ambiguities found (preserved, not silently changed)

Per requirement 7, these are identified and preserved as-is unless you approve a change:

- **A-1 — "TotalSessionCount = Active users" is a mislabel.** Clarity's `totalSessionCount` counts *sessions*, not users. GA4 "active users" is a different definition. The church knowingly maps Clarity sessions onto "Active users" (the docs state the mapping explicitly), so the migration keeps it — but the Looker Studio chart and PDF are comparing sessions (Clarity) with users (GA4), an apples-to-oranges comparison. **Decision: keep. Suggested future improvement: relabel the chart legend "Sessions (Clarity)".**
- **A-2 — "DistinctUserCount" vs Microsoft's `distantUserCount`.** Microsoft's documented sample response spells it `distantUserCount`. The parser accepts both keys. (Verified against Microsoft's official sample.)
- **A-3 — Summing daily user counts double-counts returning visitors.** The docs' own Section 6 acknowledges this: the Clarity dashboard deduplicates users over a range, summing daily API values does not. Monthly "Total users" from the sheet will therefore exceed the dashboard's monthly figure. **Known and accepted in the current system; unchanged.**
- **A-4 — The month-end `numOfDays` description is incorrect as written.** "Setting it to 1 for months with 31 days and 2 for leap years" cannot be right as stated (numOfDays max is 3; the rule doesn't cover 30-day months). The real logic is in the JSON (G-6). The replacement design (Section 5.3) is deterministic and provably covers every day of every month, with bounded overlap.
- **A-5 — Traffic rows are 72-hour windows, not calendar-aligned.** Each 3-day pull is attributed to its pull timestamp; windows overlap slightly at month boundaries by nature of Clarity's relative-window API. n8n had the same property. **Unchanged; documented.**
- **A-6 — API-vs-dashboard variance.** Timezone cut-offs (Clarity processes UTC; dashboard shows local machine time), user-ID drift across sessions, and processing delays mean API-derived numbers will differ from the Clarity dashboard. The docs already set this expectation. **Unchanged.**
- **A-7 — GA4 data on the 1st may be slightly provisional.** The report runs ~8 AM IST on the 1st; GA4 can still be finalizing the previous month's last day. Inherent to the current schedule; **unchanged** (a future option is moving the report to the 2nd).

---

## 5. Recommended architecture

### 5.1 Why a single Apps Script project

| Criterion | n8n on VPS (today) | Apps Script (proposed) |
|---|---|---|
| Recurring cost | VPS hosting | **$0** |
| Servers to patch/monitor | 1 VPS + n8n | None |
| Google auth | Custom OAuth client, consent screen, token refresh | Native — the script runs as the Google account |
| Clarity auth | Token in n8n credentials | Token in Script Properties |
| Scheduling | n8n cron | Built-in time-driven triggers |
| Error alerts | Custom error workflow | try/catch → alert email **plus** Google's automatic trigger-failure emails to the owner |
| Execution history | n8n execution log | Apps Script Executions page + a dedicated `ExecutionLog` sheet tab |
| Code changes | Node graph on the VPS | Versioned files, paste-in updates, built-in version snapshots |
| Vendor risk | n8n upgrade/server drift | Google-managed runtime |

No other platform (Cloud Functions, Zapier, Make, cron on the VPS) is needed or cheaper-with-equal-reliability. Apps Script is the simplest reliable option because every consumer and producer in this pipeline is already Google.

### 5.2 Components

```
Google Apps Script project "OLPC Analytics Automation" (time zone: Asia/Kolkata)
├── 00_Config.gs          All settings + TODO_VERIFY placeholders in one place
├── 10_Jobs.gs             4 jobs: daily Clarity, 3-day Clarity, monthly report, quarterly cleanup
├── 15_Triggers.gs         setupTriggers()/removeAllTriggers() (4 time-driven triggers)
├── 20_ClarityApi.gs       Clarity Export API client: auth, daily budget, retries, parsing
├── 30_Ga4Api.gs           GA4 Data API v1 (AnalyticsData advanced service): pages/users/devices
├── 40_SheetsIo.gs         Append-with-duplicate-guard, archive-then-clear, header checks
├── 50_Report.gs           Google Doc report → Drive PDF export → Gmail with attachment → archive
├── 60_LogAlert.gs         ExecutionLog sheet, alert emails, LockService, idempotency flags
├── 70_Utils.gs            IST date math, retry helper, case-insensitive field lookup
├── 90_Diagnostics.gs      Manual test functions: connectivity, sheet compatibility, config report
└── appsscript.json        Manifest: time zone, AnalyticsData advanced service, OAuth scopes
```

Data flow (unchanged from today):

```
Clarity API ─(daily)→  DailyData ──────────────→ Looker Studio (Sheets connector)
Clarity API ─(daily)→  DailyDeviceBreakdown ──→ Summary (formulas) ─→ monthly PDF
Clarity API ─(3-day)→  Traffic ───────────────→ Summary (formulas)   ─→ Gmail + Drive
GA4 Data API ─(monthly)→ report sections ─────→ monthly PDF
GA4 (native Looker Studio connector) ─────────→ Looker Studio (untouched)
```

### 5.3 Schedules (old → new)

| Job | n8n | Apps Script trigger | Notes |
|---|---|---|---|
| Daily Clarity pull | 12:00 AM IST | daily, `atHour(0)` → fires once within 00:00–01:00 IST | Google randomizes the minute within the hour (a documented Apps Script behavior). The Clarity window is relative to call time, so data is equivalent within ~1 hour's drift. |
| 3-day Clarity pull | every 3 days, 12:05 AM IST | daily at hour 0; the job itself decides pull days | Pull-day rule: IST day 1, 4, 7, … (i.e. `(day−1) % 3 == 0`) **plus the last day of every month** (incl. 28 Feb / 29 Feb leap). `numOfDays=3` always. This covers every calendar day with overlap ≤ ~1 day at boundaries, replacing the undocumented/incorrect 28th–31st branch. |
| Monthly report | 1st, 8:00 AM IST | 1st of month, `atHour(8)` | Same hour as n8n. |
| Quarterly cleanup | 1st of quarter, 8:30 AM IST | 1st of month, `atHour(9)` | Runs a full hour after the report window, preserving n8n's deliberate ordering — the report must read the Summary sheet **before** Traffic/DailyDeviceBreakdown are cleared. |

### 5.4 Timezone model

- Script time zone is **Asia/Kolkata** (manifest). All schedules behave as IST, like n8n.
- `DailyData` rows are dated to the **previous IST calendar day** (the docs: "data of the previous day").
- `Traffic` rows keep a **UTC** pull timestamp, exactly as documented ("Date of Pull in UTC at 6:35PM").
- GA4 date ranges are interpreted in the **GA4 property's time zone** — must be verified as Asia/Kolkata (G-10).
- The Clarity API returns data for UTC-relative windows; drift is inherent and documented (A-6).

### 5.5 Reliability engineering

- **Duplicate protection (data):** every append first checks the destination tab for today's key (date column); a Script Property flag (`daily:<date>`, `threeday:<stamp>`) is a second guard. Re-firing a trigger or double-clicking Run writes nothing twice.
- **Duplicate protection (email):** the report job checks a `report:<month>` flag **and** whether the PDF already exists in the Drive folder before sending.
- **Concurrency:** `LockService` script lock around every job — manual runs and triggers can't interleave.
- **Retries:** Clarity retries 5xx up to 3 attempts with backoff; **never** retries 429 (daily limit) or 401/403 (bad token — those alert instead). GA4 calls retry with backoff per Google's guidance.
- **Clarity API budget:** Microsoft caps **10 requests/project/day** (verified). The script counts its own calls in Script Properties and hard-stops at 8/day (configurable), alerting before Microsoft would start returning 429. Worst-case day: 2 daily calls + 1 three-day call + retries ≈ 6–7.
- **Missing data:** zero rows → job logs a WARNING and alerts instead of silently writing zeros (a safety improvement over blind appends; flagged as a deliberate deviation).
- **Error alerts:** every job is wrapped in try/catch → one alert email per failure, deduplicated per hour, to the configured alert recipients. On top of that, Apps Script automatically emails the script owner a failure summary if a trigger run throws (verified Google behavior) — a built-in replacement for the n8n Error Monitoring workflow.
- **Execution log:** every run appends a row to an `ExecutionLog` tab (timestamp IST, mode, job, status, details) and to the Apps Script Executions dashboard. The log self-trims to ~2,000 rows.
- **Email quota guard:** before sending, checks `MailApp.getRemainingDailyQuota()`; aborts with an alert rather than half-sending.

### 5.6 Security

- The Clarity token lives in **Script Properties** (server-side, never in code, never logged, never in the workspace files). Rotating it is a 30-second operation documented in the maintenance guide (and Microsoft recommends rotating it when anyone with project access leaves).
- All Google access is via the church-controlled account's own authorization — no client IDs, no secrets, nothing exposed.
- The Looker Studio connector keeps its own existing authorization; unchanged.

### 5.7 Quarterly cleanup — evaluation (requirement 5)

The n8n workflow clears **Traffic** and **DailyDeviceBreakdown** each quarter and never touches **DailyData** (the Looker Studio history — intact either way).

**Evaluation:** deleting the cleared rows is the only destructive step in the whole system. Row volume is tiny (~500–2,000 rows/quarter), so retention costs nothing, but the live tabs would slowly grow.

**Recommendation (implemented, configurable):** **archive-then-clear.** Before clearing, the job appends all rows to `Traffic_archive` / `DailyDeviceBreakdown_archive` tabs (created automatically, same headers). This preserves the quarterly tidy-up exactly as before, retains dated records forever, and keeps the Summary formulas working (they only reference the live tabs). If the committee prefers zero deletion entirely, set `CONFIG.CLEANUP.ENABLED = false` and the tabs simply grow — both options are one config flag away.

---

## 6. Requirements traceability

| # | Requirement | Where addressed |
|---|---|---|
| 1 | Preserve all GA4/Clarity metrics, filters, calculations, monthly logic | §2.3, §4, `30_Ga4Api.gs`, `20_ClarityApi.gs`; every deviation flagged (A-1…A-7), nothing silently changed |
| 2 | Daily + 3-day collection, month-end handling, API limits | §5.3 pull-day rule; daily budget guard in `20_ClarityApi.gs` |
| 3 | Keep existing Sheets + Looker Studio + history since Sep 2025 | Append-only writes to the same tabs/columns; `DailyData` never cleared; §8 compatibility checks |
| 4 | Auto PDF + email + Drive archive | `50_Report.gs` (Google Doc → Drive PDF export → Gmail attachment → folder archive), duplicate-send guards |
| 5 | Quarterly cleanup without losing records | §5.7 archive-then-clear (configurable) |
| 6 | Error alerts, logs, retries, duplicate protection | §5.5, `60_LogAlert.gs` |
| 7 | UTC/IST, month boundaries, delayed data, inaccurate assumptions surfaced | §5.4, §4 |
| 8 | Secure credentials, church account, no exposed keys | §5.6 |
| 9 | Free quotas only, no new platforms | §7 |
| 10 | Test sheets/recipients, comparison vs n8n before disabling, no live changes without approval | `TEST_MODE` + `DRY_RUN` flags; `reports/olpc-testing-and-rollback.md` |

---

## 7. Free-tier quota assessment (all limits verified, Jan 2026 documentation)

### 7.1 Microsoft Clarity Export API

| Item | Limit | Our usage |
|---|---|---|
| Requests per project per day | **10 (hard cap)** | 2/day (daily: totals + device) + 1 per 3-day pull + occasional diagnostics; script self-caps at 8 and alerts |
| `numOfDays` | 1, 2 or 3 only | 1 and 3 |
| Dimensions per request | max 3 | ≤ 1 |
| Response rows | 1,000, no pagination | Church site URL count well under 1,000 (verify — if the site ever exceeds ~990 tracked URLs, rows will truncate silently; a WARNING is logged if a response looks truncated) |
| Cost | Free | — |

### 7.2 Google Apps Script

| Quota (per user/day) | Consumer Gmail | Google Workspace | Our usage |
|---|---|---|---|
| Trigger total runtime | 90 min | 6 hr | ~2–5 min/day |
| Script runtime per execution | 6 min | 6 min | seconds; monthly report ≈ 1–2 min |
| Email recipients | 100 | 1,500 | ~3–6 (report + alerts) |
| URL Fetch calls | 20,000 | 100,000 | ~2–4/day |
| Triggers per script | 20 | 20 | 4 |
| Properties storage | 500 KB | 500 KB | a few KB |

Headroom is 1–3 orders of magnitude on every line. **Consumer (free) Gmail accounts are sufficient; Workspace is not required.**

### 7.3 GA4 Data API v1 (standard property)

- Core token quotas: 200,000/day, 40,000/hour, 10 concurrent. We make ~3 requests once a month (each typically ≤ ~10 tokens) — **negligible**. The code sets `returnPropertyQuota: true` so any drift is visible in the ExecutionLog.
- Data retention: GA4 standard properties retain 2 months of event-level / 14 months aggregate data — irrelevant here because our *reports* are monthly and Looker Studio reads GA4 directly (its own connector), unchanged.

### 7.4 Everything else

- Google Sheets: 10M-cell ceiling; growth ~1–2k rows/month → years of headroom.
- Drive: PDFs ≈ 100–300 KB/month against 15 GB free.
- Gmail sending: within the Apps Script recipient quota above.
- Looker Studio: free tier, untouched.

**Total new recurring cost: $0. Removed: the VPS line item.**

---

## 8. Spreadsheet & Looker Studio compatibility checks

Run `verifySheetCompatibility()` from the script (a manual diagnostic — it only *reads*) after pasting in the config. It reports:

1. Every expected tab exists (`DailyData`, `DailyDeviceBreakdown`, `Traffic`, `Summary`).
2. Actual header row of each tab vs. the documented layout (any mismatch → adjust `CONFIG.SHEETS` before anything writes).
3. A sample of the last 5 rows of `DailyData` so you can confirm the date format actually written by n8n (string vs date, `yyyy-MM-dd` vs other) — then set `CONFIG.DATES.dailyRowFormat` to match. The duplicate guard matches on string keys, so the format must be identical to n8n's.
4. The Traffic "Date of Pull" format (docs say UTC; confirm the exact string).
5. That the `Summary` tab contains formulas (not static values) — confirming append-only writes keep it live.

Looker Studio continuity rules: the connector reads the **same spreadsheet ID and `DailyData` tab**; the script never deletes or rewrites existing rows, never touches `DailyData`, and the quarterly cleanup never touches it either — so the dashboard and its Sep-2025-onward history are structurally safe. Any risk would come only from renaming tabs or changing column formats, which the config pins down before go-live.

---

## 9. Migration plan

| Phase | Actions | Exit criteria |
|---|---|---|
| **0. Verify (now)** | Provide n8n JSONs; fill every `TODO_VERIFY` in `00_Config.gs` from them + the production sheets + GA4 Admin | Config report shows zero TODOs |
| **1. Build** | Create the Apps Script project (setup guide §A–C), store the Clarity token, run diagnostics (`testClarityConnection`, `testGa4Connection`, `verifySheetCompatibility`) | All diagnostics green against a **copy** of the production spreadsheet |
| **2. Parallel run (2–4 weeks, TEST mode)** | Enable the 4 triggers with `TEST_MODE = true`. The script writes to the **test spreadsheet** and emails **test recipients only**, while n8n keeps running on production. Compare daily (procedure in the testing guide). | Daily/3-day rows match n8n within tolerance for ≥ 2 weeks; no unexplained diffs |
| **3. Production dry run (1 monthly cycle)** | `TEST_MODE = false`, `DRY_RUN = true` on the 1st: a real PDF is generated and archived to Drive but **no email is sent**. Compare against n8n's PDF for the same month. | Committee approves PDF content/layout (note: layout will differ from PDFMunk — G-12) |
| **4. Go-live** | `DRY_RUN = false`. On the **1st of a month** (clean Clarity daily handover), deactivate the four n8n workflows (keep them installed and exported). | First live report arrives by email; daily rows continue without gaps |
| **5. Decommission** | After 2 clean months: stop n8n, snapshot the VPS, cancel it. Archive n8n JSONs in the church repo/Drive. | VPS charge gone; n8n.pompeichurch.in DNS entry removed |

Full operational detail: `reports/olpc-setup-guide.md`, `reports/olpc-testing-and-rollback.md`.

---

## 10. Risks & mitigations

| Risk | Likelihood | Mitigation |
|---|---|---|
| Trigger minute drift (Google randomizes within the hour) | Certain, small | Windows are relative; drift ≤ ~55 min on a 24/72-hour window is immaterial; documented (§5.3) |
| Clarity 429 (daily cap) | Low | Self-imposed 8/day cap + alerting; 429 is never retried |
| Clarity token revoked/invalid | Low | 401/403 → clear alert with the 30-second rotation steps |
| Committee can't maintain "code" | Medium | Everything configurable lives in one file; maintenance guide is written for non-developers; Apps Script version snapshots before every change |
| PDF layout differs from PDFMunk output | Certain | Deliberate: native Google Doc → PDF, no external service. Committee approves in Phase 3 |
| Both systems writing after go-live | Low | Cutover happens on a month boundary; n8n deactivated same day; rollback procedure includes a dedupe step |
| Summary formulas reference something unexpected | Medium | G-5 must be resolved in Phase 0; append-only writes cannot break AVERAGE/SUM ranges regardless |

---

## 11. What I need from you

1. **The four n8n workflow JSON exports** (resolves G-1…G-9, G-12) — n8n → open workflow → ⋮ → *Download*.
2. **Read access (or screenshots) of:** the production spreadsheet's tab list + header rows + a few recent `DailyData`/`Traffic` rows (G-11), and the `Summary` tab's formulas (G-5).
3. **GA4 property ID and its time zone setting** (G-10).
4. **Drive folder** where PDFs are archived, and the **recipient list** (G-9).
5. Confirmation of which Google account will own the automation (free consumer Gmail is sufficient — §7.2).

Until these arrive, the implementation is complete and runnable but guarded: every unverified value is a `TODO_VERIFY` placeholder that makes the script fail fast with a clear message rather than guess.
