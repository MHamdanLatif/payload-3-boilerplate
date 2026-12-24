import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Star a lead to pin it to the top of the CRM list. The column default fills
// every existing lead with false, so no NULL sorts above a starred lead. Kept
// nullable to match the schema Payload generates for a non-required checkbox.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "starred" boolean DEFAULT false;
    UPDATE "leads" SET "starred" = false WHERE "starred" IS NULL;
    CREATE INDEX IF NOT EXISTS "leads_starred_idx" ON "leads" USING btree ("starred");
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP INDEX IF EXISTS "leads_starred_idx";
    ALTER TABLE "leads" DROP COLUMN IF EXISTS "starred";
  `)
}
