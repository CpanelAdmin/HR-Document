BEGIN;
CREATE TABLE IF NOT EXISTS "SupervisorGradeScale" ("Id" integer PRIMARY KEY,"Version" integer NOT NULL DEFAULT 1,"A" numeric NOT NULL,"B" numeric NOT NULL,"C" numeric NOT NULL,"D" numeric NOT NULL,"CreatedAt" timestamptz,"UpdatedAt" timestamptz,CHECK("Id"=1),CHECK("A"<=100 AND "A">"B" AND "B">"C" AND "C">"D" AND "D">0));
INSERT INTO "SupervisorGradeScale" ("Id","A","B","C","D") VALUES (1,80,70,60,50) ON CONFLICT DO NOTHING;
ALTER TABLE "TrainingAssessment" ADD COLUMN IF NOT EXISTS "GradeSummaryJson" text NOT NULL DEFAULT '{}';
-- Previous supervisor topics used an internal placeholder maximum of 1, not an editable scoring scale.
UPDATE "AssessmentCriterion" SET "MaxScore"=10,"Version"="Version"+1 WHERE "AssessmentType"='supervisor-grade' AND "MaxScore"=1;
COMMIT;
