-- Optional resignation date; existing employees remain unspecified.
ALTER TABLE "AspNetUsers" ADD COLUMN IF NOT EXISTS "ResignationDate" text NOT NULL DEFAULT '';
