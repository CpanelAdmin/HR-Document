BEGIN;
ALTER TABLE "TrainingAssessment" ADD COLUMN IF NOT EXISTS "EmployeeId" text;
UPDATE "TrainingAssessment" r SET "EmployeeId"=a."TraineeId" FROM "TrainerAssignment" a WHERE r."AssignmentId"=a."Id" AND r."EmployeeId" IS NULL;
ALTER TABLE "TrainingAssessment" ALTER COLUMN "EmployeeId" SET NOT NULL;
ALTER TABLE "TrainingAssessment" ALTER COLUMN "AssignmentId" DROP NOT NULL;
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conname='TrainingAssessment_EmployeeId_fkey') THEN ALTER TABLE "TrainingAssessment" ADD CONSTRAINT "TrainingAssessment_EmployeeId_fkey" FOREIGN KEY("EmployeeId") REFERENCES "AspNetUsers"("Id") ON DELETE RESTRICT; END IF; END $$;
CREATE UNIQUE INDEX IF NOT EXISTS "TrainingAssessment_IndependentGrade_Period" ON "TrainingAssessment"("EmployeeId","Period") WHERE "AssignmentId" IS NULL;
COMMIT;
