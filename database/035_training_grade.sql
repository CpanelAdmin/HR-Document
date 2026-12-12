BEGIN;
ALTER TABLE "TrainingAssessment"
 ADD COLUMN IF NOT EXISTS "Grade" text NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS "GradeEmployeeId" text NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS "GradeEmployeeName" text NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS "GradeDate" text NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS "GradeNotes" text NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS "GradeRecordedBy" text NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS "GradeRecordedByName" text NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS "GradeSavedAt" timestamptz,
 ADD COLUMN IF NOT EXISTS "TrainerSavedAt" timestamptz;
UPDATE "TrainingAssessment" SET "TrainerSavedAt"=COALESCE("UpdatedAt","CreatedAt",now()) WHERE cardinality("Scores")=5 AND "TrainerSavedAt" IS NULL;
COMMIT;
