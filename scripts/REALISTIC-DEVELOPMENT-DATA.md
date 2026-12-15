# Realistic local development dataset

Run from the project root: `node scripts/refresh-realistic-development-data.cjs --apply`.

This tool targets only the local PostgreSQL database at 127.0.0.1:55439/docflow. It creates a full custom-format pg_dump under .local before any change. The first backup before replacement is `.local/before-realistic-data-1797066353473.dump`.

It replaces the existing synthetic employee profiles while preserving their internal IDs. ADMIN and the real employee account are preserved, including authentication fields. Fictional names use TH24001–TH24019 and MM25001–MM25010. Email addresses use the reserved example.invalid domain; national IDs, personal phone numbers and bank information are not invented.

The exact synthetic account scope is persisted in ignored `.local/realistic-data-employee-ids.json`. Re-running refreshes those accounts' leaves, MEMOs, assessments, assignments and lateness. Do not run against real data or use the older demo seed scripts alongside this dataset. Some older integration fixtures expect the previous DEMO codes; use an isolated disposable database for those tests.

Generated activities: 144 leave/absence records, 58 MEMOs, 15 annual assessments, 4 probation assessments, 27 Trainer assessments and 26 supervisor grades, plus 15 downloadable leave PDFs. All scores are saved through the application's API so Master deductions and immutable snapshots are calculated by the actual application. Original development database and previous attachments are recoverable from the backup.

Validation: 421 source files were unaffected by the prior repository conversion. For this dataset, protected accounts compare identically before/after; no test labels remain in employee names/codes/positions; daily leave sums match record totals; training assignments contain Myanmar learners only; assessment scores respect per-topic maxima; employee/leave/MEMO/assessment/training/lateness APIs return 200.

## Database handoff

`database/046_probation_criteria.sql` fills probation topics from annual criteria only if probation has no topics yet. Existing configured topics are preserved. Apply after 045 with:

`psql "$env:TARGET_DATABASE_URL" -v ON_ERROR_STOP=1 -f database/046_probation_criteria.sql`

Local: 046 applied and validated (10 probation topics). Dev170: not applied. Production: not applied. The synthetic dataset is Local-only and must not be deployed as production reference data.

For recovery, restore the dump into a separate empty database first with pg_restore, verify it, then switch the local connection if necessary. Do not overwrite the running database without reviewing changes since the backup.
