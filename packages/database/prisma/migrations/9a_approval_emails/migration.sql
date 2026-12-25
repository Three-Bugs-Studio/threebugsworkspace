-- Apart from the migration before, because Postgres cannot use a new enum value in the step that adds it.
ALTER TABLE "tb_users" ALTER COLUMN "emailNotifications" SET DEFAULT ARRAY['TICKET_UPDATED', 'APPROVAL_REQUESTED']::"NotificationType"[];

-- People who are already here also get approval requests by email.
UPDATE "tb_users" SET "emailNotifications" = array_append("emailNotifications", 'APPROVAL_REQUESTED');
