/* 
    Unfortunately in current drizzle-kit version we can't automatically get name for primary key.
    We are working on making it available!

    Meanwhile you can:
        1. Check pk name in your database, by running
            SELECT constraint_name FROM information_schema.table_constraints
            WHERE table_schema = 'public'
                AND table_name = 'victims'
                AND constraint_type = 'PRIMARY KEY';
        2. Uncomment code below and paste pk name manually
        
    Hope to release this update as soon as possible
*/

-- ALTER TABLE "victims" DROP CONSTRAINT "<constraint_name>";--> statement-breakpoint
ALTER TABLE "victims" ADD COLUMN "uid" serial NOT NULL;--> statement-breakpoint
ALTER TABLE "victims" ADD COLUMN "address" text;--> statement-breakpoint
ALTER TABLE "victims" ADD COLUMN "status" text DEFAULT 'Active' NOT NULL;