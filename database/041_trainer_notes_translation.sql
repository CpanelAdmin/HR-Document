BEGIN;
ALTER TABLE "TrainingAssessment" ADD COLUMN IF NOT EXISTS "NotesThai" text NOT NULL DEFAULT '', ADD COLUMN IF NOT EXISTS "NotesTranslatedSource" text NOT NULL DEFAULT '', ADD COLUMN IF NOT EXISTS "NotesTranslatedAt" timestamp with time zone, ADD COLUMN IF NOT EXISTS "NotesTranslatedBy" text NOT NULL DEFAULT '';
COMMIT;
