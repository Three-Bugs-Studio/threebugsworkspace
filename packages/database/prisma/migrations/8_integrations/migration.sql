-- CreateEnum
CREATE TYPE "ConnectionProvider" AS ENUM ('GITHUB', 'VERCEL', 'NETLIFY');

-- AlterTable
ALTER TABLE "tb_organizations" ADD COLUMN     "isSuspended" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "stripeCustomerId" TEXT,
ADD COLUMN     "stripeSubscriptionId" TEXT,
ADD COLUMN     "subscriptionStatus" TEXT;

-- AlterTable
ALTER TABLE "tb_refresh_tokens" ADD COLUMN     "sessionEndsAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "tb_projects" ADD COLUMN     "lastTaskNumber" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "tb_tasks" ADD COLUMN     "number" INTEGER;

-- Number the tasks that already exist, oldest first.
UPDATE "tb_tasks" t SET "number" = n."number"
FROM (SELECT "id", row_number() OVER (PARTITION BY "projectId" ORDER BY "createdAt", "id") AS "number" FROM "tb_tasks") n
WHERE n."id" = t."id";
UPDATE "tb_projects" p SET "lastTaskNumber" = (SELECT count(*) FROM "tb_tasks" t WHERE t."projectId" = p."id");
ALTER TABLE "tb_tasks" ALTER COLUMN "number" SET NOT NULL;

-- AlterTable
ALTER TABLE "tb_task_comments" ADD COLUMN     "githubAuthor" TEXT,
ADD COLUMN     "githubId" TEXT,
ALTER COLUMN "authorId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "tb_task_activities" ADD COLUMN     "url" TEXT;

-- CreateTable
CREATE TABLE "tb_seat_reports" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "seats" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tb_seat_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tb_slack_connections" (
    "organizationId" TEXT NOT NULL,
    "secretUrl" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "failures" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tb_slack_connections_pkey" PRIMARY KEY ("organizationId")
);

-- CreateTable
CREATE TABLE "tb_sso_connections" (
    "organizationId" TEXT NOT NULL,
    "entryPoint" TEXT NOT NULL,
    "issuer" TEXT NOT NULL,
    "certificate" TEXT NOT NULL,
    "groupAttribute" TEXT NOT NULL DEFAULT 'groups',
    "adminGroup" TEXT,
    "memberGroup" TEXT,
    "sessionHours" INTEGER NOT NULL DEFAULT 12,
    "isRequired" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tb_sso_connections_pkey" PRIMARY KEY ("organizationId")
);

-- CreateTable
CREATE TABLE "tb_sso_requests" (
    "id" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tb_sso_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tb_project_connections" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "provider" "ConnectionProvider" NOT NULL,
    "secret" TEXT NOT NULL,
    "repository" TEXT,
    "token" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tb_project_connections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tb_github_links" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tb_github_links_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tb_seat_reports_organizationId_day_key" ON "tb_seat_reports"("organizationId", "day");

-- CreateIndex
CREATE INDEX "tb_sso_requests_createdAt_idx" ON "tb_sso_requests"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "tb_project_connections_projectId_provider_key" ON "tb_project_connections"("projectId", "provider");

-- CreateIndex
CREATE INDEX "tb_github_links_projectId_number_idx" ON "tb_github_links"("projectId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "tb_github_links_taskId_number_key" ON "tb_github_links"("taskId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "tb_organizations_stripeCustomerId_key" ON "tb_organizations"("stripeCustomerId");

-- CreateIndex
CREATE UNIQUE INDEX "tb_tasks_projectId_number_key" ON "tb_tasks"("projectId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "tb_task_comments_taskId_githubId_key" ON "tb_task_comments"("taskId", "githubId");

-- AddForeignKey
ALTER TABLE "tb_seat_reports" ADD CONSTRAINT "tb_seat_reports_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "tb_organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_slack_connections" ADD CONSTRAINT "tb_slack_connections_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "tb_organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_sso_connections" ADD CONSTRAINT "tb_sso_connections_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "tb_organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_project_connections" ADD CONSTRAINT "tb_project_connections_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "tb_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_github_links" ADD CONSTRAINT "tb_github_links_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "tb_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

