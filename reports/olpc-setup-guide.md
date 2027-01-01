# OLPC Analytics Automation — Setup Guide (Google Account, APIs, Triggers)

**Audience:** the website committee's technical volunteer. No programming
knowledge needed beyond copy-paste. Time required: **60–90 minutes**.

This replaces the n8n OAuth client + consent screen + VPS setup described in
sections 7.1–7.3 of the old n8n documentation — most of that no longer exists
in the Apps Script world.

---

## A. Choose the Google account (5 min)

1. Use the **church-controlled Google account** that already owns the analytics
   spreadsheet, the Drive archive folder, and (ideally) the GA4 property —
   most likely the account that authorized n8n's Google nodes.
2. A **free consumer Gmail account works** — no Google Workspace needed
   (quota analysis in the migration plan §7.2).
3. Decide this *now*: installable triggers run **as the account that creates
   them** (a documented Google behavior). If the church treasurer's personal
   account creates the triggers and later leaves, the automation goes with
   them. Use the shared/church account for everything.

> ⚠️ One person should do steps B–F while signed in as that account; triggers
> created by a different account are invisible to others (documented Apps
> Script limitation, "a given account can't see triggers installed from a
> second account").

## B. Create the Apps Script project (10 min)

1. Sign in to the chosen account → <https://script.google.com> → **New project**.
2. Rename it: **OLPC Analytics Automation**.
3. Project Settings (⚙, left sidebar):
   - Confirm **Time zone: Kolkata** (matches the manifest; IST, like n8n).
   - Check **Show "appsscript.json" manifest file in editor**.
4. Editor (<>):
   - Replace `Code.gs` contents and add each `.gs` file from the church repo's
     `apps-script/` folder: `00_Config.gs`, `10_Jobs.gs`, `15_Triggers.gs`,
     `20_ClarityApi.gs`, `30_Ga4Api.gs`, `40_SheetsIo.gs`, `50_Report.gs`,
     `60_LogAlert.gs`, `70_Utils.gs`, `90_Diagnostics.gs`.
   - Replace the manifest with `apps-script/appsscript.json`.
   - Give each file the same name as on disk (the + next to Files → Script).

## C. Store the Clarity API token (5 min)

Never paste the token into any code file.

1. In Clarity (<https://clarity.microsoft.com>) as project admin:
   **Settings → Data Export → Generate new API token** (name: e.g. `apps-script-2027`).
   Copy the value — Clarity shows it once. (If the team rotates the old token
   used by n8n later, n8n's copy dies — **wait until after cutover** to delete
   the old one, or generate a new token for Apps Script and leave n8n's alone
   until decommission.)
2. Apps Script → **Project Settings → Script Properties → Add script property**:
   - Property: `CLARITY_API_TOKEN`
   - Value: *(the token)*

Script Properties are stored server-side by Google, visible only to script
editors, never printed in logs, and are not part of the code you share.

## D. Fill in the configuration (15 min)

Open `00_Config.gs` and fill every `TODO_VERIFY`:

| Setting | Where to find it |
|---|---|
| `SHEETS.PROD_SPREADSHEET_ID` | Production spreadsheet URL → the long string between `/d/` and `/edit` |
| `SHEETS.TEST_SPREADSHEET_ID` | **Make a copy first**: Drive → right-click the production spreadsheet → Make a copy → name it e.g. `OLPC Analytics (TEST)` |
| `GA4.PROPERTY_ID` | GA4 Admin → Property Settings → Property ID (numeric) |
| `GA4.EXPECTED_PROPERTY_TZ` | Same page — Time zone (should be Kolkata; if not, tell the committee: report windows will shift) |
| `REPORT.RECIPIENTS` / `TEST_RECIPIENTS` / `ALERT_RECIPIENTS` | The existing monthly-report mailing list; use personal test addresses for the test list |
| `REPORT.DRIVE_FOLDER_ID` | Open the Drive folder with the archived PDFs → URL's last part after `/folders/` |

Then run `generateConfigReport()` (▶ Run) — it must print
**"All TODO_VERIFY values are set ✅"** before you continue.

## E. Enable APIs & authorize (10 min)

> If the script uses a **default** Apps Script Cloud project (it does, unless
> you deliberately switched), the AnalyticsData advanced service auto-enables
> its API — nothing to do in Cloud Console. No OAuth client, no consent screen,
> no redirect URI (the entire old section 7 of the n8n doc disappears).

1. In the editor, confirm the **AnalyticsData** service is present: left
   sidebar → **Services (+)** → it should already be listed (from the manifest).
   If not: Add a service → **Google Analytics Data API** → identifier
   `AnalyticsData` → Add.
2. Run any function once (e.g. `generateConfigReport()`) → Google shows the
   authorization prompt → review permissions (Sheets, Drive, Gmail send,
   Docs, external requests, Analytics read) → Allow.
   - If you see "Google hasn't verified this app" — it's your own script,
     not an external app: Advanced → Go to OLPC Analytics Automation (unsafe).
3. **First run of `testGa4Connection` / `testClarityConnection`** (see F) proves
   both API paths work.

## F. Diagnostics — run in this order (15 min)

| Step | Function | Expected result |
|---|---|---|
| 1 | `generateConfigReport()` | All TODO_VERIFY resolved |
| 2 | `testClarityConnection()` | Logs `Clarity OK` + numbers > 0 |
| 3 | `testGa4Connection()` | Logs `GA4 OK` + sample rows + quota |
| 4 | `verifySheetCompatibility()` | Prints tabs/headers/rows — **compare to `CONFIG.SHEETS`**: if a header text or date format differs from what's printed, update `CONFIG.SHEETS.HEADERS` / `*_DATE_FORMAT` to match production exactly (this is what G-11 exists for) |
| 5 | `testAlertEmail()` | Test recipients receive a test alert |
| 6 | `setupTriggers()` | Logs 4 triggers created |

**Important:** with `TEST_MODE = true`, everything writes to the **test
spreadsheet copy** and only emails **test recipients**. Production data is
untouched. Keep it that way until Phase 3 of the migration plan.

## G. Daily operation — nothing to do

Once triggers exist, the four jobs run themselves:

| Job | When (IST) | Writes |
|---|---|---|
| `dailyClarityJob` | daily ~00:xx | DailyData, DailyDeviceBreakdown (test sheet in TEST_MODE) |
| `threeDayClarityJob` | pull days ~00:xx | Traffic |
| `monthlyReportJob` | 1st of month ~08:xx | PDF → Drive folder → email |
| `quarterlyCleanupJob` | 1st of quarter ~09:xx | archives + clears Traffic & DailyDeviceBreakdown |

Check health any time: run `checkStatus()` (safe, read-only) or open the
**Executions** page in Apps Script, or look at the **ExecutionLog** tab.

## H. Rollback of scheduling at any moment

Run `removeAllTriggers()` — scheduling stops immediately; nothing else is
touched. Data written so far stays (it's all in Google Sheets/Drive). This is
the "off switch" during parallel-run testing.
