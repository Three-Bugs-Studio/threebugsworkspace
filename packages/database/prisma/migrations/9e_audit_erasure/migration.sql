-- The audit log still only grows, with two exceptions:
-- 1. The log of a studio can be deleted after the studio itself is gone.
-- 2. When somebody deletes their account, what tells who it was can be erased. The entry stays.
CREATE FUNCTION "tb_audit_logs_guard"() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF NOT EXISTS (SELECT 1 FROM "tb_organizations" WHERE "id" = OLD."organizationId") THEN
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

DROP TRIGGER "tb_audit_logs_append_only" ON "tb_audit_logs";

CREATE TRIGGER "tb_audit_logs_guard"
BEFORE UPDATE OR DELETE ON "tb_audit_logs"
FOR EACH ROW EXECUTE FUNCTION "tb_audit_logs_guard"();

-- Emptying the whole table stays forbidden.
CREATE TRIGGER "tb_audit_logs_append_only"
BEFORE TRUNCATE ON "tb_audit_logs"
FOR EACH STATEMENT EXECUTE FUNCTION "tb_audit_logs_append_only"();
