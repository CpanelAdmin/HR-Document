BEGIN;
ALTER TABLE "AssessmentCriterion" ADD COLUMN IF NOT EXISTS "AssessmentType" text NOT NULL DEFAULT 'annual';
ALTER TABLE "TrainingAssessment" ADD COLUMN IF NOT EXISTS "CriteriaJson" text NOT NULL DEFAULT '[]', ADD COLUMN IF NOT EXISTS "TopicScoresJson" text NOT NULL DEFAULT '[]';
INSERT INTO "AssessmentCriterion" ("Id","Name","Description","MaxScore","AssessmentType")
SELECT 1000+ordinality::int,c."Name",c."Description",5,'training' FROM unnest(ARRAY[3,5,8,7,1]) WITH ORDINALITY AS x(id,ordinality) JOIN "AssessmentCriterion" c ON c."Id"=x.id ON CONFLICT ("Id") DO NOTHING;
UPDATE "TrainingAssessment" SET "CriteriaJson"=(SELECT json_agg(json_build_object('id',"Id",'name',"Name",'description',"Description",'maxScore',"MaxScore") ORDER BY "Id")::text FROM "AssessmentCriterion" WHERE "Id" BETWEEN 1001 AND 1005),"TopicScoresJson"=array_to_json("Scores")::text WHERE "CriteriaJson"='[]' AND cardinality("Scores")=5;
ALTER TABLE "AssessmentCriterion" ADD COLUMN IF NOT EXISTS "CreatedAt" timestamptz, ADD COLUMN IF NOT EXISTS "UpdatedAt" timestamptz;
ALTER TABLE "MemoTopic" ADD COLUMN IF NOT EXISTS "CreatedAt" timestamptz, ADD COLUMN IF NOT EXISTS "UpdatedAt" timestamptz;
COMMIT;
