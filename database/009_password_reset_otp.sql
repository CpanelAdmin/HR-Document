BEGIN;
CREATE TABLE "PasswordResetOtp" (
 "Id" uuid PRIMARY KEY, "UserId" text NOT NULL REFERENCES "AspNetUsers"("Id") ON DELETE CASCADE,
 "ProtectedCode" text NOT NULL, "SecurityStamp" text NOT NULL, "Email" text NOT NULL,
 "ExpiresAt" timestamptz NOT NULL, "SentAt" timestamptz NOT NULL, "UsedAt" timestamptz NULL,
 "Attempts" integer NOT NULL, "CreatedAt" timestamptz NULL, "UpdatedAt" timestamptz NULL
);
CREATE UNIQUE INDEX "IX_PasswordResetOtp_UserId" ON "PasswordResetOtp" ("UserId");
COMMIT;
