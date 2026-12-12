# Employee assessment and score Master — schema 034

Local: database/034_employee_assessments.sql applied and API/UI verified 2026-12-10.
Dev170: pending after pull. Production: pending deployment; no remote database changed.

Apply migrations through 034 before starting this API. This repository uses numbered SQL scripts, not the sibling QualityApp DatabaseMigrator.
Set PGHOST, PGPORT, PGDATABASE, PGUSER and PGPASSWORD for the intended target, verify the database name, then run:

    psql -v ON_ERROR_STOP=1 -f database/034_employee_assessments.sql

Verify AssessmentMaster (one row) and EmployeeAssessment exist. database/001_schema.sql is refreshed for new databases; apply 034 as well to seed the Master row. Previous migrations 029 (MEMO topics), 032 (assessment criteria) and 033 (monthly lateness) are prerequisites.

Routes: /app/assessment-master and /app/employee-assessments. Both require ManageEmployees (Admin/HR/EmployeeManager), enforced in API and router. Master initially has zero MEMO weights and is unconfigured; HR must review and save. Existing legacy deduction defaults remain editable. Master uses optimistic version checks. Assessment stores immutable rules, raw inputs, reviewers, criteria descriptions, MEMO evidence and totals. Editing Master does not change saved assessments. One employee/period may be saved once.

Formula: average reviewer totals + positive MEMO points - negative MEMO points - leave/late/warning deductions, then configured minimum/maximum. MEMO counts once per record, not once per linked criterion. Leave uses actual daily units for sick/personal leave. Warnings count noncancelled issued records. Monthly lateness supports full-month periods; missing employee/month is unknown, not zero. Absence is not inferred from approved leave; enabling absence points marks missing input. Incomplete data is visibly labelled in saved results and printouts.

Create Documents selects a saved assessment round. F-HR-017 print keeps the existing form and appends MEMO, score summary and optional criterion/overall details. Print values come from the saved snapshot. PDF is static for printing. Existing print/return tracking remains in use.

Validation: API tests for +2/-3 scoring, duplicate/stale version, immutable snapshots, missing HR data, unauthorized access; Angular and .NET builds; browser Master save, autocomplete, score calculation, round selection and Preview; rendered all PDF pages and checked flattened output.

Disposable Local integration test (temporarily changes Master and creates isolated 2098 records; restores rules/configured flag and deletes only its generated rows in finally):

    $env:DOCFLOW_ASSESSMENT_TEST='1'
    node tests/employee-assessments.test.cjs
    Remove-Item Env:DOCFLOW_ASSESSMENT_TEST
