# 035: Separate Trainer results and Thai employee grades

Apply database/035_training_grade.sql before starting the updated API. Existing scores and ExamPercent are retained; ExamPercent is no longer displayed or converted into a grade. Existing complete Trainer scores are backfilled with TrainerSavedAt.

From the project directory, with PGPASSWORD set securely for the target database:

psql -h <host> -p <port> -U <user> -d <database> -v ON_ERROR_STOP=1 -f database/035_training_grade.sql

HR/Admin/EmployeeManager can save either section first. Section saves update only that section and use the shared row version to reject stale updates. Assignment and month cannot change after the first save. Each section records its own HR recorder and saved timestamp. The grade is entered by HR from the Thai employee's assessment, not derived from Trainer scores. Grade provider is validated against worker classification. Missing foreign-worker profile uses the existing Thai-worker convention.

Local: migration applied; API and frontend builds passed; API tests verified grade-first, Trainer-first, preserving the other section, invalid foreign grader rejection, and stale version rejection. database/001_schema.sql exported.
Dev170: pending migration after pull.
Production: pending migration/deployment; not deployed.

Local demo: node scripts/mock-training-grades.cjs creates only designated December 2026 demo assignments/results; reruns skip existing demo results. Trainer MM-DEMO-006; grade provider DEMO-HR-001. MM-DEMO-001 waits for grade, MM-DEMO-002 waits for Trainer, MM-DEMO-003 has both. Do not run the mock script in Production.
