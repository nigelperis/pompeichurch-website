# OLPC Analytics Automation — Testing, Backup & Rollback Strategy

Requirement 10: the new automation must run against **separate test sheets and
test recipients**, be **compared against n8n** before disabling anything, and
must never modify production data or send live emails without approval.

---

## 1. Safety model (built into the code)

| Layer | Mechanism | Effect |
|---|---|---|
| Data isolation | `TEST_MODE = true` → all writes go to `TEST_SPREADSHEET_ID` | Production spreadsheet untouched |
| Email isolation | `TEST_MODE` → emails go only to `TEST_RECIPIENTS` | No live emails to the team |
| Email suppression | `DRY_RUN = true` → PDF built + archived, email skipped | Full report test with zero sends |
| Duplicate data | per-date/per-pull guards in `40_SheetsIo.gs` + `done:` flags | Re-runs and double triggers can't double-write |
| Duplicate email | `done:report:<month>` flag + existing-PDF check | A month can't be emailed twice |
| API budget | self-cap 8 Clarity calls/day (Microsoft hard cap 10) | Never 429 |
| Alerting | try/catch → alert email (deduped hourly) + Google's own trigger-failure email to the owner | Silent failures impossible |
| Locking | script-wide `LockService` | Trigger + manual runs can't interleave |

**In TEST_MODE the script physically cannot reach production** — every write
path calls `getSpreadsheetId_()`, which returns the test ID, and every email
path calls `getReportRecipients_()`/`getAlertRecipients_()`, which return the
test lists. The only exceptions (by design, documented) are: `monthlyReportJob`
reads GA4 (read-only), creates the PDF and archives it to the **Drive folder**
— so for full report dry-runs, the PDF will appear in the archive folder even
in TEST_MODE. That is why Phase 3 uses `DRY_RUN` with committee approval.

## 2. Backup strategy (before anything else)

1. **Spreadsheet:** Drive → production spreadsheet → File → **Make a copy**
   → name `OLPC Analytics — BACKUP <date>`. This becomes the TEST sheet too
   (rename one copy clearly, e.g. `OLPC Analytics (TEST COPY)`).
   The copy includes all historical DailyData rows since Sep 2025.
2. **n8n workflows:** export all four workflows as JSON (⋮ → Download) and
   store in the church Drive/repo. These are the rollback artifacts.
3. **Drive PDFs:** the archive folder already holds every monthly PDF — no
   action (Drive keeps version history anyway).
4. **Apps Script project:** Project Settings → take a snapshot whenever code
   changes (Apps Script also keeps built-in versions — Archive a version
   before each edit session).

## 3. Test phases

### Phase 1 — Connectivity (day 1, ~30 min)
Run diagnostics per the setup guide §F. All six green = proceed.

### Phase 2 — Parallel run against n8n (2–4 weeks, TEST_MODE)

- n8n keeps running on production **untouched**.
- Apps Script triggers run with `TEST_MODE = true`.
- **Daily comparison ritual (5 min/day):**
  1. Open production sheet and test copy side by side.
  2. Compare yesterday's `DailyData` row: TotalSessionCount, DistinctUserCount.
  3. Compare `DailyDeviceBreakdown` rows for yesterday (device names, counts).
  4. On pull days, compare new `Traffic` rows (URLs, session counts).
  5. Note deltas in a simple log doc. Expected: **small, non-zero deltas** are
     normal (different call minutes → different 24/72-hour windows — the
     n8n doc's Section 6 "variance" applies). Large deltas (>20%) → investigate
     before proceeding (most likely a filter difference — G-3/G-7/G-8).
- **Tolerance rule:** the two systems call the Clarity API at different
  minutes, and Clarity's windows are relative to call time. Identical numbers
  are NOT expected; structural equality (same set of URLs/devices, same
  magnitude, same excluded pages) IS expected.

### Phase 3 — Monthly report dry run (1st of a month)

1. Set `TEST_MODE = false`, `DRY_RUN = true` (this uses production Sheet IDs
   for *reading* Summary, but still writes nothing except the PDF + Drive).
   Actually safer: keep `TEST_MODE = true` and run the report against the
   test copy — the Summary formulas there behave identically. Use prod
   `DRY_RUN` only if the committee wants production Summary numbers in the
   candidate PDF.
2. Run `testMonthlyReportDryRun()` (or let the trigger fire).
3. **Committee reviews the PDF** (it will differ stylistically from the old
   PDFMunk output — G-12 — approve content, not pixel layout).
4. Send one **manually addressed** email with the candidate PDF if reviewers
   aren't on the test list (forwarding is fine; nothing automated).

### Phase 4 — Go-live (1st of a month, with committee approval)

Preconditions (all must be true):

- [ ] ≥ 2 weeks clean parallel-run comparisons
- [ ] Committee has approved the new PDF layout
- [ ] All TODO_VERIFY items resolved (`generateConfigReport()` clean)
- [ ] Backups taken (§2)
- [ ] A month boundary is the cutover date (clean Clarity window handover)

Cutover steps (takes ~30 min, do it in the morning of the 1st):

1. Verify n8n's daily job has run (production `DailyData` has yesterday).
2. In n8n: **deactivate** (don't delete) all four workflows.
3. In Apps Script: set `TEST_MODE = false`, `DRY_RUN = false`.
4. Run `removeAllTriggers()` then `setupTriggers()` (fresh clean triggers).
5. Watch the day's runs: Executions page + `checkStatus()`.
6. The next monthly report on the 1st is the first fully live one.

### Phase 5 — Decommission (after 2 clean months)

- Delete n8n workflows (JSONs already archived), stop n8n, snapshot VPS,
  cancel the VPS plan, remove the `n8n.pompeichurch.in` DNS record.

## 4. Rollback procedures

### "Stop everything" (any time)
`removeAllTriggers()`. All automation halts within seconds; existing data is
untouched. n8n can be reactivated in n8n (Workflows → toggle Active) because
it was deactivated, not deleted, during Phase 4.

### "A job wrote bad data"
1. Identify rows in the sheet (ExecutionLog shows what each run wrote).
2. Delete those rows manually (sheets are append-only; the script never
   rewrites old rows, so manual removal is safe).
3. Clear the matching `done:` flag so the job re-runs, e.g.
   `clearDoneFlag_('daily:2027-01-15')` — or leave it if the date is old
   enough that Clarity can no longer re-serve it (Clarity serves only the
   last 3 days).

### "The monthly report failed before sending"
- `done:report:<month>` flag is NOT set on failure (it's only set on
  success), so simply re-run after fixing. The PDF-exists guard prevents
  double-archiving; if a half-built PDF exists, delete it in Drive first.

### "The monthly report sent but was wrong"
1. Fix the issue, delete the bad PDF from the Drive folder.
2. `resetMonthFlags()` → re-run `monthlyReportJob()` → it re-sends.
3. Send a short apology/correction from the same account.

### "Full return to n8n" (worst case, within Microsoft's 3-day window)
1. `removeAllTriggers()`.
2. Reactivate the four n8n workflows.
3. Any IST days missed by Apps Script: n8n's next runs re-pull the last 1/3
   days automatically (Clarity windows are relative), so at most ~1–3 days of
   `DailyData` rows need the manual `clearDoneFlag_` + re-run dance or manual
   entry from the Clarity dashboard.
4. Beyond 3 days: gaps cannot be re-fetched from Clarity at all (its API
   serves only the last 3 days) — either accept the gap (documented) or
   backfill manually from the Clarity dashboard. This 3-day window is why
   daily collection exists in the first place and why both systems run
   daily.

### Data restore
Production spreadsheet damaged? Restore from the §2 backup copy: copy the
affected tabs from the backup into production (or make the backup the new
production and re-share). Looker Studio points at a spreadsheet ID — if the ID
changes, update the connector's data source once.

## 5. Approval gates (summary)

| Gate | Who approves | Evidence |
|---|---|---|
| Start Phase 2 parallel run | Technical volunteer | Diagnostics all green |
| End Phase 2 | Technical volunteer | 2+ weeks comparison log, deltas within tolerance |
| PDF layout (Phase 3) | Committee | Candidate PDF reviewed |
| Go-live (Phase 4) | Committee | Checklist in §3 Phase 4 |
| VPS decommission (Phase 5) | Committee + whoever pays the VPS bill | 2 clean live months |
