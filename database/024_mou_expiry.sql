-- MOU status is calculated from MouEnd; legacy MouStatus values are not used.
ALTER TABLE "ForeignWorkerProfile" ADD COLUMN IF NOT EXISTS "MouEnd" text NOT NULL DEFAULT '';
