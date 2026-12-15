BEGIN;
CREATE TABLE IF NOT EXISTS "UserScreenAccess" ("Id" text PRIMARY KEY REFERENCES "AspNetUsers"("Id") ON DELETE CASCADE,"GrantsJson" text NOT NULL DEFAULT '{}',"Version" integer NOT NULL DEFAULT 0,"CreatedAt" timestamptz,"UpdatedAt" timestamptz);
COMMIT;
