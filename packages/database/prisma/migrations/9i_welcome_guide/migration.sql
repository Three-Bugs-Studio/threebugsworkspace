-- Remembers who has seen the guide for new people.
-- AlterTable
ALTER TABLE "tb_users" ADD COLUMN "guideDoneAt" TIMESTAMP(3);

-- Whoever has an account already knows the app.
UPDATE "tb_users" SET "guideDoneAt" = CURRENT_TIMESTAMP;
