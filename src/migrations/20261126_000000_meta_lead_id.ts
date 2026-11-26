import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Meta Instant Form lead id. Unique so the webhook and the backup sync cannot
// both save the same submission. Existing leads keep NULL, which a unique index allows.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "meta_lead_id" varchar;
    CREATE UNIQUE INDEX IF NOT EXISTS "leads_meta_lead_id_idx" ON "leads" USING btree ("meta_lead_id");
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP INDEX IF EXISTS "leads_meta_lead_id_idx";
    ALTER TABLE "leads" DROP COLUMN IF EXISTS "meta_lead_id";
  `)
}
