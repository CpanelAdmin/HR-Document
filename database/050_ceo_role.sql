BEGIN;
INSERT INTO "AspNetRoles" ("Id","Name","NormalizedName","ConcurrencyStamp","CreatedAt","UpdatedAt") SELECT 'role-ceo','CEO','CEO','role-ceo',now(),now() WHERE NOT EXISTS (SELECT 1 FROM "AspNetRoles" WHERE "NormalizedName"='CEO');
INSERT INTO "AspNetUserRoles" ("UserId","RoleId") SELECT ur."UserId",a."Id" FROM "AspNetUserRoles" ur JOIN "AspNetRoles" c ON c."Id"=ur."RoleId" CROSS JOIN "AspNetRoles" a WHERE c."NormalizedName"='CEO' AND a."NormalizedName"='ADMIN' ON CONFLICT DO NOTHING;
COMMIT;
