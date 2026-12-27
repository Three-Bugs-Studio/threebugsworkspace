-- A second step in the login, and a rule that demands it from the team.
-- AlterTable
ALTER TABLE "tb_organizations" ADD COLUMN "requireTwoFactor" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "tb_users" ADD COLUMN "recoveryCodes" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "tb_users" ADD COLUMN "twoFactorEnabledAt" TIMESTAMP(3);
ALTER TABLE "tb_users" ADD COLUMN "twoFactorLastStep" INTEGER;
ALTER TABLE "tb_users" ADD COLUMN "twoFactorSecret" TEXT;
