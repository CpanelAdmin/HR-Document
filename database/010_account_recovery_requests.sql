BEGIN;
CREATE TABLE "AccountRecoveryRequest" (
 "Id" uuid PRIMARY KEY, "UserId" text NOT NULL REFERENCES "AspNetUsers"("Id") ON DELETE RESTRICT,
 "EmployeeCode" text NOT NULL, "FullName" text NOT NULL, "Email" text NOT NULL,
 "Status" text NOT NULL, "CreatedAt" timestamptz NULL, "UpdatedAt" timestamptz NULL,
 "ReviewedAt" timestamptz NULL, "ReviewedBy" text NULL
);
CREATE INDEX "IX_AccountRecoveryRequest_UserId_CreatedAt" ON "AccountRecoveryRequest" ("UserId","CreatedAt");
COMMIT;
