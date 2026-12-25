-- CreateEnum
CREATE TYPE "TicketStatus" AS ENUM ('OPEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "IdeaStatus" AS ENUM ('NEW', 'PLANNED', 'IN_PROGRESS', 'RELEASED', 'DECLINED');

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'TICKET_OPENED';
ALTER TYPE "NotificationType" ADD VALUE 'TICKET_UPDATED';
ALTER TYPE "NotificationType" ADD VALUE 'IDEA_UPDATED';

-- AlterTable
ALTER TABLE "tb_notifications" ADD COLUMN     "ideaId" TEXT,
ADD COLUMN     "ticketId" TEXT,
ALTER COLUMN "taskId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "tb_tickets" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "projectId" TEXT,
    "authorId" TEXT NOT NULL,
    "assigneeId" TEXT,
    "subject" TEXT NOT NULL,
    "status" "TicketStatus" NOT NULL DEFAULT 'OPEN',
    "screenshotId" TEXT,
    "userAgent" TEXT,
    "viewport" TEXT,
    "autoReplySentAt" TIMESTAMP(3),
    "autoReplyError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tb_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tb_ticket_messages" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tb_ticket_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tb_ideas" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" "IdeaStatus" NOT NULL DEFAULT 'NEW',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tb_ideas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tb_idea_votes" (
    "ideaId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "tb_idea_votes_pkey" PRIMARY KEY ("ideaId","userId")
);

-- CreateIndex
CREATE UNIQUE INDEX "tb_tickets_screenshotId_key" ON "tb_tickets"("screenshotId");

-- CreateIndex
CREATE INDEX "tb_tickets_organizationId_updatedAt_idx" ON "tb_tickets"("organizationId", "updatedAt");

-- CreateIndex
CREATE INDEX "tb_tickets_authorId_idx" ON "tb_tickets"("authorId");

-- CreateIndex
CREATE INDEX "tb_tickets_assigneeId_idx" ON "tb_tickets"("assigneeId");

-- CreateIndex
CREATE INDEX "tb_tickets_projectId_idx" ON "tb_tickets"("projectId");

-- CreateIndex
CREATE INDEX "tb_ticket_messages_ticketId_createdAt_idx" ON "tb_ticket_messages"("ticketId", "createdAt");

-- CreateIndex
CREATE INDEX "tb_ticket_messages_authorId_idx" ON "tb_ticket_messages"("authorId");

-- CreateIndex
CREATE INDEX "tb_ideas_organizationId_idx" ON "tb_ideas"("organizationId");

-- CreateIndex
CREATE INDEX "tb_ideas_authorId_idx" ON "tb_ideas"("authorId");

-- CreateIndex
CREATE INDEX "tb_idea_votes_userId_idx" ON "tb_idea_votes"("userId");

-- CreateIndex
CREATE INDEX "tb_notifications_ticketId_idx" ON "tb_notifications"("ticketId");

-- CreateIndex
CREATE INDEX "tb_notifications_ideaId_idx" ON "tb_notifications"("ideaId");

-- AddForeignKey
ALTER TABLE "tb_notifications" ADD CONSTRAINT "tb_notifications_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "tb_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_notifications" ADD CONSTRAINT "tb_notifications_ideaId_fkey" FOREIGN KEY ("ideaId") REFERENCES "tb_ideas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_tickets" ADD CONSTRAINT "tb_tickets_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "tb_organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_tickets" ADD CONSTRAINT "tb_tickets_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "tb_projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_tickets" ADD CONSTRAINT "tb_tickets_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "tb_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_tickets" ADD CONSTRAINT "tb_tickets_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "tb_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_tickets" ADD CONSTRAINT "tb_tickets_screenshotId_fkey" FOREIGN KEY ("screenshotId") REFERENCES "tb_attachments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_ticket_messages" ADD CONSTRAINT "tb_ticket_messages_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "tb_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_ticket_messages" ADD CONSTRAINT "tb_ticket_messages_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "tb_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_ideas" ADD CONSTRAINT "tb_ideas_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "tb_organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_ideas" ADD CONSTRAINT "tb_ideas_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "tb_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_idea_votes" ADD CONSTRAINT "tb_idea_votes_ideaId_fkey" FOREIGN KEY ("ideaId") REFERENCES "tb_ideas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_idea_votes" ADD CONSTRAINT "tb_idea_votes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "tb_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

