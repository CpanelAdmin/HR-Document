BEGIN;
CREATE TABLE IF NOT EXISTS "TrainingAssessment" (
 "Id" uuid PRIMARY KEY, "AssignmentId" uuid NOT NULL REFERENCES "TrainerAssignment"("Id") ON DELETE RESTRICT,
 "Period" text NOT NULL, "Scores" integer[] NOT NULL, "ExamPercent" numeric,
 "Notes" text NOT NULL DEFAULT '', "RecordedBy" text NOT NULL, "RecordedByName" text NOT NULL,
 "Version" integer NOT NULL, "CreatedAt" timestamptz, "UpdatedAt" timestamptz,
 UNIQUE("AssignmentId","Period"), CHECK(array_length("Scores",1)=5 AND 1<=ALL("Scores") AND 5>=ALL("Scores")), CHECK("ExamPercent" BETWEEN 0 AND 100)
);COMMIT;
