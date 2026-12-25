-- CreateEnum
CREATE TYPE "Frequency" AS ENUM ('DAILY', 'WEEKLY', 'MONTHLY');

-- AlterTable
ALTER TABLE "tb_tasks" ADD COLUMN     "completedAt" TIMESTAMP(3),
ADD COLUMN     "startDate" TIMESTAMP(3),
ADD COLUMN     "startedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "tb_recurring_tasks" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "assigneeId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "priority" "TaskPriority" NOT NULL DEFAULT 'MEDIUM',
    "isInternal" BOOLEAN NOT NULL DEFAULT false,
    "frequency" "Frequency" NOT NULL,
    "startOn" TIMESTAMP(3) NOT NULL,
    "nextRunOn" TIMESTAMP(3) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tb_recurring_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tb_chat_messages" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "projectId" TEXT,
    "recipientId" TEXT,
    "authorId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tb_chat_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tb_chat_reads" (
    "userId" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tb_chat_reads_pkey" PRIMARY KEY ("userId","roomId")
);

-- CreateIndex
CREATE INDEX "tb_recurring_tasks_isActive_nextRunOn_idx" ON "tb_recurring_tasks"("isActive", "nextRunOn");

-- CreateIndex
CREATE INDEX "tb_recurring_tasks_projectId_idx" ON "tb_recurring_tasks"("projectId");

-- CreateIndex
CREATE INDEX "tb_recurring_tasks_creatorId_idx" ON "tb_recurring_tasks"("creatorId");

-- CreateIndex
CREATE INDEX "tb_recurring_tasks_assigneeId_idx" ON "tb_recurring_tasks"("assigneeId");

-- CreateIndex
CREATE INDEX "tb_chat_messages_projectId_createdAt_idx" ON "tb_chat_messages"("projectId", "createdAt");

-- CreateIndex
CREATE INDEX "tb_chat_messages_recipientId_authorId_createdAt_idx" ON "tb_chat_messages"("recipientId", "authorId", "createdAt");

-- CreateIndex
CREATE INDEX "tb_chat_messages_authorId_idx" ON "tb_chat_messages"("authorId");

-- CreateIndex
CREATE INDEX "tb_chat_messages_organizationId_createdAt_idx" ON "tb_chat_messages"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "tb_tasks_organizationId_completedAt_idx" ON "tb_tasks"("organizationId", "completedAt");

-- AddForeignKey
ALTER TABLE "tb_recurring_tasks" ADD CONSTRAINT "tb_recurring_tasks_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "tb_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_recurring_tasks" ADD CONSTRAINT "tb_recurring_tasks_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "tb_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_recurring_tasks" ADD CONSTRAINT "tb_recurring_tasks_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "tb_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_chat_messages" ADD CONSTRAINT "tb_chat_messages_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "tb_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_chat_messages" ADD CONSTRAINT "tb_chat_messages_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "tb_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_chat_messages" ADD CONSTRAINT "tb_chat_messages_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "tb_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_chat_reads" ADD CONSTRAINT "tb_chat_reads_userId_fkey" FOREIGN KEY ("userId") REFERENCES "tb_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Tasks from before: the history knows most of the times.
UPDATE "tb_tasks" t SET
  "startedAt" = (
    SELECT MIN(a."createdAt") FROM "tb_task_activities" a
    WHERE a."taskId" = t."id" AND a."field" = 'status' AND a."to" IN ('IN_PROGRESS', 'IN_REVIEW')
  ),
  "completedAt" = CASE WHEN t."status" = 'DONE' THEN COALESCE((
    SELECT MAX(a."createdAt") FROM "tb_task_activities" a
    WHERE a."taskId" = t."id" AND a."field" = 'status' AND a."to" = 'DONE'
  ), t."updatedAt") END;
