# 037 — Edit assessment and MEMO topics

Apply after 036 and before starting the updated API, with PGPASSWORD set securely for the target database:

psql -h <host> -p <port> -U <user> -d <database> -v ON_ERROR_STOP=1 -f database/037_assessment_topic_edit.sql

Adds Version to AssessmentCriterion and MemoTopic. Admin can edit topic name, assessment description and maximum score. Type/ID cannot change. Duplicate names and stale versions are rejected. Changes are audited and increment scoring Master version to force open annual assessment forms to refresh. Saved assessment snapshots remain unchanged. MEMO records reference the topic, so their displayed topic name follows a rename; saved assessment MEMO evidence retains its snapshot name.

Local: migration applied, API/frontend builds passed, integration tests verify editing all four types, stale versions, invalid names, category isolation, MEMO integration, dynamic Trainer topics and snapshot preservation. Schema exported.
Dev170: pending migration after pull.
Production: not deployed; migration pending.
