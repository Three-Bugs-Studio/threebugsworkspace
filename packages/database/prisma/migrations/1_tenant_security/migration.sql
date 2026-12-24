-- AlterTable
ALTER TABLE "tb_users" ADD COLUMN     "emailVerifiedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "tb_workspaces_organizationId_idx" ON "tb_workspaces"("organizationId");

-- CreateIndex
CREATE INDEX "tb_users_organizationId_idx" ON "tb_users"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "tb_users_provider_providerId_key" ON "tb_users"("provider", "providerId");

-- CreateIndex
CREATE UNIQUE INDEX "tb_refresh_tokens_tokenHash_key" ON "tb_refresh_tokens"("tokenHash");

-- CreateIndex
CREATE INDEX "tb_refresh_tokens_userId_idx" ON "tb_refresh_tokens"("userId");

-- CreateIndex
CREATE INDEX "tb_projects_organizationId_createdAt_idx" ON "tb_projects"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "tb_projects_workspaceId_idx" ON "tb_projects"("workspaceId");

-- CreateIndex
CREATE INDEX "tb_organization_invitations_organizationId_idx" ON "tb_organization_invitations"("organizationId");

-- CreateIndex
CREATE INDEX "tb_custom_domains_organizationId_idx" ON "tb_custom_domains"("organizationId");

-- CreateIndex
CREATE INDEX "tb_attachments_organizationId_idx" ON "tb_attachments"("organizationId");

-- CreateIndex
CREATE INDEX "tb_tasks_projectId_position_idx" ON "tb_tasks"("projectId", "position");

-- CreateIndex
CREATE INDEX "tb_task_dependencies_dependsOnTaskId_idx" ON "tb_task_dependencies"("dependsOnTaskId");

