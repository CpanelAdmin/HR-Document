BEGIN;
ALTER TABLE "TrainingAssessment" ADD COLUMN IF NOT EXISTS "ScoreSnapshotJson" text NOT NULL DEFAULT '{}';
COMMIT;
