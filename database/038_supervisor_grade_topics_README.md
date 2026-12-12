# 038 — Supervisor grade topics

Apply after 037 before restarting the API, with PGPASSWORD configured securely:

psql -h <host> -p <port> -U <user> -d <database> -v ON_ERROR_STOP=1 -f database/038_supervisor_grade_topics.sql

Admin manages category supervisor-grade with topic names/descriptions. There is no maximum numeric score or automatic letter-grade conversion for this category. HR enters the supervisor-provided grade as text (1–20 characters) for every topic, selects the named Thai supervisor via autocomplete, and records the evaluation date and comments. HR recorder identity is captured from the authenticated user separately.

The application uses its existing Thai employee directory for supervisor selection; it does not infer management roles from free-text job titles. Existing access remains Admin/HR/EmployeeManager for recording, Admin only for topic configuration.

GradeCriteriaJson and GradeItemsJson preserve topic/result snapshots independently of Trainer CriteriaJson/TopicScoresJson. Existing Grade values and timestamps are preserved as legacy overall grades, not automatically copied to individual topics. No made-up grading criteria or letter scale is seeded. An Admin must add actual supervisor topics before new section results can be saved.

Local: migration applied, API/frontend builds passed, integration tests verified all five categories, missing/blank grades rejection, supervisor identity recording, independent section saves, and preserved snapshots after topic edits. Test rows cleaned up. Schema exported.
Dev170: pending migration after pull.
Production: not deployed; migration pending.
