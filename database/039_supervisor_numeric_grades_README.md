# 039 — Numeric supervisor scores and A–F grades

Apply after 038, before starting the API, with PGPASSWORD set securely:

psql -h <host> -p <port> -U <user> -d <database> -v ON_ERROR_STOP=1 -f database/039_supervisor_numeric_grades.sql

Adds singleton SupervisorGradeScale and TrainingAssessment.GradeSummaryJson. Default lower thresholds: A 80, B 70, C 60, D 50; F below D. Admin can edit thresholds in the supervisor topic category and set topic maximum scores. Existing supervisor topic placeholder maxima of 1 become 10; saved snapshots are not altered.

HR records numeric supervisor scores from 0 through each topic maximum. Percentage = sum(scores) / sum(maxima) * 100. Classification uses the unrounded percentage; display is rounded to two decimals. Trainer scores are excluded. Numeric results snapshot topics, maxima, totals, percentage, letter and scale. Editing existing numeric results retains the original topic/scale snapshot; changing Admin settings affects new numeric results only. Stale scale versions are rejected for the first numeric save.

Legacy textual grades remain in their original fields/JSON and are displayed separately until replaced by an explicit numeric save. They are not automatically converted to scores.

Local: migration applied; API/frontend builds passed; integration tests cover 0,49.99,50,59.99,60,69.99,70,79.99,80,100; missing/negative/over-maximum scores; invalid thresholds; independent Trainer data; preservation of saved scale after Admin edits. Test data removed and original thresholds restored. Schema exported.
Dev170: pending migration after pull.
Production: not deployed; migration pending.
