BEGIN;
INSERT INTO "AspNetRoles" ("Id","Name","NormalizedName","ConcurrencyStamp","CreatedAt","UpdatedAt")
SELECT gen_random_uuid()::text, name, upper(name), gen_random_uuid()::text, now(), now()
FROM (VALUES ('HR'),('EmployeeManager')) AS roles(name)
WHERE NOT EXISTS (SELECT 1 FROM "AspNetRoles" WHERE "NormalizedName" = upper(roles.name));
COMMIT;
