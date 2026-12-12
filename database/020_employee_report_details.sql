-- HR-maintained resignation compliance. Empty means unspecified.
ALTER TABLE "AspNetUsers" ADD COLUMN IF NOT EXISTS "ResignationCompliance" text NOT NULL DEFAULT '';
-- Empty means unknown, not uninsured.
ALTER TABLE "AspNetUsers" ADD COLUMN IF NOT EXISTS "SocialSecurityStatus" text NOT NULL DEFAULT '';
