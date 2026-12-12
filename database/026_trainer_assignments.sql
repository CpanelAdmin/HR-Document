BEGIN;
ALTER TABLE "ForeignWorkerProfile" ADD COLUMN IF NOT EXISTS "IsTrainer" boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS "TrainerAssignment" (
 "Id" uuid PRIMARY KEY, "TrainerId" text NOT NULL REFERENCES "AspNetUsers"("Id") ON DELETE RESTRICT,
 "TraineeId" text NOT NULL REFERENCES "AspNetUsers"("Id") ON DELETE RESTRICT,
 "StartDate" text NOT NULL, "EndDate" text NOT NULL DEFAULT '', "Version" integer NOT NULL DEFAULT 1,
 "CreatedAt" timestamptz, "UpdatedAt" timestamptz,
 CHECK ("TrainerId" <> "TraineeId"), UNIQUE ("TrainerId","TraineeId","StartDate")
);
COMMIT;
