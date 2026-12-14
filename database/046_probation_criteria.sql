-- Populate probation criteria only when none have been configured. Preserve existing admin topics.
BEGIN;
INSERT INTO "AssessmentCriterion" ("Id","Name","Description","MaxScore","AssessmentType","Version","NameMy","DescriptionMy","CreatedAt","UpdatedAt")
SELECT (SELECT COALESCE(MAX("Id"),0) FROM "AssessmentCriterion") + ROW_NUMBER() OVER (ORDER BY "Id"),"Name","Description","MaxScore",'probation',1,"NameMy","DescriptionMy",now(),now()
FROM "AssessmentCriterion" WHERE "AssessmentType"='annual' AND NOT EXISTS (SELECT 1 FROM "AssessmentCriterion" WHERE "AssessmentType"='probation');
SELECT setval(pg_get_serial_sequence('"AssessmentCriterion"','Id'),(SELECT MAX("Id") FROM "AssessmentCriterion"),true);
COMMIT;
