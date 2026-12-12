# Monthly lateness import

Local migration: database/033_monthly_lateness.sql (applied and verified 2026-12-10).
Existing environments must apply 033 before starting the updated API. No employee records are included in this migration.

PowerShell, with PGHOST/PGPORT/PGDATABASE/PGUSER/PGPASSWORD set for the target environment:

    psql -v ON_ERROR_STOP=1 -f database/033_monthly_lateness.sql

Verify both tables exist: MonthlyLatenessImport and MonthlyLateness.
Local: API/UI import, replacement, invalid employee, duplicate and version conflict tested.
Dev170: pending migration after pull. Production: pending deployment.

UI: /app/lateness. ManageEmployees permission required for both page and API.
Excel .xlsx first worksheet: เดือน (YYYY-MM, text), รหัสพนักงาน (text), จำนวนครั้ง (integer), นาทีมาสาย (integer). Optional name column is informational; names/departments are resolved by employee code from the database.
Upload preview rejects missing/duplicate employee codes, blanks, invalid numbers and month mismatch. Commit is atomic and checks the displayed month version. Re-import explicitly replaces all rows for the month; it never adds minutes to old rows. A missing employee row is not a reported zero. Include zero rows for employees with no lateness.
The page currently stores monthly totals; daily allocation and integration with partial-month assessment periods are not implemented.
Sample: samples/lateness/lateness-example.xlsx, 11 demo employees, November 2026. Test data was imported to Local only. No production data was changed.
