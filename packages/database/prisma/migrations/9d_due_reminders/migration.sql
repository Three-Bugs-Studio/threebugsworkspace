-- The daily email with what is due: whether a person wants it, and the last day they got it.
ALTER TABLE "tb_users" ADD COLUMN "dueReminders" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "remindedOn" DATE;
