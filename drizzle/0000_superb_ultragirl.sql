-- Drop old columns from victims table (cleanup)
ALTER TABLE "victims" DROP COLUMN IF EXISTS "name";
ALTER TABLE "victims" DROP COLUMN IF EXISTS "gender";
ALTER TABLE "victims" DROP COLUMN IF EXISTS "location";
ALTER TABLE "victims" DROP COLUMN IF EXISTS "is_priority";
ALTER TABLE "victims" DROP COLUMN IF EXISTS "lat";
ALTER TABLE "victims" DROP COLUMN IF EXISTS "lng";
ALTER TABLE "victims" DROP COLUMN IF EXISTS "status";
ALTER TABLE "victims" DROP COLUMN IF EXISTS "contact_number";
ALTER TABLE "victims" DROP COLUMN IF EXISTS "responding_unit";

--> statement-breakpoint

-- Ensure timestamp column exists and is NOT NULL
ALTER TABLE "victims" ALTER COLUMN "timestamp" SET NOT NULL;

--> statement-breakpoint

-- Ensure created_at exists for audit
ALTER TABLE "victims" ADD COLUMN IF NOT EXISTS "created_at" timestamp DEFAULT now() NOT NULL;
