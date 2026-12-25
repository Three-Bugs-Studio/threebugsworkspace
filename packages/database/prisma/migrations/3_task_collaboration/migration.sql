-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('ASSIGNED', 'COMMENTED', 'MENTIONED');

-- AlterTable
ALTER TABLE "tb_tasks" ADD COLUMN     "isInternal" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "tb_labels" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tb_labels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tb_task_comments" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "editedAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tb_task_comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tb_task_activities" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "actorId" TEXT,
    "field" TEXT NOT NULL,
    "from" TEXT,
    "to" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tb_task_activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tb_notifications" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tb_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tb_audit_logs" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "actorEmail" TEXT NOT NULL,
    "ip" TEXT,
    "method" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "changes" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tb_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_LabelToTask" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "tb_labels_organizationId_name_key" ON "tb_labels"("organizationId", "name");

-- CreateIndex
CREATE INDEX "tb_task_comments_taskId_createdAt_idx" ON "tb_task_comments"("taskId", "createdAt");

-- CreateIndex
CREATE INDEX "tb_task_comments_authorId_idx" ON "tb_task_comments"("authorId");

-- CreateIndex
CREATE INDEX "tb_task_activities_taskId_createdAt_idx" ON "tb_task_activities"("taskId", "createdAt");

-- CreateIndex
CREATE INDEX "tb_task_activities_actorId_idx" ON "tb_task_activities"("actorId");

-- CreateIndex
CREATE INDEX "tb_notifications_userId_createdAt_idx" ON "tb_notifications"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "tb_notifications_taskId_idx" ON "tb_notifications"("taskId");

-- CreateIndex
CREATE INDEX "tb_notifications_actorId_idx" ON "tb_notifications"("actorId");

-- CreateIndex
CREATE INDEX "tb_audit_logs_organizationId_createdAt_idx" ON "tb_audit_logs"("organizationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "_LabelToTask_AB_unique" ON "_LabelToTask"("A", "B");

-- CreateIndex
CREATE INDEX "_LabelToTask_B_index" ON "_LabelToTask"("B");

-- CreateIndex
CREATE INDEX "tb_tasks_assigneeId_idx" ON "tb_tasks"("assigneeId");

-- Nothing checked the assignee before, so it may be somebody who does not exist.
UPDATE "tb_tasks" SET "assigneeId" = NULL
WHERE "assigneeId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "tb_users" WHERE "id" = "assigneeId");

-- AddForeignKey
ALTER TABLE "tb_tasks" ADD CONSTRAINT "tb_tasks_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "tb_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_labels" ADD CONSTRAINT "tb_labels_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "tb_organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_task_comments" ADD CONSTRAINT "tb_task_comments_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "tb_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_task_comments" ADD CONSTRAINT "tb_task_comments_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "tb_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_task_activities" ADD CONSTRAINT "tb_task_activities_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "tb_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_task_activities" ADD CONSTRAINT "tb_task_activities_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "tb_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_notifications" ADD CONSTRAINT "tb_notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "tb_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_notifications" ADD CONSTRAINT "tb_notifications_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "tb_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_notifications" ADD CONSTRAINT "tb_notifications_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "tb_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_LabelToTask" ADD CONSTRAINT "_LabelToTask_A_fkey" FOREIGN KEY ("A") REFERENCES "tb_labels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_LabelToTask" ADD CONSTRAINT "_LabelToTask_B_fkey" FOREIGN KEY ("B") REFERENCES "tb_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- The audit log only grows: entries can be added, but never changed or removed.
CREATE FUNCTION "tb_audit_logs_append_only"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'The audit log cannot be changed';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "tb_audit_logs_append_only"
BEFORE UPDATE OR DELETE OR TRUNCATE ON "tb_audit_logs"
FOR EACH STATEMENT EXECUTE FUNCTION "tb_audit_logs_append_only"();
