# 036 — Assessment topic administration

Admin page: /app/assessment-topics. Admin-only GET/POST /api/admin/assessment-topics.
Categories: annual, probation, training, memo. Add names, descriptions and maximum scores for assessments; names for MEMO. Duplicate names in a category rejected. No delete/edit action in this release.

Apply before starting the API, with PGPASSWORD configured securely for the target database:

psql -h <host> -p <port> -U <user> -d <database> -v ON_ERROR_STOP=1 -f database/036_assessment_topic_admin.sql

The migration adds columns and preserves existing score CHECK constraints. Existing five training topics are copied into their own category. Training results store topic/score snapshots in new JSON columns; legacy Scores and ExamPercent remain intact. Existing Trainer results keep their original topics when new topics are added.
Annual criteria default to annual in /api/assessment-criteria. Probation topics can be managed and retrieved with ?type=probation; the separate probation assessment-entry/printing workflow is not implemented by this change.
New MEMO topics are available to MEMO entry and Master scoring with initial positive/negative weights zero. Adding one increments Master version so stale forms must refresh.

Local: migration applied; API and frontend builds passed. tests/assessment-topic-admin.test.cjs verifies category isolation, duplicates, MEMO/Master integration, dynamic Trainer topic count/maximum, historical snapshots and unauthenticated denial. Set DOCFLOW_TOPIC_TEST=1 only on disposable Local data to run it; generated rows are cleaned up. Schema exported to 001_schema.sql.
Dev170: pending migration after pull.
Production: not deployed; migration pending.
