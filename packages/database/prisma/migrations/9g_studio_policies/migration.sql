-- Rules that an owner sets for the team, and a log that forgets after 12 months.
-- AlterTable
ALTER TABLE "tb_organizations" ADD COLUMN "sessionDays" INTEGER;
ALTER TABLE "tb_organizations" ADD COLUMN "sessionDaysSince" TIMESTAMP(3);
ALTER TABLE "tb_organizations" ADD COLUMN "emailDomains" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "tb_refresh_tokens" ADD COLUMN "loggedInAt" TIMESTAMP(3);

-- The audit log still only grows, with three exceptions:
-- 1. The log of a studio can be deleted after the studio itself is gone.
-- 2. An entry can be deleted when it is older than 12 months.
-- 3. When somebody deletes their account, what tells who it was can be erased. The entry stays.
CREATE OR REPLACE FUNCTION "tb_audit_logs_guard"() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD."createdAt" < (now() AT TIME ZONE 'UTC') - interval '12 months'
      OR NOT EXISTS (SELECT 1 FROM "tb_organizations" WHERE "id" = OLD."organizationId")
    THEN
      RETURN OLD;
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    -- The server names the person for one transaction. Who acted, what they did and when must stay the same.
    IF coalesce(current_setting('app.erase_person', true), '') <> ''
      AND (NEW."id", NEW."organizationId", NEW."actorId", NEW."method", NEW."path", NEW."action", NEW."createdAt")
        IS NOT DISTINCT FROM
        (OLD."id", OLD."organizationId", OLD."actorId", OLD."method", OLD."path", OLD."action", OLD."createdAt")
      AND ((NEW."actorEmail", NEW."ip") IS NOT DISTINCT FROM (OLD."actorEmail", OLD."ip")
        OR (OLD."actorId" = current_setting('app.erase_person', true)
          AND NEW."actorEmail" = 'deleted account' AND NEW."ip" IS NULL))
    THEN
      RETURN NEW;
    END IF;
  END IF;
  RAISE EXCEPTION 'The audit log cannot be changed';
END;
$$ LANGUAGE plpgsql;
