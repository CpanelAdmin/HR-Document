# Attendance calculation integration

AssessmentAttendance.Calculate is a shared calculator for a selected employee and date range. Annual, probation and Trainer assessments use it.

- Leave: only personal/sick leave, daily records inside the selected range. Full day 1, half day 0.5, holiday 0. No inference of absence from approved leave.
- Lateness: monthly HR totals, full calendar months only. Every month must contain this employee, including explicit zero rows. A missing employee/month is unknown, not zero. No additional confirmation status is introduced.
- Snapshot includes per-day leave evidence, monthly HR filename/import version, missing months, readiness, and calculated deductions. Existing saved snapshots remain unchanged when HR replaces an import.
- Absence: HR explicitly records LeaveType ขาดงาน in the employee profile. Full day = 1, morning/afternoon = 0.5, holiday = 0. Only days inside the assessment period count. Deduction = recorded absence days × Master AbsencePoints (points/day); no rounding down. Approved leave and absence are separate; overlapping full/half-day slots are rejected across both types. Absence entries do not enter document-return tracking.
- A zero configured deduction disables that score adjustment but does not claim unknown source data is zero.
- Incomplete results retain the existing pending warning; saving such a result preserves that incomplete snapshot. There is no automatic later recalculation.
- Actual HR file mapping remains provisional until HR supplies its format.

No schema changes. Local API and frontend builds passed. Integration tests cover full/half/holiday leave, range clipping, monthly lateness, missing months, partial periods, MEMO adjustments, immutable historical scores, and PDF generation. Dev170/Production not deployed.
