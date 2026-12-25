-- CreateEnum
CREATE TYPE "ApprovalStatus" AS ENUM ('REQUESTED', 'APPROVED', 'CHANGES_REQUESTED');

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'APPROVAL_REQUESTED';
ALTER TYPE "NotificationType" ADD VALUE 'APPROVAL_GIVEN';
ALTER TYPE "NotificationType" ADD VALUE 'CHANGES_REQUESTED';

-- AlterTable
ALTER TABLE "tb_tasks" ADD COLUMN "approval" "ApprovalStatus";
